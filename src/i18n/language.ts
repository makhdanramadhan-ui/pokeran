import { useSyncExternalStore } from 'react';
import { loadLanguage, saveLanguage } from '../storage.ts';
import { en } from './en.ts';
import { id, type Messages } from './id.ts';

const MESSAGES = { id, en } satisfies Record<string, Messages>;

export type Language = keyof typeof MESSAGES;
export const LANGUAGES = Object.keys(MESSAGES) as Language[];

const listeners = new Set<() => void>();
const saved = loadLanguage();
let language: Language = LANGUAGES.find((option) => option === saved) ?? 'id';
document.documentElement.lang = language;

export const getLanguage = (): Language => language;
export const messages = (): Messages => MESSAGES[language];

export function setLanguage(next: Language): void {
  language = next;
  document.documentElement.lang = next;
  saveLanguage(next);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useLanguage = (): Language => useSyncExternalStore(subscribe, getLanguage);
