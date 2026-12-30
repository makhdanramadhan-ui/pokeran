import { useState } from 'react';
import { closeDialog } from '../dialogs.ts';
import { messages } from '../i18n/language.ts';
import { Icon } from './Icon.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { PopupCard } from './PopupCard.tsx';

interface LeaveButtonProps {
  warning: string;
  onLeave: () => void;
}

export function LeaveButton({ warning, onLeave }: LeaveButtonProps) {
  const t = messages();
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label={t.leave}
        aria-haspopup="dialog"
        onClick={() => setIsAsking(true)}
      >
        <Icon name="leave" />
      </button>
      {isAsking && (
        <PopupCard
          art={<><PlayingCard card="7c" /><PlayingCard card="2d" /></>}
          title={t.room.leaveTitle}
          onClose={() => setIsAsking(false)}
        >
          <p>{warning}</p>
          <div className="popup-actions">
            <button
              type="button"
              className="button button-fold"
              data-sound="back"
              onClick={onLeave}
            >
              {t.leave}
            </button>
            <button
              type="button"
              className="button button-primary"
              data-autofocus
              onClick={closeDialog}
            >
              {t.room.keepPlaying}
            </button>
          </div>
        </PopupCard>
      )}
    </>
  );
}
