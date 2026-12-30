import { MAX_HAND_SIZE, type BantingEvent, type BantingMove, type BantingPlayer, type BantingStatus, type BantingTable, type Play } from './banting.ts';
import { isCard, type Card, type Rank } from './cards.ts';
import { isDifficulty, type Difficulty } from './difficulty.ts';
import type { HonestyPlayer, HonestyTable, PendingQuestion, Question } from './honesty.ts';
import { isEmoteId, type EmoteId } from './emotes.ts';
import type { GameId } from './games.ts';
import { VOICE_STATES, type SeatedPlayer, type VoiceState } from './seating.ts';
import type { BantingSettings, HoldemSettings, HonestySettings } from './settings.ts';
import {
  isContender,
  optionsFor,
  potOf,
  type Action,
  type Move,
  type Options,
  type Phase,
  type Player,
  type Status,
  type Street,
  type Table,
  type TableEvent,
  type Winner,
} from './table.ts';

export const MAX_NAME_LENGTH = 14;
export const ROOM_CODE_LENGTH = 5;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const PASSKEY_LENGTH = 4;
export const MAX_CHAT_LENGTH = 200;

export const isPasskey = (value: unknown): value is string =>
  typeof value === 'string' && /^\S{4}$/u.test(value);

export const CLOSE_REPLACED = 4000;
export const CLOSE_REJECTED = 4001;

export type ClientMessage =
  | { type: 'join'; name: string; token: string | null; passkey: string | null }
  | { type: 'start' }
  | { type: 'configure'; settings: unknown }
  | { type: 'act'; action: Action }
  | { type: 'play'; cards: Card[] }
  | { type: 'pass' }
  | { type: 'ask'; targetId: string; card: Card }
  | { type: 'addBot'; difficulty: Difficulty }
  | { type: 'removeBot'; playerId: string }
  | { type: 'back' }
  | { type: 'leave' }
  | { type: 'emote'; emote: EmoteId }
  | { type: 'chat'; text: string }
  | { type: 'voice'; state: VoiceState }
  | { type: 'signal'; to: string; data: string };

export interface ChatMessage {
  id: string;
  playerId: string;
  name: string;
  text: string;
}

export interface RoomSummary {
  code: string;
  game: GameId;
  players: string[];
  botCount: number;
  capacity: number;
  playing: boolean;
  isPrivate: boolean;
  roundNumber: number;
}

export type RejectedPasskey = 'passkey_required' | 'passkey_wrong' | 'passkey_locked';
export type RejectReason = 'not_found' | 'full' | 'session_expired' | 'removed' | RejectedPasskey;

export interface RoomAccess {
  hostId: string | null;
  isSolo: boolean;
}

export type ServerMessage =
  | { type: 'joined'; token: string; passkey: string | null; chat: ChatMessage[] }
  | { type: 'chat'; message: ChatMessage }
  | { type: 'rejected'; reason: RejectReason }
  | { type: 'table'; view: RoomView; access: RoomAccess }
  | { type: 'emote'; playerId: string; emote: EmoteId }
  | { type: 'signal'; from: string; data: string };

export interface TimerView {
  remaining: number;
  total: number;
}

export interface SeatView {
  id: string;
  name: string;
  seat: number;
  points: number;
  connected: boolean;
  away: boolean;
  voice: VoiceState;
  bot: Difficulty | null;
  takesBotSeat: boolean;
}

export interface HoldemPlayerView extends SeatView {
  chips: number;
  inRound: boolean;
  wentAllIn: boolean;
  status: Status;
  cards: Card[] | null;
  bet: number;
  lastMove: Move | null;
}

export interface HoldemView {
  game: 'holdem';
  settings: HoldemSettings;
  youId: string;
  phase: Phase;
  street: Street;
  handNumber: number;
  roundNumber: number;
  roundRunning: boolean;
  bigBlind: number;
  championId: string | null;
  lastEvent: TableEvent | null;
  buttonSeat: number;
  players: HoldemPlayerView[];
  board: Card[];
  pot: number;
  currentBet: number;
  turnId: string | null;
  winners: Winner[];
  options: Options | null;
  timer: TimerView | null;
}

export interface BantingPlayerView extends SeatView {
  status: BantingStatus;
  cardCount: number;
  cards: Card[] | null;
  lastMove: BantingMove | null;
}

export interface BantingView {
  game: 'banting';
  settings: BantingSettings;
  youId: string;
  phase: BantingTable['phase'];
  roundNumber: number;
  championId: string | null;
  lastEvent: BantingEvent | null;
  players: BantingPlayerView[];
  pile: { playerId: string; play: Play } | null;
  mustInclude: Card | null;
  turnId: string | null;
  timer: TimerView | null;
}

export interface HonestyPlayerView extends SeatView {
  isPlaying: boolean;
  cardCount: number;
  cards: Card[] | null;
  sets: Rank[];
}

export interface HonestyView {
  game: 'honesty';
  settings: HonestySettings;
  youId: string;
  phase: HonestyTable['phase'];
  roundNumber: number;
  championIds: string[];
  pendingQuestion: PendingQuestion | null;
  lastQuestion: Question | null;
  deckCount: number;
  newCard: Card | null;
  players: HonestyPlayerView[];
  turnId: string | null;
  timer: TimerView | null;
}

