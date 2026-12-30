import { GAMES, isGameId, type GameId } from './games.ts';

export const TURN_SECONDS = { min: 1, max: 20, step: 1 };
export const STARTING_CHIPS = { min: 500, max: 10_000, step: 500 };
export const PLAYER_LIMITS = {
  holdem: { min: GAMES.holdem.minPlayers, max: GAMES.holdem.capacity, step: 1 },
  honesty: { min: GAMES.honesty.minPlayers, max: GAMES.honesty.capacity, step: 1 },
};
export const BANTING_HAND_SIZES = [7, 10, 13] as const;
export const BANTING_STARTERS = ['lowest', 'champion'] as const;
export const HONESTY_HAND_SIZES = [3, 4, 5] as const;

export interface HoldemSettings {
  turnSeconds: number;
  startingChips: number;
  playerLimit: number;
}

export interface BantingSettings {
  turnSeconds: number;
  handSize: (typeof BANTING_HAND_SIZES)[number];
  starter: (typeof BANTING_STARTERS)[number];
}

export interface HonestySettings {
  turnSeconds: number;
  handSize: (typeof HONESTY_HAND_SIZES)[number] | null;
  playerLimit: number;
}

export type GameSetup =
  | { game: 'holdem'; settings: HoldemSettings }
  | { game: 'banting'; settings: BantingSettings }
  | { game: 'honesty'; settings: HonestySettings };

export const DEFAULT_SETUPS = {
  holdem: {
    game: 'holdem',
    settings: { turnSeconds: 10, startingChips: 1_000, playerLimit: GAMES.holdem.capacity },
  },
  banting: { game: 'banting', settings: { turnSeconds: 20, handSize: 13, starter: 'lowest' } },
  honesty: {
    game: 'honesty',
    settings: { turnSeconds: 20, handSize: null, playerLimit: GAMES.honesty.capacity },
  },
} as const satisfies { [Game in GameId]: Extract<GameSetup, { game: Game }> };

export const seatLimit = (setup: GameSetup): number =>
  setup.game === 'banting' ? GAMES.banting.capacity : setup.settings.playerLimit;

function isInRange(
  value: unknown,
  { min, max, step }: { min: number; max: number; step: number },
): value is number {
  return typeof value === 'number' && value >= min && value <= max && (value - min) % step === 0;
}

const isOneOf = <T>(value: unknown, options: readonly T[]): value is T =>
  options.some((option) => option === value);

export function parseGameSetup(game: unknown, value: unknown): GameSetup | null {
  if (!isGameId(game)) return null;
  const { turnSeconds, startingChips, playerLimit, handSize, starter } = (value ?? {}) as Record<
    string,
    unknown
  >;
  if (!isInRange(turnSeconds, TURN_SECONDS)) return null;
  switch (game) {
    case 'holdem':
      return isInRange(startingChips, STARTING_CHIPS) && isInRange(playerLimit, PLAYER_LIMITS[game])
        ? { game, settings: { turnSeconds, startingChips, playerLimit } }
        : null;
    case 'banting':
      return isOneOf(handSize, BANTING_HAND_SIZES) && isOneOf(starter, BANTING_STARTERS)
        ? { game, settings: { turnSeconds, handSize, starter } }
        : null;
    case 'honesty':
      return (handSize === null || isOneOf(handSize, HONESTY_HAND_SIZES)) &&
        isInRange(playerLimit, PLAYER_LIMITS[game])
        ? { game, settings: { turnSeconds, handSize, playerLimit } }
        : null;
  }
}
