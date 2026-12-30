import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { GameId } from '../shared/games.ts';
import { gameAudio } from './audio/gameAudio.ts';

export interface RoomEntry {
  autoJoin?: boolean;
  passkey?: string | null;
}

export const GAME_PATHS: Record<GameId, string> = {
  holdem: '/texas',
  banting: '/poker',
  honesty: '/kejujuran',
};

const TABLE_DEPTH = 4;

const listeners = new Set<() => void>();
let currentPath = window.location.pathname;
let transitionEnd: Promise<unknown> = Promise.resolve();

export const screenSettled = () => transitionEnd;

function depthOf(path: string): number {
  if (path.startsWith('/meja/')) return TABLE_DEPTH;
  const segments = path.split('/').filter(Boolean);
  return segments[0] === 'main' || segments.length === 0 ? segments.length : segments.length + 1;
}

function showCurrentPath(): void {
  currentPath = window.location.pathname;
  for (const listener of listeners) listener();
}

function transitionToCurrentPath({ hasUAVisualTransition }: PopStateEvent): void {
  const nextPath = window.location.pathname;
  if (nextPath === currentPath) return;
  gameAudio.play('uiWhoosh');
  if (hasUAVisualTransition || !document.startViewTransition) {
    showCurrentPath();
    return;
  }
  const isBack = depthOf(nextPath) < depthOf(currentPath);
  const isTable = [nextPath, currentPath].some((path) => depthOf(path) === TABLE_DEPTH);
  document.documentElement.dataset.motion = `${isTable ? 'zoom' : 'slide'}-${isBack ? 'back' : 'forward'}`;
  const { finished } = document.startViewTransition(() => flushSync(showCurrentPath));
  transitionEnd = finished.catch(() => undefined);
}

window.addEventListener('popstate', transitionToCurrentPath);

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => currentPath);
}

export const roomEntry = (): RoomEntry => (window.history.state as RoomEntry | null) ?? {};

export function navigate(path: string, state: RoomEntry = {}): void {
  window.history.pushState(state, '', path);
  window.dispatchEvent(new PopStateEvent('popstate', { state }));
}
