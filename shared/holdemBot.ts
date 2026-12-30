import { evaluateHand, RANKS, SUITS, type Card } from './cards.ts';
import type { Difficulty } from './difficulty.ts';
import { isContender, optionsFor, potOf, type Action, type Player, type Table } from './table.ts';

interface Style {
  samples: number;
  noise: number;
  foldMargin: number;
  raiseStrength: number;
  raiseChance: number;
  bluffChance: number;
  respectForBets: number;
}

const STYLES: Record<Difficulty, Style> = {
  easy: {
    samples: 30,
    noise: 0.3,
    foldMargin: -0.15,
    raiseStrength: 0.6,
    raiseChance: 0.2,
    bluffChance: 0.06,
    respectForBets: 0,
  },
  medium: {
    samples: 90,
    noise: 0.1,
    foldMargin: 0,
    raiseStrength: 0.66,
    raiseChance: 0.55,
    bluffChance: 0.14,
    respectForBets: 0.1,
  },
  hard: {
    samples: 220,
    noise: 0,
    foldMargin: 0.02,
    raiseStrength: 0.6,
    raiseChance: 0.85,
    bluffChance: 0.24,
    respectForBets: 0.22,
  },
};

const DECK = SUITS.flatMap((suit) => RANKS.map((rank): Card => `${rank}${suit}`));

function draw(deck: Card[], amount: number, random: () => number): Card[] {
  const drawn: Card[] = [];
  for (let index = 0; index < amount; index++) {
    const last = deck.length - 1 - index;
    const picked = Math.floor(random() * (last + 1));
    const card = deck[picked] as Card;
    deck[picked] = deck[last] as Card;
    deck[last] = card;
    drawn.push(card);
  }
  return drawn;
}

export function estimateEquity(
  cards: Card[],
  board: Card[],
  opponents: number,
  samples: number,
  random: () => number = Math.random,
): number {
  const unseen = DECK.filter((card) => !cards.includes(card) && !board.includes(card));
  const missing = 5 - board.length;
  let won = 0;
  for (let sample = 0; sample < samples; sample++) {
    const drawn = draw(unseen, missing + opponents * 2, random);
    const fullBoard = [...board, ...drawn.slice(0, missing)];
    const yours = evaluateHand([...cards, ...fullBoard]).score;
    let ties = 1;
    let isBeaten = false;
    for (let opponent = 0; opponent < opponents && !isBeaten; opponent++) {
      const start = missing + opponent * 2;
      const theirs = evaluateHand([...drawn.slice(start, start + 2), ...fullBoard]).score;
      isBeaten = theirs > yours;
      if (theirs === yours) ties += 1;
    }
    if (!isBeaten) won += 1 / ties;
  }
  return won / samples;
}

export function chooseHoldemAction(
  table: Table,
  player: Player,
  difficulty: Difficulty,
  random: () => number = Math.random,
): Action | null {
  const options = optionsFor(table, player);
  if (!options) return null;

  const style = STYLES[difficulty];
  const { toCall, raise } = options;
  const opponents = table.players.filter((other) => other !== player && isContender(other)).length;
  const pot = potOf(table);
  const price = toCall / (pot + toCall);
  const pressure = Math.min(1, toCall / Math.max(table.bigBlind * 4, pot * 0.6));
  const equity =
    estimateEquity(player.cards, table.board, opponents, style.samples, random) *
      (1 - style.respectForBets * pressure) +
    (random() - 0.5) * 2 * style.noise;

  const headsUpStrength = Math.max(0, equity) ** (1 / Math.max(1, Math.log2(opponents + 1)));
  const isStrong = headsUpStrength > style.raiseStrength + pressure * 0.12;
  const foldChance = (1 - pressure) / Math.sqrt(opponents);
  const isBluffing = !isStrong && random() < style.bluffChance * foldChance;
  if (raise && ((isStrong && random() < style.raiseChance) || isBluffing)) {
    const portion = 0.45 + random() * 0.55;
    const target = Math.round(table.currentBet + (pot + toCall) * portion);
    const isCommitted =
      target - player.bet > player.chips * 0.6 && (isBluffing || headsUpStrength > 0.72);
    return {
      kind: 'raise',
      to: isCommitted ? raise.max : Math.min(raise.max, Math.max(raise.min, target)),
    };
  }
  if (toCall === 0) return { kind: 'check' };
  return equity >= price + style.foldMargin ? { kind: 'call' } : { kind: 'fold' };
}
