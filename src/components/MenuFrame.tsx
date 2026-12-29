import type { ReactNode } from 'react';
import type { GameId } from '../../shared/games.ts';
import { navigate } from '../navigation.ts';
import { Icon } from './Icon.tsx';
import { SoundSettings } from './SoundSettings.tsx';
import { TutorialButton } from './Tutorial.tsx';

interface MenuFrameProps {
  title: string;
  backTo: string;
  game?: GameId;
  className?: string;
  children: ReactNode;
}

export function MenuFrame({ title, backTo, game, className = '', children }: MenuFrameProps) {
  return (
    <main className={`menu ${className}`}>
      <header className="menu-header">
        <button
          type="button"
          className="icon-button"
          aria-label="Kembali"
          data-sound="back"
          onClick={() => navigate(backTo)}
        >
          <Icon name="back" />
        </button>
        <h1>{title}</h1>
        <SoundSettings />
        {game && <TutorialButton game={game} opensOnFirstVisit />}
      </header>
      <div className="menu-body">{children}</div>
    </main>
  );
}
