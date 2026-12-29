import {
  addBantingPlayer,
  createBantingTable,
  pass,
  playCards,
  playOnTimeout,
  removeBantingPlayer,
  startBantingRound,
  type BantingTable,
} from '../shared/banting.ts';
import { shuffledDeck } from '../shared/cards.ts';
import type { GameId } from '../shared/games.ts';
import {
  bantingView,
  holdemView,
  type ClientMessage,
  type RoomView,
  type TimerView,
} from '../shared/protocol.ts';
import { isPresent, type Identity, type SeatedPlayer } from '../shared/seating.ts';
import {
  act,
  actOnTimeout,
  addPlayer,
  createTable,
  dealRunout,
  isHandRunning,
  removePlayer,
  resumeRound,
  startNextHand,
  type Player,
  type Table,
} from '../shared/table.ts';

export type GameTable = Table | BantingTable;

type MoveMessage = Extract<ClientMessage, { type: 'act' | 'play' | 'pass' }>;

export interface BoundGame {
  seat(identity: Identity): SeatedPlayer | null;
  seated(): SeatedPlayer[];
  isSpectating(player: SeatedPlayer): boolean;
  remove(player: SeatedPlayer): void;
  start(): void;
  resume(player: SeatedPlayer): void;
  act(player: SeatedPlayer, message: MoveMessage): boolean;
  expire(): void;
  step(): string;
  duration(): number | null;
  view(playerId: string, timer: TimerView | null): RoomView;
}

const AWAY_TURN_MS = 2_000;
const HOLDEM_TURN_MS = 10_000;
const WAITING_MS = 10_000;
const RUNOUT_MS = 1_600;
const RESULT_MS = 8_000;
const BANTING_TURN_MS = 20_000;
const CHAMPION_MS = 10_000;

export const createGameTable = (game: GameId): GameTable =>
  game === 'banting' ? createBantingTable() : createTable();

export const bindGame = (table: GameTable): BoundGame =>
  table.game === 'banting' ? bindBanting(table) : bindHoldem(table);

function lookup<T extends SeatedPlayer>(players: T[], id: string): T {
  const player = players.find((candidate) => candidate.id === id);
  if (!player) throw new Error('The player is not at this table');
  return player;
}

function bindHoldem(table: Table): BoundGame {
  const find = ({ id }: SeatedPlayer): Player => lookup(table.players, id);
  return {
    seat: (identity) => addPlayer(table, identity),
    seated: () => table.players.filter(({ left }) => !left),
    isSpectating: (player) => !isHandRunning(table) || find(player).status === 'idle',
    remove: (player) => removePlayer(table, find(player)),
    start: () => void startNextHand(table, shuffledDeck()),
    resume: (player) => void resumeRound(table, find(player), shuffledDeck()),
    act: (player, message) => message.type === 'act' && act(table, find(player), message.action),
    expire() {
      if (table.phase === 'betting') actOnTimeout(table);
      else if (table.phase === 'runout') dealRunout(table);
      else startNextHand(table, shuffledDeck());
    },
    step: () => [table.handNumber, table.phase, table.street, table.turnId].join(':'),
    duration() {
      switch (table.phase) {
        case 'lobby':
          return null;
        case 'waiting':
          return WAITING_MS;
        case 'runout':
          return RUNOUT_MS;
        case 'result':
          return RESULT_MS;
        case 'champion':
          return CHAMPION_MS;
        case 'betting':
          return table.players.find(({ id }) => id === table.turnId)?.away
            ? AWAY_TURN_MS
            : HOLDEM_TURN_MS;
      }
    },
    view: (playerId, timer) => holdemView(table, lookup(table.players, playerId), timer),
  };
}

function bindBanting(table: BantingTable): BoundGame {
  const find = ({ id }: SeatedPlayer) => lookup(table.players, id);
  return {
    seat: (identity) => addBantingPlayer(table, identity),
    seated: () => table.players,
    isSpectating: (player) => table.phase !== 'playing' || find(player).status === 'idle',
    remove: (player) => removeBantingPlayer(table, find(player)),
    start: () => void startBantingRound(table, shuffledDeck()),
    resume: () => undefined,
    act(player, message) {
      if (message.type === 'play') return playCards(table, find(player), message.cards);
      return message.type === 'pass' && pass(table, find(player));
    },
    expire() {
      if (table.phase === 'playing') playOnTimeout(table);
      else startBantingRound(table, shuffledDeck());
    },
    step: () => [table.roundNumber, table.phase, table.turnCount].join(':'),
    duration() {
      if (table.phase === 'lobby') return null;
      if (table.phase === 'champion') return CHAMPION_MS;
      const player = table.players.find(({ id }) => id === table.turnId);
      return player && isPresent(player) ? BANTING_TURN_MS : AWAY_TURN_MS;
    },
    view: (playerId, timer) => bantingView(table, lookup(table.players, playerId), timer),
  };
}
