import type { Card } from './cards.ts';
import { isEmoteId, type EmoteId } from './emotes.ts';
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
  type VoiceState,
  type Winner,
} from './table.ts';

export const MAX_NAME_LENGTH = 14;
export const ROOM_CODE_LENGTH = 5;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const CLOSE_REPLACED = 4000;
export const CLOSE_REJECTED = 4001;

export type ClientMessage =
  | { type: 'join'; name: string; token: string | null }
  | { type: 'start' }
  | { type: 'act'; action: Action }
  | { type: 'back' }
  | { type: 'leave' }
  | { type: 'emote'; emote: EmoteId }
  | { type: 'voice'; state: VoiceState }
  | { type: 'signal'; to: string; data: string };

export interface RoomSummary {
  code: string;
  players: string[];
  playing: boolean;
  roundNumber: number;
}

export type RejectReason = 'not_found' | 'full' | 'session_expired';

export type ServerMessage =
  | { type: 'joined'; token: string }
  | { type: 'rejected'; reason: RejectReason }
  | { type: 'table'; view: TableView }
  | { type: 'emote'; playerId: string; emote: EmoteId }
  | { type: 'signal'; from: string; data: string };

export interface PlayerView {
  id: string;
  name: string;
  seat: number;
  chips: number;
  points: number;
  inRound: boolean;
  connected: boolean;
  away: boolean;
  voice: VoiceState;
  wentAllIn: boolean;
  status: Status;
  cards: Card[] | null;
  bet: number;
  lastMove: Move | null;
}

export interface TableView {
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
  players: PlayerView[];
  board: Card[];
  pot: number;
  currentBet: number;
  turnId: string | null;
  winners: Winner[];
  options: Options | null;
  timer: { remaining: number; total: number } | null;
}

export function viewFor(table: Table, you: Player, timer: TableView['timer']): TableView {
  const revealAll = table.phase === 'runout' || table.showdown;
  return {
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
      id: player.id,
      name: player.name,
      seat: player.seat,
      chips: player.chips,
      points: player.points,
      inRound: player.inRound,
      connected: player.disconnectedAt === null,
      away: player.away,
      voice: player.voice,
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
      return { type: 'join', name, token: typeof value.token === 'string' ? value.token : null };
    }
    case 'act': {
      const action = parseAction(value.action);
      return action && { type: 'act', action };
    }
    case 'emote':
      return isEmoteId(value.emote) ? { type: 'emote', emote: value.emote } : null;
    case 'voice':
      return value.state === 'off' || value.state === 'muted' || value.state === 'live'
        ? { type: 'voice', state: value.state }
        : null;
    case 'signal':
      return typeof value.to === 'string' && typeof value.data === 'string'
        ? { type: 'signal', to: value.to, data: value.data }
        : null;
    case 'start':
    case 'back':
    case 'leave':
      return { type: value.type };
    default:
      return null;
  }
}
