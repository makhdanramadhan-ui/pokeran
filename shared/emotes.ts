export const EMOTES = {
  laugh: { face: '😂', text: 'Wkwkwk!' },
  weak: { face: '😜', text: 'Cupu!' },
  scared: { face: '🐔', text: 'Takut ya?' },
  cry: { face: '😭', text: 'Nangis dong!' },
  angry: { face: '😡', text: 'Kesel gue!' },
  bluff: { face: '🤥', text: 'Bohong tuh!' },
  cool: { face: '😎', text: 'Santai aja, bos!' },
  hurry: { face: '⏰', text: 'Lama banget!' },
  bored: { face: '🥱', text: 'Ngantuk nih...' },
  luck: { face: '🍀', text: 'Hoki doang!' },
  rich: { face: '🤑', text: 'Makasih chipnya!' },
  respect: { face: '🫡', text: 'Jago juga!' },
} as const;

export type EmoteId = keyof typeof EMOTES;

export const isEmoteId = (value: unknown): value is EmoteId =>
  typeof value === 'string' && Object.hasOwn(EMOTES, value);
