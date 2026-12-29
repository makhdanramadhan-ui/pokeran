export const DIFFICULTIES = {
  easy: { name: 'Easy', tagline: 'Santai, sering ceroboh' },
  medium: { name: 'Medium', tagline: 'Main rapi, jarang salah' },
  hard: { name: 'Hard', tagline: 'Hitung peluang, bisa gertak' },
} as const;

export type Difficulty = keyof typeof DIFFICULTIES;

export const isDifficulty = (value: unknown): value is Difficulty =>
  typeof value === 'string' && Object.hasOwn(DIFFICULTIES, value);
