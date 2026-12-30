import type { GameId } from '../shared/games.ts';

const WELCOME_KEY = 'pokeran:welcome';
const LANGUAGE_KEY = 'pokeran:language';
const NAME_KEY = 'pokeran:name';
const LAST_ROOM_KEY = 'pokeran:last-room';
const tokenKey = (code: string) => `pokeran:token:${code}`;

export const loadLanguage = () => localStorage.getItem(LANGUAGE_KEY);
export const saveLanguage = (language: string) => localStorage.setItem(LANGUAGE_KEY, language);
export const loadName = () => localStorage.getItem(NAME_KEY) ?? '';
export const saveName = (name: string) => localStorage.setItem(NAME_KEY, name.trim());
export const loadToken = (code: string) => localStorage.getItem(tokenKey(code));
export const loadLastRoom = () => localStorage.getItem(LAST_ROOM_KEY);

export function saveToken(code: string, token: string): void {
  localStorage.setItem(tokenKey(code), token);
  localStorage.setItem(LAST_ROOM_KEY, code);
}

export function clearToken(code: string): void {
  localStorage.removeItem(tokenKey(code));
  if (loadLastRoom() === code) localStorage.removeItem(LAST_ROOM_KEY);
}

const tutorialKey = (game: GameId) =>
  game === 'holdem' ? 'pokeran:tutorial' : `pokeran:tutorial:${game}`;

export const hasSeenTutorial = (game: GameId) => localStorage.getItem(tutorialKey(game)) !== null;
export const markTutorialSeen = (game: GameId) =>
  localStorage.setItem(tutorialKey(game), 'seen');

export const hasSeenWelcome = () => localStorage.getItem(WELCOME_KEY) !== null;
export const markWelcomeSeen = () => localStorage.setItem(WELCOME_KEY, 'seen');
