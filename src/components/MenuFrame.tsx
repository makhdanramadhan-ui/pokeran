import { useState, type ReactNode } from 'react';
import type { GameId } from '../../shared/games.ts';
import { messages } from '../i18n/language.ts';
import { navigate } from '../navigation.ts';
import { hasSeenTutorial } from '../storage.ts';
import { Icon } from './Icon.tsx';
import { LanguageSwitch } from './LanguageSwitch.tsx';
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
  const [isReady, setIsReady] = useState(() => !game || hasSeenTutorial(game));
  return (
    <main className={`menu ${className}`}>
      <header className="menu-header">
        <button
          type="button"
          className="icon-button"
          aria-label={messages().back}
          data-sound="back"
          onClick={() => navigate(backTo)}
        >
          <Icon name="back" />
        </button>
        <h1>{title}</h1>
        <LanguageSwitch />
        <SoundSettings />
        {game && (
          <TutorialButton game={game} opensOnFirstVisit onClose={() => setIsReady(true)} />
        )}
      </header>
      <div className="menu-body">{isReady && children}</div>
    </main>
  );
}
