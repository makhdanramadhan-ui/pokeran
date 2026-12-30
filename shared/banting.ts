import { rankOf, suitOf, type Card, type Rank } from './cards.ts';
import { GAMES } from './games.ts';
import { DEFAULT_SETUPS, type BantingSettings } from './settings.ts';
import { clockwise, isPresent, seatNewcomers, takeSeat, type Identity, type SeatedPlayer } from './seating.ts';

export const MAX_HAND_SIZE = 13;
export const MAX_BANTING_TIMEOUTS = 2;

const RANK_ORDER = '3456789TJQKA2';
const SUIT_ORDER = 'dhcs';
const FIVE_CARD_ORDER = ['straight', 'flush', 'fullHouse', 'bomb', 'straightFlush'] as const;

export type PlayKind = 'single' | 'pair' | 'triple' | (typeof FIVE_CARD_ORDER)[number];

export interface Play {
  kind: PlayKind;
  cards: Card[];
  rank: Rank;
  power: number;
}

export type BantingMove = Pick<Play, 'kind' | 'rank'> | 'pass' | 'bombed';

export type BantingStatus = 'idle' | 'playing' | 'passed' | 'out';

export interface BantingPlayer extends SeatedPlayer {
  hand: Card[];
  status: BantingStatus;
  lastMove: BantingMove | null;
}

export interface BantingEvent {
  sequence: number;
  playerId: string;
  kind: 'play' | 'pass' | 'bomb' | 'leave';
  victimId: string | null;
}

export interface BantingTable {
  game: 'banting';
  settings: BantingSettings;
  phase: 'lobby' | 'playing' | 'champion';
  roundNumber: number;
  players: BantingPlayer[];
  pile: { playerId: string; play: Play } | null;
  turnId: string | null;
  turnCount: number;
  mustInclude: Card | null;
  championId: string | null;
  lastEvent: BantingEvent | null;
  eventCount: number;
}

export function createBantingTable(
  settings: BantingSettings = DEFAULT_SETUPS.banting.settings,
): BantingTable {
  return {
    game: 'banting',
    settings,
    phase: 'lobby',
    roundNumber: 0,
    players: [],
    pile: null,
    turnId: null,
    turnCount: 0,
    mustInclude: null,
    championId: null,
    lastEvent: null,
    eventCount: 0,
  };
}

const rankValue = (card: Card) => RANK_ORDER.indexOf(rankOf(card));
const strength = (card: Card) => rankValue(card) * 4 + SUIT_ORDER.indexOf(suitOf(card));

export const sortHand = (cards: Card[]) => cards.toSorted((a, b) => strength(a) - strength(b));

export const isStillIn = (player: BantingPlayer) =>
  player.status === 'playing' || player.status === 'passed';

const isAllTwos = (play: Play) => play.cards.every((card) => rankOf(card) === '2');

export function classify(selection: Card[]): Play | null {
  const cards = sortHand(selection);
  const highest = cards.at(-1);
  if (!highest) return null;

  const groups = new Map<number, Card[]>();
  for (const card of cards) {
    groups.set(rankValue(card), [...(groups.get(rankValue(card)) ?? []), card]);
  }
  const [largest] = [...groups.values()].sort((a, b) => b.length - a.length);
  const leader = largest?.at(-1) ?? highest;
  const rank = rankOf(leader);
  const isOneRank = groups.size === 1;

  if (cards.length === 1) {
    return { kind: 'single', cards, rank, power: strength(highest) };
  }
  if (cards.length === 2 && isOneRank) {
    return { kind: 'pair', cards, rank, power: strength(highest) };
  }
  if (cards.length === 3 && isOneRank) {
    return { kind: 'triple', cards, rank, power: strength(highest) };
  }
  if (largest?.length === 4 && cards.length <= 5) {
    return { kind: 'bomb', cards, rank, power: strength(leader) };
  }
  if (cards.length !== 5) return null;
  if (largest?.length === 3 && groups.size === 2) {
    return { kind: 'fullHouse', cards, rank, power: strength(leader) };
  }

  const isFlush = cards.every((card) => suitOf(card) === suitOf(highest));
  const lowest = cards[0] as Card;
  const isStraight =
    groups.size === 5 &&
    rankOf(highest) !== '2' &&
    rankValue(highest) - rankValue(lowest) === 4;
  const power = strength(highest);
  if (isFlush && isStraight) return { kind: 'straightFlush', cards, rank: rankOf(highest), power };
  if (isFlush) return { kind: 'flush', cards, rank: rankOf(highest), power };
  if (isStraight) return { kind: 'straight', cards, rank: rankOf(highest), power };
  return null;
}

