const NAME_KEY = 'pokeran:name';
const LAST_ROOM_KEY = 'pokeran:last-room';
const tokenKey = (code: string) => `pokeran:token:${code}`;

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

const TUTORIAL_KEY = 'pokeran:tutorial';

export const hasSeenTutorial = () => localStorage.getItem(TUTORIAL_KEY) !== null;
export const markTutorialSeen = () => localStorage.setItem(TUTORIAL_KEY, 'seen');
