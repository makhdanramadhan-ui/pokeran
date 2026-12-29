import { rankOf, RANKS, suitOf, SUITS, type Card, type Rank } from './cards.ts';
import { GAMES } from './games.ts';
import { clockwise, isPresent, takeSeat, type Identity, type SeatedPlayer } from './seating.ts';

export const MAX_HONESTY_TIMEOUTS = 2;
const SET_SIZE = SUITS.length;

export interface HonestyPlayer extends SeatedPlayer {
  isPlaying: boolean;
  hand: Card[];
  sets: Rank[];
  newCard: Card | null;
}

export interface Question {
  sequence: number;
  playerId: string;
  targetId: string;
  card: Card;
  isCorrect: boolean;
  completedRank: Rank | null;
}

export interface HonestyTable {
  game: 'honesty';
  phase: 'lobby' | 'playing' | 'champion';
  roundNumber: number;
  players: HonestyPlayer[];
  deck: Card[];
  questions: Question[];
  questionCount: number;
  turnId: string | null;
  turnCount: number;
  championIds: string[];
}

export function createHonestyTable(): HonestyTable {
  return {
    game: 'honesty',
    phase: 'lobby',
    roundNumber: 0,
    players: [],
    deck: [],
    questions: [],
    questionCount: 0,
    turnId: null,
    turnCount: 0,
    championIds: [],
  };
}

export function handSizeFor(playerCount: number): number {
  if (playerCount <= 5) return 5;
  return playerCount === 6 ? 4 : 3;
}

const order = (card: Card) => RANKS.indexOf(rankOf(card)) * SET_SIZE + SUITS.indexOf(suitOf(card));
const sorted = (cards: Card[]) => cards.toSorted((a, b) => order(a) - order(b));

export function askableCards(hand: Card[]): Card[] {
  const ranks = RANKS.filter((rank) => hand.some((card) => rankOf(card) === rank));
  return ranks
    .flatMap((rank) => SUITS.map((suit): Card => `${rank}${suit}`))
    .filter((card) => !hand.includes(card));
}

export const askableTargets = (table: HonestyTable, player: HonestyPlayer) =>
  table.players.filter((other) => other !== player && other.isPlaying && other.hand.length > 0);

export function addHonestyPlayer(table: HonestyTable, identity: Identity): HonestyPlayer | null {
  const seated = takeSeat(table.players, GAMES.honesty.capacity, identity);
  if (!seated) return null;
  const player = { ...seated, isPlaying: false, hand: [], sets: [], newCard: null };
  table.players.push(player);
  table.players.sort((a, b) => a.seat - b.seat);
  return player;
}

export function removeHonestyPlayer(
  table: HonestyTable,
  player: HonestyPlayer,
  random: () => number = Math.random,
): void {
  table.players = table.players.filter((other) => other !== player);
  if (table.phase !== 'playing' || !player.isPlaying) return;
  table.questions = [];
  const returned = [...player.hand, ...player.sets.flatMap(cardsOfRank)];
  for (const card of returned) {
    table.deck.splice(Math.floor(random() * (table.deck.length + 1)), 0, card);
  }
  const remaining = table.players.filter(({ isPlaying }) => isPlaying);
  if (remaining.length < 2) finishRound(table, remaining);
  else if (table.turnId === player.id) giveTurn(table, clockwise(table.players, player.seat));
}

export function startHonestyRound(table: HonestyTable, deck: Card[]): boolean {
  if (table.phase === 'playing') return false;
  table.phase = 'lobby';
  table.turnId = null;
  table.championIds = [];
  table.questions = [];

  const entrants = table.players.filter(isPresent);
  const canStart = entrants.length >= GAMES.honesty.minPlayers;
  const handSize = handSizeFor(entrants.length);
  for (const player of table.players) {
    player.isPlaying = canStart && isPresent(player);
    player.hand = player.isPlaying ? sorted(deck.splice(-handSize)) : [];
    player.sets = [];
    player.newCard = null;
  }
  table.deck = canStart ? deck : [];
  if (!canStart) return false;

  for (const player of entrants) collectSets(player);
  table.phase = 'playing';
  table.roundNumber += 1;
  const starter = entrants[(table.roundNumber - 1) % entrants.length] as HonestyPlayer;
  giveTurn(table, clockwise(table.players, starter.seat - 1));
  return true;
}

export function ask(
  table: HonestyTable,
  player: HonestyPlayer,
  targetId: string,
  card: Card,
): boolean {
  if (table.phase !== 'playing' || table.turnId !== player.id) return false;
  const target = askableTargets(table, player).find(({ id }) => id === targetId);
  if (!target || !askableCards(player.hand).includes(card)) return false;

  for (const other of table.players) other.newCard = null;
  const isCorrect = target.hand.includes(card);
  if (isCorrect) {
    target.hand = target.hand.filter((other) => other !== card);
    receive(player, card);
  } else {
    drawCard(table, player);
  }
  table.questionCount += 1;
  table.questions.push({
    sequence: table.questionCount,
    playerId: player.id,
    targetId,
    card,
    isCorrect,
    completedRank: collectSets(player),
  });

  const next = clockwise(table.players, player.seat);
  giveTurn(table, isCorrect ? [player, ...next] : next);
  return true;
}

export function askOnTimeout(table: HonestyTable, random: () => number = Math.random): void {
  const player = table.players.find(({ id }) => id === table.turnId);
  if (!player) return;
  player.timeouts += 1;
  if (player.timeouts >= MAX_HONESTY_TIMEOUTS) player.away = true;
  const target = pickRandom(askableTargets(table, player), random);
  const card = pickRandom(askableCards(player.hand), random);
  if (target && card) ask(table, player, target.id, card);
}

export const pickRandom = <T>(items: T[], random: () => number): T | undefined =>
  items[Math.floor(random() * items.length)];

const cardsOfRank = (rank: Rank) => SUITS.map((suit): Card => `${rank}${suit}`);

function receive(player: HonestyPlayer, card: Card): void {
  player.hand = sorted([...player.hand, card]);
  player.newCard = card;
}

function drawCard(table: HonestyTable, player: HonestyPlayer): void {
  const card = table.deck.pop();
  if (card) receive(player, card);
}

function collectSets(player: HonestyPlayer): Rank | null {
  let completed: Rank | null = null;
  for (const rank of RANKS) {
    if (player.hand.filter((card) => rankOf(card) === rank).length < SET_SIZE) continue;
    player.hand = player.hand.filter((card) => rankOf(card) !== rank);
    player.sets.push(rank);
    completed = rank;
  }
  return completed;
}

function giveTurn(table: HonestyTable, candidates: HonestyPlayer[]): void {
  for (const player of candidates) {
    if (!player.isPlaying) continue;
    if (player.hand.length === 0) drawCard(table, player);
    if (player.hand.length === 0 || askableTargets(table, player).length === 0) continue;
    table.turnId = player.id;
    table.turnCount += 1;
    return;
  }
  finishRound(
    table,
    table.players.filter(({ isPlaying }) => isPlaying),
  );
}

function finishRound(table: HonestyTable, contenders: HonestyPlayer[]): void {
  const most = Math.max(0, ...contenders.map(({ sets }) => sets.length));
  const champions = contenders.filter(({ sets }) => sets.length === most);
  for (const champion of champions) champion.points += 1;
  table.championIds = champions.map(({ id }) => id);
  table.phase = champions.length > 0 ? 'champion' : 'lobby';
  table.turnId = null;
}
