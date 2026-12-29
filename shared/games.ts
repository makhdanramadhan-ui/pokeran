export const GAMES = {
  holdem: {
    name: "Texas Hold'em",
    tagline: 'Dua kartu rahasia, lima kartu meja, adu berani taruhan chip.',
    capacity: 10,
  },
  banting: {
    name: 'Poker',
    tagline: 'Alias capsa banting. Tanpa taruhan, cepat-cepatan habisin 13 kartu.',
    capacity: 4,
  },
} as const;

export type GameId = keyof typeof GAMES;

export const isGameId = (value: unknown): value is GameId =>
  typeof value === 'string' && Object.hasOwn(GAMES, value);
