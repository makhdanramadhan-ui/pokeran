import { useState } from 'react';
import type { Card } from '../../shared/cards.ts';
import { closeDialog } from '../dialogs.ts';
import { getLanguage, messages, setLanguage } from '../i18n/language.ts';
import { navigate } from '../navigation.ts';
import { hasSeenWelcome, loadLanguage, loadLastRoom, markWelcomeSeen } from '../storage.ts';
import { InstallButton } from './InstallButton.tsx';
import { LanguageSwitch } from './LanguageSwitch.tsx';
import { OrientationButton } from './OrientationButton.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { PopupCard } from './PopupCard.tsx';
import { SoundSettings } from './SoundSettings.tsx';

const FAN: Card[] = ['Ts', 'Jh', 'Qc', 'Kd', 'As'];

export function TitleScreen() {
  const t = messages().title;
  const [lastRoom] = useState(loadLastRoom);
  const [isNew, setIsNew] = useState(() => !hasSeenWelcome() || loadLanguage() === null);

  return (
    <main className="title-screen">
      <OrientationButton />
      <div className="title-tools">
        <LanguageSwitch />
        <SoundSettings />
      </div>
      <div className="fan" aria-hidden="true">
        {FAN.map((card) => <PlayingCard key={card} card={card} />)}
      </div>
      <h1>Pokeran Yuk!</h1>
      <p className="title-slogan">{t.slogan}</p>
      <p className="title-summary">{t.summary}</p>
      <button type="button" className="play-button" onClick={() => navigate('/main')}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 4.200v15.600a1.200 1.200 0 0 0 1.800 1l13-7.800a1.200 1.200 0 0 0 0-2l-13-7.800a1.200 1.200 0 0 0-1.800 1z" />
        </svg>
        PLAY!
      </button>
      <div className="title-actions">
        {lastRoom && (
          <button
            type="button"
            className="button button-call"
            onClick={() => navigate(`/meja/${lastRoom}`)}
          >
            {t.returnTo(lastRoom)}
          </button>
        )}
        <InstallButton />
      </div>
      {isNew && <WelcomePopup onClose={() => setIsNew(false)} />}
    </main>
  );
}

function WelcomePopup({ onClose }: { onClose: () => void }) {
  const t = messages().title;

  function finish() {
    setLanguage(getLanguage());
    markWelcomeSeen();
    onClose();
  }

  return (
    <PopupCard
      art={<img src="/icon.svg" alt="" width="72" height="72" />}
      title={t.welcome}
      onClose={finish}
    >
      <LanguageSwitch />
      <p>{t.welcomeBody}</p>
      <p>{t.welcomeTutorial}</p>
      <div className="popup-actions">
        <button
          type="button"
          className="button button-primary"
          data-autofocus
          onClick={closeDialog}
        >
          {t.enter}
        </button>
      </div>
    </PopupCard>
  );
}
