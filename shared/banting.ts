import { rankOf, rankText, suitOf, type Card } from './cards.ts';
import { GAMES } from './games.ts';
import { clockwise, isPresent, takeSeat, type Identity, type SeatedPlayer } from './seating.ts';

export const HAND_SIZE = 13;
export const MIN_BANTING_PLAYERS = 2;
export const MAX_BANTING_TIMEOUTS = 2;

const RANK_ORDER = '3456789TJQKA2';
const SUIT_ORDER = 'dchs';
const FIVE_CARD_ORDER = ['straight', 'flush', 'fullHouse', 'bomb', 'straightFlush'] as const;

export type PlayKind = 'single' | 'pair' | 'triple' | (typeof FIVE_CARD_ORDER)[number];

export interface Play {
  kind: PlayKind;
  cards: Card[];
  label: string;
  power: number;
}

export type BantingStatus = 'idle' | 'playing' | 'passed' | 'out';

export interface BantingPlayer extends SeatedPlayer {
  hand: Card[];
  status: BantingStatus;
  lastMove: string | null;
}

export interface BantingEvent {
  sequence: number;
  playerId: string;
  kind: 'play' | 'pass' | 'bomb' | 'leave';
  label: string;
  victimId: string | null;
}

export interface BantingTable {
  game: 'banting';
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

export function createBantingTable(): BantingTable {
  return {
    game: 'banting',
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
  const name = rankText(rankOf(leader));
  const isOneRank = groups.size === 1;

  if (cards.length === 1) {
    const label = rankOf(highest) === '2' ? 'Poker 2' : name;
    return { kind: 'single', cards, label, power: strength(highest) };
  }
  if (cards.length === 2 && isOneRank) {
    return { kind: 'pair', cards, label: `Pair ${name}`, power: strength(highest) };
  }
  if (cards.length === 3 && isOneRank) {
    return { kind: 'triple', cards, label: `Tris ${name}`, power: strength(highest) };
  }
  if (largest?.length === 4 && cards.length <= 5) {
    return { kind: 'bomb', cards, label: `Bom ${name}`, power: strength(leader) };
  }
  if (cards.length !== 5) return null;
  if (largest?.length === 3 && groups.size === 2) {
    return { kind: 'fullHouse', cards, label: `Full House ${name}`, power: strength(leader) };
  }

  const isFlush = cards.every((card) => suitOf(card) === suitOf(highest));
  const lowest = cards[0] as Card;
  const isStraight =
    groups.size === 5 &&
    rankOf(highest) !== '2' &&
    rankValue(highest) - rankValue(lowest) === 4;
  const power = strength(highest);
  if (isFlush && isStraight) return { kind: 'straightFlush', cards, label: 'Straight Flush', power };
  if (isFlush) return { kind: 'flush', cards, label: 'Flush', power };
  if (isStraight) return { kind: 'straight', cards, label: 'Straight', power };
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
  const seated = takeSeat(table.players, GAMES.banting.capacity, identity);
  if (!seated) return null;
  const player: BantingPlayer = { ...seated, hand: [], status: 'idle', lastMove: null };
  table.players.push(player);
  table.players.sort((a, b) => a.seat - b.seat);
  return player;
}

export function removeBantingPlayer(table: BantingTable, player: BantingPlayer): void {
  const wasIn = table.phase === 'playing' && isStillIn(player);
  const hadTurn = table.turnId === player.id;
  table.players = table.players.filter((other) => other !== player);
  if (!wasIn) return;

  record(table, player, 'leave', 'Keluar');
  if (player.hand.includes(table.mustInclude as Card)) table.mustInclude = null;
  if (finishIfAlone(table)) return;
  if (hadTurn) giveTurn(table, player.seat);
}

export function startBantingRound(table: BantingTable, deck: Card[]): boolean {
  if (table.phase === 'playing') return false;
  table.phase = 'lobby';
  table.pile = null;
  table.turnId = null;
  table.mustInclude = null;
  table.championId = null;
  table.lastEvent = null;

  const entrants = table.players.filter(isPresent);
  const canStart = entrants.length >= MIN_BANTING_PLAYERS;
  for (const player of table.players) {
    const isEntering = canStart && isPresent(player);
    player.status = isEntering ? 'playing' : 'idle';
    player.hand = isEntering ? sortHand(deck.splice(-HAND_SIZE)) : [];
    player.lastMove = null;
  }
  if (!canStart) return false;

  const [lowest] = sortHand(entrants.flatMap(({ hand }) => hand));
  const starter = entrants.find(({ hand }) => hand.includes(lowest as Card)) as BantingPlayer;
  table.phase = 'playing';
  table.roundNumber += 1;
  table.mustInclude = lowest as Card;
  setTurn(table, starter);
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
    victim.lastMove = 'Dibantai';
  }
  player.hand = player.hand.filter((card) => !selection.includes(card));
  player.lastMove = play.label;
  table.pile = { playerId: player.id, play };
  table.mustInclude = null;
  record(table, player, play.kind === 'bomb' ? 'bomb' : 'play', play.label, victim);

  if (player.hand.length === 0) finishRound(table, player);
  else if (!finishIfAlone(table)) giveTurn(table, player.seat);
  return true;
}

export function pass(table: BantingTable, player: BantingPlayer): boolean {
  if (table.phase !== 'playing' || table.turnId !== player.id || !table.pile) return false;
  player.status = 'passed';
  player.lastMove = 'Pass';
  record(table, player, 'pass', 'Pass');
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
  label: string,
  victim?: BantingPlayer,
): void {
  table.eventCount += 1;
  table.lastEvent = {
    sequence: table.eventCount,
    playerId: player.id,
    kind,
    label,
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
