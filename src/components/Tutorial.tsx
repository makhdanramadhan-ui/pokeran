import { useEffect, useRef, useState } from 'react';
import type { GameId } from '../../shared/games.ts';
import { closeDialog } from '../closeDialog.ts';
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
        <button type="button" className="text-button" data-sound="back" onClick={closeDialog}>
          Lewati
        </button>
      </div>
      <h2 id="tutorial-title">{step.title}</h2>
      <div key={index} className="tutorial-content">{step.content}</div>
      <div className="tutorial-actions">
        <button
          type="button"
          className="button"
          data-sound="back"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          Kembali
        </button>
        <button
          type="button"
          className="button button-primary"
          onClick={(event) => (isLast ? closeDialog(event) : setIndex(index + 1))}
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
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        <Icon name="help" />
      </button>
      {isOpen && <Tutorial game={game} onClose={() => setIsOpen(false)} />}
    </>
  );
}
