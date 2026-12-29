import {
  isSlaughter,
  isStillIn,
  legalPlays,
  suggestPlay,
  type BantingPlayer,
  type BantingTable,
  type Play,
} from './banting.ts';
import { rankOf, RANKS, type Card } from './cards.ts';
import type { Difficulty } from './difficulty.ts';

const EASY_PASS_CHANCE = 0.2;
const CARD_COST = 0.3;
const TWO_VALUE = 0.7;
const ACE_VALUE = 0.3;
const PASS_COST = 0.9;
const LAST_CARD_RISK = 3;

export function chooseBantingPlay(
  table: BantingTable,
  player: BantingPlayer,
  difficulty: Difficulty,
  random: () => number = Math.random,
): Card[] | null {
  const target = table.pile?.play ?? null;
  switch (difficulty) {
    case 'easy':
      return chooseCarelessly(player.hand, target, table.mustInclude, random);
    case 'medium':
      return suggestPlay(player.hand, target, table.mustInclude);
    case 'hard':
      return chooseByPlan(table, player);
  }
}

function chooseCarelessly(
  hand: Card[],
  target: Play | null,
  mustInclude: Card | null,
  random: () => number,
): Card[] | null {
  if (target && random() < EASY_PASS_CHANCE) return null;
  const plays = legalPlays(hand, target, mustInclude).filter(({ cards }) => cards.length < 5);
  return plays[Math.floor(random() * plays.length)]?.cards ?? null;
}

function chooseByPlan(table: BantingTable, player: BantingPlayer): Card[] | null {
  const { hand } = player;
  const target = table.pile?.play ?? null;
  const plays = legalPlays(hand, target, table.mustInclude);
  const finisher = plays.find(({ cards }) => cards.length === hand.length);
  if (finisher) return finisher.cards;
  const slaughter = plays.find((play) => isSlaughter(play, target));
  if (slaughter) return slaughter.cards;

  const fewestCards = Math.min(
    ...table.players
      .filter((other) => other !== player && isStillIn(other))
      .map((other) => other.hand.length),
  );
  const costOf = planner(hand);
  const candidates = plays.map((play) => {
    const rest = hand.filter((card) => !play.cards.includes(card));
    const feedsLastCard = fewestCards === 1 && play.kind === 'single';
    return {
      play,
      cost: costOf(rest) + (feedsLastCard ? LAST_CARD_RISK * (1 - play.power / 52) : 0),
    };
  });
  candidates.sort((a, b) => a.cost - b.cost || a.play.power - b.play.power);
  const [best] = candidates;
  if (!best) return null;
  const passCost = costOf(hand) + PASS_COST;
  return target && passCost < best.cost ? null : best.play.cards;
}

function planner(hand: Card[]): (cards: Card[]) => number {
  const maskOf = (cards: Card[]) =>
    cards.reduce((mask, card) => mask | (1 << hand.indexOf(card)), 0);
  const groups = RANKS.map((rank) => maskOf(hand.filter((card) => rankOf(card) === rank)));
  const combinations = legalPlays(hand, null, null)
    .filter(({ cards }) => cards.length === 5)
    .map(({ cards }) => maskOf(cards));
  const known = new Map<number, number>();

  function turnsFor(mask: number): number {
    const cached = known.get(mask);
    if (cached !== undefined) return cached;
    let turns = groups.filter((group) => group & mask).length;
    for (const combination of combinations) {
      if ((combination & mask) === combination) {
        turns = Math.min(turns, 1 + turnsFor(mask ^ combination));
      }
    }
    known.set(mask, turns);
    return turns;
  }

  return (cards) => {
    const count = (rank: string) => cards.filter((card) => rankOf(card) === rank).length;
    return (
      turnsFor(maskOf(cards)) +
      CARD_COST * cards.length -
      TWO_VALUE * count('2') -
      ACE_VALUE * count('A')
    );
  };
}