const fiveCardRank = (play: Play) =>
  (FIVE_CARD_ORDER as readonly PlayKind[]).indexOf(play.kind);

export const isSlaughter = (play: Play, target: Play | null) =>
  target !== null && play.kind === 'bomb' && isAllTwos(target);

export function beats(play: Play, target: Play | null): boolean {
  if (!target || isSlaughter(play, target)) return true;
  const rank = fiveCardRank(play);
  const targetRank = fiveCardRank(target);
  if (rank >= 0 && targetRank >= 0) {
    return rank === targetRank ? play.power > target.power : rank > targetRank;
  }
  return play.kind === target.kind && play.power > target.power;
}

export function validatePlay(
  selection: Card[],
  target: Play | null,
  mustInclude: Card | null,
): Play | null {
  const play = classify(selection);
  if (!play || !beats(play, target)) return null;
  return mustInclude && !selection.includes(mustInclude) ? null : play;
}

function* selections(hand: Card[], size: number, start = 0): Generator<Card[]> {
  if (size === 0) {
    yield [];
    return;
  }
  for (let index = start; index <= hand.length - size; index++) {
    for (const rest of selections(hand, size - 1, index + 1)) yield [hand[index] as Card, ...rest];
  }
}

export const legalPlays = (hand: Card[], target: Play | null, mustInclude: Card | null): Play[] =>
  [1, 2, 3, 4, 5]
    .flatMap((size) => [...selections(sortHand(hand), size)])
    .flatMap((selection) => validatePlay(selection, target, mustInclude) ?? []);

export function suggestPlay(
  hand: Card[],
  target: Play | null,
  mustInclude: Card | null,
): Card[] | null {
  const plays = legalPlays(hand, target, mustInclude);
  const isSpecial = (play: Play) => Number(play.kind === 'bomb' || play.kind === 'straightFlush');
  const [lowest] = sortHand(hand);

  if (target) {
    plays.sort(
      (a, b) =>
        isSpecial(a) - isSpecial(b) || fiveCardRank(a) - fiveCardRank(b) || a.power - b.power,
    );
  } else {
    const usesLowest = (play: Play) => Number(play.cards.some((card) => card === lowest));
    plays.sort(
      (a, b) =>
        usesLowest(b) - usesLowest(a) ||
        isSpecial(a) - isSpecial(b) ||
        b.cards.length - a.cards.length ||
        a.power - b.power,
    );
  }
  return plays[0]?.cards ?? null;
}

export function addBantingPlayer(table: BantingTable, identity: Identity): BantingPlayer | null {
  const seated = takeSeat(table.players, identity);
  if (!seated) return null;
  const player: BantingPlayer = { ...seated, hand: [], status: 'idle', lastMove: null };
  table.players.push(player);
  table.players.sort((a, b) => a.seat - b.seat);
  if (table.phase === 'lobby') seatWaitingPlayers(table);
  return player;
}

function seatWaitingPlayers(table: BantingTable): void {
  seatNewcomers(table, {
    canReplace: (bot) => table.phase !== 'playing' || isStillIn(bot),
    inherit(newcomer, { hand, status, lastMove }) {
      Object.assign(newcomer, { hand, status, lastMove });
    },
  });
}

export function removeBantingPlayer(table: BantingTable, player: BantingPlayer): void {
  const wasIn = table.phase === 'playing' && isStillIn(player);
  const hadTurn = table.turnId === player.id;
  table.players = table.players.filter((other) => other !== player);
  if (!wasIn) return;

  record(table, player, 'leave');
  if (player.hand.includes(table.mustInclude as Card)) table.mustInclude = null;
  if (finishIfAlone(table)) return;
  if (hadTurn) giveTurn(table, player.seat);
}

