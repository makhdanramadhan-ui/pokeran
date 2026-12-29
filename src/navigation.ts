import { useSyncExternalStore } from 'react';
import type { GameId } from '../shared/games.ts';

export interface RoomEntry {
  autoJoin?: boolean;
  passkey?: string | null;
}

export const GAME_PATHS: Record<GameId, string> = {
  holdem: '/texas',
  banting: '/poker',
  honesty: '/kejujuran',
};

function subscribe(listener: () => void): () => void {
  window.addEventListener('popstate', listener);
  return () => window.removeEventListener('popstate', listener);
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

export const roomEntry = (): RoomEntry => (window.history.state as RoomEntry | null) ?? {};

export function navigate(path: string, state: RoomEntry = {}): void {
  window.history.pushState(state, '', path);
  window.dispatchEvent(new PopStateEvent('popstate', { state }));
}
