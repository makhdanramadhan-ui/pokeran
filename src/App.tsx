import { useState } from 'react';
import type { GameId } from '../shared/games.ts';
import { GamePicker } from './components/GamePicker.tsx';
import { Home } from './components/Home.tsx';
import { Room } from './components/Room.tsx';
import { Tutorial } from './components/Tutorial.tsx';
import { usePathname } from './navigation.ts';
import { hasSeenTutorial, loadGame, saveGame } from './storage.ts';

export function App() {
  const code = /^\/meja\/([A-Z0-9]+)\/?$/i.exec(usePathname())?.[1]?.toUpperCase();
  return code ? <Room key={code} code={code} /> : <Lobby />;
}

function Lobby() {
  const [game, setGame] = useState(loadGame);
  const [needsTutorial, setNeedsTutorial] = useState(false);

  function choose(chosen: GameId) {
    saveGame(chosen);
    setNeedsTutorial(!hasSeenTutorial(chosen));
    setGame(chosen);
  }

  if (!game) {
    return (
      <main className="home welcome">
        <div className="home-main">
          <h1>Pokeran Yuk!</h1>
          <p className="home-intro">Mau main yang mana? Nanti bisa diganti kapan aja.</p>
          <GamePicker selected={null} onSelect={choose} />
        </div>
      </main>
    );
  }
  if (needsTutorial) {
    return (
      <main className="home">
        <Tutorial game={game} onClose={() => setNeedsTutorial(false)} />
      </main>
    );
  }
  return <Home initialGame={game} />;
}
