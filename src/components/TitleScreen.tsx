import { useEffect, useRef, useState } from 'react';
import type { Card } from '../../shared/cards.ts';
import { navigate } from '../navigation.ts';
import { hasSeenWelcome, loadLastRoom, markWelcomeSeen } from '../storage.ts';
import { InstallButton } from './InstallButton.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { SoundSettings } from './SoundSettings.tsx';

const FAN: Card[] = ['Ts', 'Jh', 'Qc', 'Kd', 'As'];

export function TitleScreen() {
  const [lastRoom] = useState(loadLastRoom);
  const [isNew, setIsNew] = useState(() => !hasSeenWelcome());

  return (
    <main className="title-screen">
      <div className="title-tools"><SoundSettings /></div>
      <div className="fan" aria-hidden="true">
        {FAN.map((card) => <PlayingCard key={card} card={card} />)}
      </div>
      <h1>Pokeran Yuk!</h1>
      <p className="title-slogan">Modal nekat, bukan modal duit.</p>
      <p className="title-summary">
        Texas Hold'em, poker, dan kartu kejujuran di meja 3D. Ajak teman atau tantang AI, gratis
        tanpa login.
      </p>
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
            Balik ke meja {lastRoom}
          </button>
        )}
        <InstallButton />
      </div>
      {isNew && <WelcomeDialog onClose={() => setIsNew(false)} />}
    </main>
  );
}

function WelcomeDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function close() {
    markWelcomeSeen();
    onClose();
  }

  return (
    <dialog
      ref={dialog}
      className="dialog welcome"
      aria-labelledby="welcome-title"
      onClose={close}
    >
      <img src="/icon.svg" alt="" width="72" height="72" />
      <h2 id="welcome-title">Selamat datang di Pokeran Yuk!</h2>
      <p>
        Kursi udah siap, kartu udah dikocok. Pilih modenya, lalu lawan teman kamu online atau
        latihan dulu lawan AI.
      </p>
      <p>Belum pernah main? Tenang, tiap mode ada tutorial singkatnya.</p>
      <button
        type="button"
        className="button button-primary"
        onClick={() => dialog.current?.close()}
      >
        Oke, masuk!
      </button>
    </dialog>
  );
}
