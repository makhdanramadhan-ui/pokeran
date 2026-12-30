export const EMOTES = {
  laugh: '😂',
  weak: '😜',
  scared: '🐔',
  cry: '😭',
  angry: '😡',
  bluff: '🤥',
  cool: '😎',
  hurry: '⏰',
  bored: '🥱',
  luck: '🍀',
  rich: '🤑',
  respect: '🫡',
} as const;

export type EmoteId = keyof typeof EMOTES;

export const isEmoteId = (value: unknown): value is EmoteId =>
  typeof value === 'string' && Object.hasOwn(EMOTES, value);
