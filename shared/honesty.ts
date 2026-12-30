import { rankOf, RANKS, suitOf, SUITS, type Card, type Rank } from './cards.ts';
import { GAMES } from './games.ts';
import { DEFAULT_SETUPS, type HonestySettings } from './settings.ts';
import { clockwise, isPresent, seatNewcomers, takeSeat, type Identity, type SeatedPlayer } from './seating.ts';

export const MAX_HONESTY_TIMEOUTS = 2;
export const MAX_PLAYERS_WITH_CHOSEN_HAND = 6;
const CROWDED_HAND_SIZE = 3;
const SET_SIZE = SUITS.length;

export interface HonestyPlayer extends SeatedPlayer {
  isPlaying: boolean;
  hand: Card[];
  sets: Rank[];
  newCard: Card | null;
  turnsToWait: number;
}

export interface PendingQuestion {
  playerId: string;
  targetId: string;
  card: Card;
}

export interface Question extends PendingQuestion {
  sequence: number;
  isCorrect: boolean;
  completedRank: Rank | null;
}

export interface HonestyTable {
  game: 'honesty';
  settings: HonestySettings;
  phase: 'lobby' | 'playing' | 'champion';
  roundNumber: number;
  players: HonestyPlayer[];
  deck: Card[];
  pending: PendingQuestion | null;
  questions: Question[];
  questionCount: number;
  turnId: string | null;
  turnCount: number;
  championIds: string[];
}

export function createHonestyTable(
  settings: HonestySettings = DEFAULT_SETUPS.honesty.settings,
): HonestyTable {
  return {
    game: 'honesty',
    settings,
    phase: 'lobby',
    roundNumber: 0,
    players: [],
    deck: [],
    pending: null,
    questions: [],
    questionCount: 0,
    turnId: null,
    turnCount: 0,
    championIds: [],
  };
}

export function handSizeFor(playerCount: number, chosen: HonestySettings['handSize']): number {
  if (playerCount > MAX_PLAYERS_WITH_CHOSEN_HAND) return CROWDED_HAND_SIZE;
  return chosen ?? (playerCount === MAX_PLAYERS_WITH_CHOSEN_HAND ? 4 : 5);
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
  const seated = takeSeat(table.players, identity);
  if (!seated) return null;
  const player: HonestyPlayer = {
    ...seated,
    isPlaying: false,
    hand: [],
    sets: [],
    newCard: null,
    turnsToWait: table.players.filter(({ isPlaying }) => isPlaying).length,
  };
  table.players.push(player);
  table.players.sort((a, b) => a.seat - b.seat);
  if (table.phase === 'lobby') seatWaitingPlayers(table);
  return player;
}

function seatWaitingPlayers(table: HonestyTable): void {
  seatNewcomers(table, {
    canReplace: (bot, { turnsToWait }) =>
      table.phase !== 'playing' || (bot.isPlaying && turnsToWait <= 0),
    inherit(newcomer, bot) {
      const { isPlaying, hand, sets } = bot;
      Object.assign(newcomer, { isPlaying, hand, sets });
      const newId = (id: string) => (id === bot.id ? newcomer.id : id);
      table.questions = table.questions.map((question) => ({
        ...question,
        playerId: newId(question.playerId),
        targetId: newId(question.targetId),
      }));
    },
  });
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
  const isQuestionVoid = [table.pending?.playerId, table.pending?.targetId].includes(player.id);
  if (isQuestionVoid) table.pending = null;
  if (remaining.length < 2) {
    finishRound(table, remaining);
  } else if (table.turnId === player.id) {
    giveTurn(table, clockwise(table.players, player.seat));
  } else if (isQuestionVoid) {
    const asker = remaining.filter(({ id }) => id === table.turnId);
    giveTurn(table, [...asker, ...clockwise(table.players, player.seat)]);
  }
}

export function startHonestyRound(table: HonestyTable, deck: Card[]): boolean {
  if (table.phase === 'playing') return false;
  table.phase = 'lobby';
  table.turnId = null;
  table.championIds = [];
  table.pending = null;
  table.questions = [];
  seatWaitingPlayers(table);

  const entrants = table.players;
  const { minPlayers, minPresent } = GAMES.honesty;
  const canStart =
    entrants.length >= minPlayers && entrants.filter(isPresent).length >= minPresent;
  const handSize = handSizeFor(entrants.length, table.settings.handSize);
  for (const player of table.players) {
    player.isPlaying = canStart;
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
  if (table.phase !== 'playing' || table.turnId !== player.id || table.pending) return false;
  const target = askableTargets(table, player).find(({ id }) => id === targetId);
  if (!target || !askableCards(player.hand).includes(card)) return false;
  table.pending = { playerId: player.id, targetId, card };
  return true;
}

export function answerQuestion(table: HonestyTable): void {
  const { pending } = table;
  const player = table.players.find(({ id }) => id === pending?.playerId);
  const target = table.players.find(({ id }) => id === pending?.targetId);
  if (!pending || !player || !target) return;
  const { card } = pending;
  table.pending = null;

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
    ...pending,
    sequence: table.questionCount,
    isCorrect,
    completedRank: collectSets(player),
  });

  const next = clockwise(table.players, player.seat);
  giveTurn(table, isCorrect ? [player, ...next] : next);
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
    if (table.turnId !== player.id) {
      for (const other of table.players) other.turnsToWait -= 1;
    }
    table.turnId = player.id;
    table.turnCount += 1;
    seatWaitingPlayers(table);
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
