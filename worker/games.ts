import {
  addBantingPlayer,
  canAnswer,
  createBantingTable,
  pass,
  playCards,
  playOnTimeout,
  removeBantingPlayer,
  startBantingRound,
  type BantingTable,
} from '../shared/banting.ts';
import { chooseBantingPlay } from '../shared/bantingBot.ts';
import { shuffledDeck } from '../shared/cards.ts';
import type { Difficulty } from '../shared/difficulty.ts';
import {
  addHonestyPlayer,
  answerQuestion,
  ask,
  askOnTimeout,
  createHonestyTable,
  removeHonestyPlayer,
  startHonestyRound,
  type HonestyTable,
} from '../shared/honesty.ts';
import { chooseQuestion } from '../shared/honestyBot.ts';
import { chooseHoldemAction } from '../shared/holdemBot.ts';
import {
  bantingView,
  holdemView,
  honestyView,
  type ClientMessage,
  type RoomView,
  type TimerView,
} from '../shared/protocol.ts';
import { isPresent, type Identity, type SeatedPlayer } from '../shared/seating.ts';
import { parseGameSetup, type GameSetup } from '../shared/settings.ts';
import {
  act,
  actOnTimeout,
  addPlayer,
  changeStartingChips,
  createTable,
  dealRunout,
  isHandRunning,
  removePlayer,
  resumeRound,
  startNextHand,
  type Player,
  type Table,
} from '../shared/table.ts';

export type GameTable = Table | BantingTable | HonestyTable;

type MoveMessage = Extract<ClientMessage, { type: 'act' | 'play' | 'pass' | 'ask' }>;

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

const STAND_IN_LEVEL: Difficulty = 'medium';
const AWAY_TURN_MS = 2_000;
const AUTO_PASS_MS = 1_200;
const BOT_TURN_MS = { min: 900, max: 2_400 };
const WAITING_MS = 10_000;
const RUNOUT_MS = 1_600;
const RESULT_MS = 8_000;
const HONESTY_BOT_TURN_MS = { min: 1_900, max: 2_900 };
const HONESTY_CHAMPION_MS = 13_000;
const ANSWER_DELAY_MS = 3_000;
const CHAMPION_MS = 10_000;

export function createGameTable(setup: GameSetup): GameTable {
  switch (setup.game) {
    case 'holdem':
      return createTable(setup.settings);
    case 'banting':
      return createBantingTable(setup.settings);
    case 'honesty':
      return createHonestyTable(setup.settings);
  }
}

export function configure(table: GameTable, settings: unknown): void {
  const isRoundRunning = table.game === 'holdem' && table.roundRunning;
  const setup = parseGameSetup(table.game, settings);
  if (table.phase !== 'lobby' || isRoundRunning || !setup) return;
  table.settings = setup.settings;
  if (table.game === 'holdem') changeStartingChips(table, table.settings.startingChips);
}

export function bindGame(table: GameTable): BoundGame {
  switch (table.game) {
    case 'holdem':
      return bindHoldem(table);
    case 'banting':
      return bindBanting(table);
    case 'honesty':
      return bindHonesty(table);
  }
}

const between = ({ min, max }: { min: number; max: number }) =>
  Math.round(min + Math.random() * (max - min));

const botLevelOf = (player: SeatedPlayer): Difficulty | null =>
  player.bot ?? (isPresent(player) ? null : STAND_IN_LEVEL);

function thinkingTime({ settings }: GameTable, range: { min: number; max: number }): number {
  return Math.min(settings.turnSeconds * 1_000, between(range));
}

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
      const bot = table.players.find(({ id, bot }) => bot && id === table.turnId);
      const action = bot?.bot && chooseHoldemAction(table, bot, bot.bot);
      if (action) act(table, bot, action);
      else if (table.phase === 'betting') actOnTimeout(table);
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
        case 'betting': {
          const player = table.players.find(({ id }) => id === table.turnId);
          if (player?.bot) return thinkingTime(table, BOT_TURN_MS);
          const limit = table.settings.turnSeconds * 1_000;
          return player?.away ? Math.min(limit, AWAY_TURN_MS) : limit;
        }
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
      if (table.phase !== 'playing') {
        startBantingRound(table, shuffledDeck());
        return;
      }
      const player = table.players.find(({ id }) => id === table.turnId);
      if (!player) return;
      const level = botLevelOf(player);
      if (level) {
        const cards = chooseBantingPlay(table, player, level);
        if (cards) playCards(table, player, cards);
        else pass(table, player);
      } else if (canAnswer(table, player)) {
        playOnTimeout(table);
      } else {
        pass(table, player);
      }
    },
    step: () => [table.roundNumber, table.phase, table.turnCount].join(':'),
    duration() {
      if (table.phase === 'lobby') return null;
      if (table.phase === 'champion') return CHAMPION_MS;
      const player = table.players.find(({ id }) => id === table.turnId);
      if (!player || botLevelOf(player)) return thinkingTime(table, BOT_TURN_MS);
      const limit = table.settings.turnSeconds * 1_000;
      return canAnswer(table, player) ? limit : Math.min(limit, AUTO_PASS_MS);
    },
    view: (playerId, timer) => bantingView(table, lookup(table.players, playerId), timer),
  };
}

function bindHonesty(table: HonestyTable): BoundGame {
  const find = ({ id }: SeatedPlayer) => lookup(table.players, id);
  return {
    seat: (identity) => addHonestyPlayer(table, identity),
    seated: () => table.players,
    isSpectating: (player) => table.phase !== 'playing' || !find(player).isPlaying,
    remove: (player) => removeHonestyPlayer(table, find(player)),
    start: () => void startHonestyRound(table, shuffledDeck()),
    resume: () => undefined,
    act: (player, message) =>
      message.type === 'ask' && ask(table, find(player), message.targetId, message.card),
    expire() {
      if (table.phase !== 'playing') {
        startHonestyRound(table, shuffledDeck());
        return;
      }
      if (table.pending) {
        answerQuestion(table);
        return;
      }
      const player = table.players.find(({ id }) => id === table.turnId);
      const level = player && botLevelOf(player);
      const guess = level && chooseQuestion(table, player, level);
      if (guess) ask(table, player, guess.targetId, guess.card);
      else askOnTimeout(table);
    },
    step: () => 
      [table.roundNumber, table.phase, table.turnCount, table.pending !== null].join(':'),
    duration() {
      if (table.phase === 'lobby') return null;
      if (table.phase === 'champion') return HONESTY_CHAMPION_MS;
      if (table.pending) return ANSWER_DELAY_MS;
      const player = table.players.find(({ id }) => id === table.turnId);
      return !player || botLevelOf(player)
        ? thinkingTime(table, HONESTY_BOT_TURN_MS)
        : table.settings.turnSeconds * 1_000;
    },
    view: (playerId, timer) => honestyView(table, lookup(table.players, playerId), timer),
  };
}
