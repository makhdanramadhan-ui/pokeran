import { Home } from './components/Home.tsx';
import { Room } from './components/Room.tsx';
import { usePathname } from './navigation.ts';

export function App() {
  const code = /^\/meja\/([A-Z0-9]+)\/?$/i.exec(usePathname())?.[1]?.toUpperCase();
  return code ? <Room key={code} code={code} /> : <Home />;
}
