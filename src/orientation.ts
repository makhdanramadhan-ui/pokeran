import { useSyncExternalStore } from 'react';

type Orientation = 'landscape' | 'portrait';

interface LockableOrientation {
  lock?: (orientation: Orientation) => Promise<void>;
}

const landscape = window.matchMedia('(orientation: landscape)');

function subscribe(listener: () => void): () => void {
  landscape.addEventListener('change', listener);
  return () => landscape.removeEventListener('change', listener);
}

export const useOrientation = (): Orientation =>
  useSyncExternalStore(subscribe, () => (landscape.matches ? 'landscape' : 'portrait'));

export async function rotateTo(orientation: Orientation): Promise<boolean> {
  const { lock } = screen.orientation as ScreenOrientation & LockableOrientation;
  if (!lock) return false;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
  try {
    if (!isStandalone && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    }
    await lock.call(screen.orientation, orientation);
    return true;
  } catch (error) {
    console.warn('The screen could not be rotated', error);
    if (document.fullscreenElement) await document.exitFullscreen();
    return false;
  }
}
