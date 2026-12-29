const NAME_KEY = 'pokeran:name';
const tokenKey = (code: string) => `pokeran:token:${code}`;

export const loadName = () => localStorage.getItem(NAME_KEY) ?? '';
export const saveName = (name: string) => localStorage.setItem(NAME_KEY, name.trim());
export const loadToken = (code: string) => localStorage.getItem(tokenKey(code));
export const saveToken = (code: string, token: string) => localStorage.setItem(tokenKey(code), token);
export const clearToken = (code: string) => localStorage.removeItem(tokenKey(code));

const TUTORIAL_KEY = 'pokeran:tutorial';

export const hasSeenTutorial = () => localStorage.getItem(TUTORIAL_KEY) !== null;
export const markTutorialSeen = () => localStorage.setItem(TUTORIAL_KEY, 'seen');
