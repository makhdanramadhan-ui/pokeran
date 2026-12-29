export const GAMES = {
  holdem: {
    name: "Texas Hold'em",
    tagline: 'Dua kartu rahasia, lima kartu meja, adu berani taruhan chip.',
    minPlayers: 2,
    capacity: 10,
  },
  banting: {
    name: 'Poker',
    tagline: 'Alias capsa banting. Tanpa taruhan, cepat-cepatan habisin 13 kartu.',
    minPlayers: 2,
    capacity: 4,
  },
  honesty: {
    name: 'Kartu Kejujuran',
    tagline: 'Tebak kartu lawan, kumpulin 4 kembar. Yang ditanya nggak boleh bohong.',
    minPlayers: 3,
    capacity: 10,
  },
} as const;

export type GameId = keyof typeof GAMES;

export const isGameId = (value: unknown): value is GameId =>
  typeof value === 'string' && Object.hasOwn(GAMES, value);
