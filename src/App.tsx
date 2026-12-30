import type { GameId } from '../shared/games.ts';
import { useLanguage } from './i18n/language.ts';
import { AiSetup } from './components/AiSetup.tsx';
import { GameSelect, OpponentSelect } from './components/MenuScreens.tsx';
import { OnlineLobby } from './components/OnlineLobby.tsx';
import { Room } from './components/Room.tsx';
import { InstalledPopup } from './components/InstallButton.tsx';
import { TitleScreen } from './components/TitleScreen.tsx';
import { GAME_PATHS, usePathname } from './navigation.ts';

export function App() {
  useLanguage();
  return (
    <>
      <Screen />
      <InstalledPopup />
    </>
  );
}

function Screen() {
  const path = usePathname().replace(/\/$/, '');
  const code = /^\/meja\/([A-Z0-9]+)$/i.exec(path)?.[1]?.toUpperCase();
  if (code) return <Room key={code} code={code} />;
  if (path === '/main') return <GameSelect />;

  for (const game of Object.keys(GAME_PATHS) as GameId[]) {
    if (path === GAME_PATHS[game]) return <OpponentSelect game={game} />;
    if (path === `${GAME_PATHS[game]}/online`) return <OnlineLobby game={game} />;
    if (path === `${GAME_PATHS[game]}/ai`) return <AiSetup game={game} />;
  }
  return <TitleScreen />;
}
