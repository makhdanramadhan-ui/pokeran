const RELOADED_AT_KEY = 'pokeran:reloaded-at';
const RELOAD_COOLDOWN_MS = 60_000;

export function reloadAfterDeploy(): void {
  window.addEventListener('vite:preloadError', () => {
    const reloadedAt = Number(sessionStorage.getItem(RELOADED_AT_KEY));
    if (Date.now() - reloadedAt < RELOAD_COOLDOWN_MS) return;
    sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()));
    window.location.reload();
  });
}
