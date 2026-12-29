import { useEffect, useRef, useState } from 'react';
import type { GameId } from '../../shared/games.ts';
import { hasSeenTutorial, markTutorialSeen } from '../storage.ts';
import { Icon } from './Icon.tsx';
import { TUTORIAL_STEPS, type TutorialStep } from './tutorialSteps.tsx';

interface TutorialProps {
  game: GameId;
  onClose: () => void;
}

export function Tutorial({ game, onClose }: TutorialProps) {
  const steps = TUTORIAL_STEPS[game];
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const step = steps[index] as TutorialStep;
  const isLast = index === steps.length - 1;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function finish() {
    markTutorialSeen(game);
    onClose();
  }

  return (
    <dialog ref={dialog} className="dialog tutorial" aria-labelledby="tutorial-title" onClose={finish}>
      <div className="tutorial-progress">
        <progress max={steps.length} value={index + 1} aria-label="Kemajuan tutorial" />
        <button type="button" className="text-button" onClick={() => dialog.current?.close()}>
          Lewati
        </button>
      </div>
      <h2 id="tutorial-title">{step.title}</h2>
      <div key={index} className="tutorial-content">{step.content}</div>
      <div className="tutorial-actions">
        <button
          type="button"
          className="button"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          Kembali
        </button>
        <button
          type="button"
          className="button button-primary"
          onClick={() => (isLast ? dialog.current?.close() : setIndex(index + 1))}
        >
          {isLast ? 'Gas main!' : 'Lanjut'}
        </button>
      </div>
    </dialog>
  );
}

interface TutorialButtonProps {
  game: GameId;
  opensOnFirstVisit?: boolean;
}

export function TutorialButton({ game, opensOnFirstVisit = false }: TutorialButtonProps) {
  const [isOpen, setIsOpen] = useState(() => opensOnFirstVisit && !hasSeenTutorial(game));
  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label="Cara main"
        title="Cara main"
        onClick={() => setIsOpen(true)}
      >
        <Icon name="help" />
      </button>
      {isOpen && <Tutorial game={game} onClose={() => setIsOpen(false)} />}
    </>
  );
}
