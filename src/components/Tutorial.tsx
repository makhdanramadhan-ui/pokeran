import { useEffect, useRef, useState } from 'react';
import type { GameId } from '../../shared/games.ts';
import { closeDialog, openDialog } from '../dialogs.ts';
import { messages, useLanguage } from '../i18n/language.ts';
import { screenSettled } from '../navigation.ts';
import { hasSeenTutorial, markTutorialSeen } from '../storage.ts';
import { TUTORIALS } from '../tutorial/index.ts';
import type { TutorialStep } from '../tutorial/parts.tsx';
import { Icon } from './Icon.tsx';
import { LanguageSwitch } from './LanguageSwitch.tsx';

interface TutorialProps {
  game: GameId;
  onClose: () => void;
}

export function Tutorial({ game, onClose }: TutorialProps) {
  const steps = TUTORIALS[useLanguage()][game];
  const t = messages();
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const step = steps[index] as TutorialStep;
  const isLast = index === steps.length - 1;

  useEffect(() => {
    void screenSettled().then(() => openDialog(dialog.current));
  }, []);

  function finish() {
    markTutorialSeen(game);
    onClose();
  }

  return (
    <dialog ref={dialog} className="dialog tutorial" aria-labelledby="tutorial-title" onClose={finish}>
      <div className="tutorial-progress">
        <progress max={steps.length} value={index + 1} aria-label={t.tutorial.progress} />
        <LanguageSwitch />
        <button type="button" className="text-button" data-sound="back" onClick={closeDialog}>
          {t.tutorial.skip}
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
          {t.back}
        </button>
        <button
          type="button"
          className="button button-primary"
          data-autofocus
          onClick={(event) => (isLast ? closeDialog(event) : setIndex(index + 1))}
        >
          {isLast ? t.tutorial.finish : t.tutorial.next}
        </button>
      </div>
    </dialog>
  );
}

interface TutorialButtonProps {
  game: GameId;
  opensOnFirstVisit?: boolean;
  onClose?: () => void;
}

export function TutorialButton({ game, opensOnFirstVisit = false, onClose }: TutorialButtonProps) {
  const [isOpen, setIsOpen] = useState(() => opensOnFirstVisit && !hasSeenTutorial(game));

  function close() {
    setIsOpen(false);
    onClose?.();
  }

  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label={messages().tutorial.button}
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        <Icon name="help" />
      </button>
      {isOpen && <Tutorial game={game} onClose={close} />}
    </>
  );
}
