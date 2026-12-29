import { useState } from 'react';
import { closeDialog } from '../closeDialog.ts';
import { Icon } from './Icon.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { PopupCard } from './PopupCard.tsx';

interface LeaveButtonProps {
  warning: string;
  onLeave: () => void;
}

export function LeaveButton({ warning, onLeave }: LeaveButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label="Keluar"
        aria-haspopup="dialog"
        onClick={() => setIsAsking(true)}
      >
        <Icon name="leave" />
      </button>
      {isAsking && (
        <PopupCard
          art={<><PlayingCard card="7c" /><PlayingCard card="2d" /></>}
          title="Yakin mau cabut?"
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
              Keluar
            </button>
            <button
              type="button"
              className="button button-primary"
              autoFocus
              onClick={closeDialog}
            >
              Lanjut main
            </button>
          </div>
        </PopupCard>
      )}
    </>
  );
}
