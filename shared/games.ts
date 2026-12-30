export const GAMES = {
  holdem: { minPlayers: 2, minPresent: 2, capacity: 10 },
  banting: { minPlayers: 4, minPresent: 1, capacity: 4 },
  honesty: { minPlayers: 3, minPresent: 1, capacity: 10 },
} as const;

export type GameId = keyof typeof GAMES;

export const isGameId = (value: unknown): value is GameId =>
  typeof value === 'string' && Object.hasOwn(GAMES, value);
