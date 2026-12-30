import { useSyncExternalStore } from 'react';
import { navigate } from './navigation.ts';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallApis {
  getInstalledRelatedApps?: () => Promise<unknown[]>;
}

interface LaunchQueue {
  setConsumer(consumer: (launch: { targetURL?: string }) => void): void;
}

export type InstallState = 'standalone' | 'installed' | 'installing' | 'promptable' | 'manual';

interface InstallSnapshot {
  state: InstallState;
  isJustInstalled: boolean;
}

const standalone = window.matchMedia('(display-mode: standalone)');
const isStandalone = () =>
  standalone.matches || ('standalone' in navigator && navigator.standalone === true);

const listeners = new Set<() => void>();
let promptEvent: BeforeInstallPromptEvent | null = null;
let snapshot: InstallSnapshot = {
  state: isStandalone() ? 'standalone' : 'manual',
  isJustInstalled: false,
};

function update(state: InstallState, isJustInstalled = false): void {
  snapshot = { state: isStandalone() ? 'standalone' : state, isJustInstalled };
  for (const listener of listeners) listener();
}

export const isAndroid = /Android/i.test(navigator.userAgent);

export const appLink = isAndroid
  ? `intent://${window.location.host}/#Intent;scheme=https;action=android.intent.action.VIEW;end`
  : '/';

standalone.addEventListener('change', () => update(snapshot.state));

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  promptEvent = event as BeforeInstallPromptEvent;
  update('promptable');
});

window.addEventListener('appinstalled', () => update('installed', true));

void (navigator as Navigator & InstallApis).getInstalledRelatedApps?.().then((apps) => {
  if (apps.length > 0) update('installed');
});

(window as Window & { launchQueue?: LaunchQueue }).launchQueue?.setConsumer(({ targetURL }) => {
  const path = targetURL ? new URL(targetURL).pathname : '/';
  if (path !== '/' && path !== window.location.pathname) navigate(path);
});

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useInstall = () => useSyncExternalStore(subscribe, () => snapshot);

export const dismissInstalled = () => update('installed');

export async function promptInstall(): Promise<void> {
  const event = promptEvent;
  if (!event) return;
  promptEvent = null;
  const { outcome } = await event.prompt();
  if (snapshot.state === 'promptable') update(outcome === 'accepted' ? 'installing' : 'manual');
}