export type RoomView = HoldemView | BantingView | HonestyView;

export interface TableSeats<T extends SeatView = SeatView> {
  youId: string;
  players: T[];
}

const seatView = (player: SeatedPlayer): SeatView => ({
  id: player.id,
  name: player.name,
  seat: player.seat,
  points: player.points,
  connected: player.disconnectedAt === null,
  away: player.away,
  voice: player.voice,
  bot: player.bot,
  takesBotSeat: player.takesBotSeat,
});

export function holdemView(table: Table, you: Player, timer: TimerView | null): HoldemView {
  const revealAll = table.phase === 'runout' || table.phase === 'result';
  return {
    game: 'holdem',
    settings: table.settings,
    youId: you.id,
    phase: table.phase,
    street: table.street,
    handNumber: table.handNumber,
    roundNumber: table.roundNumber,
    roundRunning: table.roundRunning,
    bigBlind: table.bigBlind,
    championId: table.championId,
    lastEvent: table.lastEvent,
    buttonSeat: table.buttonSeat,
    players: table.players.map((player) => ({
      ...seatView(player),
      chips: player.chips,
      inRound: player.inRound,
      wentAllIn: player.wentAllIn,
      status: player.status,
      cards: player === you || (revealAll && isContender(player)) ? player.cards : null,
      bet: player.bet,
      lastMove: player.lastMove,
    })),
    board: table.board,
    pot: potOf(table),
    currentBet: table.currentBet,
    turnId: table.turnId,
    winners: table.winners,
    options: optionsFor(table, you),
    timer,
  };
}

export function bantingView(
  table: BantingTable,
  you: BantingPlayer,
  timer: TimerView | null,
): BantingView {
  return {
    game: 'banting',
    settings: table.settings,
    youId: you.id,
    phase: table.phase,
    roundNumber: table.roundNumber,
    championId: table.championId,
    lastEvent: table.lastEvent,
    players: table.players.map((player) => ({
      ...seatView(player),
      status: player.status,
      cardCount: player.hand.length,
      cards: player === you || table.phase === 'champion' ? player.hand : null,
      lastMove: player.lastMove,
    })),
    pile: table.pile,
    mustInclude: table.turnId === you.id ? table.mustInclude : null,
    turnId: table.turnId,
    timer,
  };
}

export function honestyView(
  table: HonestyTable,
  you: HonestyPlayer,
  timer: TimerView | null,
): HonestyView {
  return {
    game: 'honesty',
    settings: table.settings,
    youId: you.id,
    phase: table.phase,
    roundNumber: table.roundNumber,
    championIds: table.championIds,
    pendingQuestion: table.pending,
    lastQuestion: table.questions.at(-1) ?? null,
    deckCount: table.deck.length,
    newCard: you.newCard,
    players: table.players.map((player) => ({
      ...seatView(player),
      isPlaying: player.isPlaying,
      cardCount: player.hand.length,
      cards: player === you ? player.hand : null,
      sets: player.sets,
    })),
    turnId: table.turnId,
    timer: table.pending ? null : timer,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseAction(value: unknown): Action | null {
  if (!isRecord(value)) return null;
  switch (value.kind) {
    case 'fold':
    case 'check':
    case 'call':
      return { kind: value.kind };
    case 'raise':
      return typeof value.to === 'number' ? { kind: 'raise', to: value.to } : null;
    default:
      return null;
  }
}

export function parseClientMessage(raw: string): ClientMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value)) return null;

  switch (value.type) {
    case 'join': {
      if (typeof value.name !== 'string') return null;
      const name = value.name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);
      return {
        type: 'join',
        name,
        token: typeof value.token === 'string' ? value.token : null,
        passkey: isPasskey(value.passkey) ? value.passkey : null,
      };
    }
    case 'act': {
      const action = parseAction(value.action);
      return action && { type: 'act', action };
    }
    case 'emote':
      return isEmoteId(value.emote) ? { type: 'emote', emote: value.emote } : null;
    case 'voice':
      return VOICE_STATES.some((state) => state === value.state)
        ? { type: 'voice', state: value.state as VoiceState }
        : null;
    case 'chat': {
      if (typeof value.text !== 'string') return null;
      const text = value.text.trim().replace(/\s+/g, ' ').slice(0, MAX_CHAT_LENGTH);
      return text ? { type: 'chat', text } : null;
    }
    case 'signal':
      return typeof value.to === 'string' && typeof value.data === 'string'
        ? { type: 'signal', to: value.to, data: value.data }
        : null;
    case 'play':
      return Array.isArray(value.cards) && value.cards.length <= MAX_HAND_SIZE && value.cards.every(isCard)
        ? { type: 'play', cards: value.cards }
        : null;
    case 'ask':
      return typeof value.targetId === 'string' && isCard(value.card)
        ? { type: 'ask', targetId: value.targetId, card: value.card }
        : null;
    case 'configure':
      return { type: 'configure', settings: value.settings };
    case 'addBot':
      return isDifficulty(value.difficulty)
        ? { type: 'addBot', difficulty: value.difficulty }
        : null;
    case 'removeBot':
      return typeof value.playerId === 'string'
        ? { type: 'removeBot', playerId: value.playerId }
        : null;
    case 'start':
    case 'pass':
    case 'back':
    case 'leave':
      return { type: value.type };
    default:
      return null;
  }
}
