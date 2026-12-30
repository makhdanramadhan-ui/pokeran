export const DIFFICULTIES = { easy: 'Easy', medium: 'Medium', hard: 'Hard' } as const;

export type Difficulty = keyof typeof DIFFICULTIES;

export const isDifficulty = (value: unknown): value is Difficulty =>
  typeof value === 'string' && Object.hasOwn(DIFFICULTIES, value);
