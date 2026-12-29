import { useState } from 'react';
import { Home } from './components/Home.tsx';
import { Room } from './components/Room.tsx';
import { Tutorial } from './components/Tutorial.tsx';
import { usePathname } from './navigation.ts';
import { hasSeenTutorial, markTutorialSeen } from './storage.ts';

export function App() {
  const code = /^\/meja\/([A-Z0-9]+)\/?$/i.exec(usePathname())?.[1]?.toUpperCase();
  const [isFirstVisit, setIsFirstVisit] = useState(() => !hasSeenTutorial());

  function finishTutorial() {
    markTutorialSeen();
    setIsFirstVisit(false);
  }

  return (
    <>
      {code ? <Room key={code} code={code} /> : <Home />}
      {isFirstVisit && <Tutorial onClose={finishTutorial} />}
    </>
  );
}