export function startBantingRound(table: BantingTable, deck: Card[]): boolean {
  if (table.phase === 'playing') return false;
  const { handSize, starter } = table.settings;
  const previousChampionId = table.championId;
  table.phase = 'lobby';
  table.pile = null;
  table.turnId = null;
  table.mustInclude = null;
  table.championId = null;
  table.lastEvent = null;
  seatWaitingPlayers(table);

  const { minPlayers, minPresent } = GAMES.banting;
  const { players } = table;
  const canStart =
    players.length >= minPlayers && players.filter(isPresent).length >= minPresent;
  for (const player of players) {
    player.status = canStart ? 'playing' : 'idle';
    player.hand = canStart ? sortHand(deck.splice(-handSize)) : [];
    player.lastMove = null;
  }
  if (!canStart) return false;

  table.phase = 'playing';
  table.roundNumber += 1;

  const champion = players.find(({ id }) => id === previousChampionId);
  if (starter === 'champion' && champion) {
    setTurn(table, champion);
    return true;
  }
  const lowest = sortHand(players.flatMap(({ hand }) => hand))[0] as Card;
  table.mustInclude = lowest;
  setTurn(table, players.find(({ hand }) => hand.includes(lowest)) as BantingPlayer);
  return true;
}

export function playCards(table: BantingTable, player: BantingPlayer, selection: Card[]): boolean {
  if (table.phase !== 'playing' || table.turnId !== player.id) return false;
  const isOwned =
    new Set(selection).size === selection.length &&
    selection.every((card) => player.hand.includes(card));
  const target = table.pile?.play ?? null;
  const play = isOwned ? validatePlay(selection, target, table.mustInclude) : null;
  if (!play) return false;

  const victim = isSlaughter(play, target)
    ? table.players.find(({ id }) => id === table.pile?.playerId)
    : undefined;
  if (victim) {
    victim.status = 'out';
    victim.hand = [];
    victim.lastMove = 'bombed';
  }
  player.hand = player.hand.filter((card) => !selection.includes(card));
  player.lastMove = { kind: play.kind, rank: play.rank };
  table.pile = { playerId: player.id, play };
  table.mustInclude = null;
  record(table, player, play.kind === 'bomb' ? 'bomb' : 'play', victim);

  if (player.hand.length === 0) finishRound(table, player);
  else if (!finishIfAlone(table)) giveTurn(table, player.seat);
  return true;
}

export const canAnswer = ({ pile, mustInclude }: BantingTable, player: BantingPlayer): boolean =>
  !pile || legalPlays(player.hand, pile.play, mustInclude).length > 0;

export function pass(table: BantingTable, player: BantingPlayer): boolean {
  if (table.phase !== 'playing' || table.turnId !== player.id || !table.pile) return false;
  player.status = 'passed';
  player.lastMove = 'pass';
  record(table, player, 'pass');
  giveTurn(table, player.seat);
  return true;
}

export function playOnTimeout(table: BantingTable): void {
  const player = table.players.find(({ id }) => id === table.turnId);
  if (!player) return;
  player.timeouts += 1;
  if (player.timeouts >= MAX_BANTING_TIMEOUTS) player.away = true;
  if (pass(table, player)) return;
  const lowest = table.mustInclude ?? player.hand[0];
  if (lowest) playCards(table, player, [lowest]);
}

function record(
  table: BantingTable,
  player: BantingPlayer,
  kind: BantingEvent['kind'],
  victim?: BantingPlayer,
): void {
  table.eventCount += 1;
  table.lastEvent = {
    sequence: table.eventCount,
    playerId: player.id,
    kind,
    victimId: victim?.id ?? null,
  };
}

function setTurn(table: BantingTable, player: BantingPlayer): void {
  table.turnId = player.id;
  table.turnCount += 1;
}

function giveTurn(table: BantingTable, fromSeat: number): void {
  const ownerId = table.pile?.playerId;
  const challenger = clockwise(table.players, fromSeat).find(
    ({ id, status }) => status === 'playing' && id !== ownerId,
  );
  if (table.pile && challenger) {
    setTurn(table, challenger);
    return;
  }

  table.pile = null;
  for (const player of table.players) {
    if (player.status === 'passed') player.status = 'playing';
    if (player.status === 'playing') player.lastMove = null;
  }
  const contenders = clockwise(table.players, fromSeat).filter(isStillIn);
  const leader = contenders.find(({ id }) => id === ownerId) ?? contenders[0];
  if (leader) setTurn(table, leader);
  seatWaitingPlayers(table);
}

function finishIfAlone(table: BantingTable): boolean {
  const [survivor, ...others] = table.players.filter(isStillIn);
  if (others.length > 0) return false;
  if (survivor) finishRound(table, survivor);
  else table.phase = 'lobby';
  return true;
}

function finishRound(table: BantingTable, champion: BantingPlayer): void {
  champion.points += 1;
  table.championId = champion.id;
  table.phase = 'champion';
  table.turnId = null;
}
