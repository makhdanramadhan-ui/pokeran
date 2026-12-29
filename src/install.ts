import { useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

type InstallState = 'installed' | 'promptable' | 'manual';

let promptEvent: BeforeInstallPromptEvent | null = null;
let installed =
  window.matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in navigator && navigator.standalone === true);
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  promptEvent = event as BeforeInstallPromptEvent;
  notify();
});

window.addEventListener('appinstalled', () => {
  installed = true;
  notify();
});

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getState(): InstallState {
  if (installed) return 'installed';
  return promptEvent ? 'promptable' : 'manual';
}

export const useInstallState = () => useSyncExternalStore(subscribe, getState);

export async function promptInstall(): Promise<void> {
  const event = promptEvent;
  promptEvent = null;
  await event?.prompt();
  notify();
}
