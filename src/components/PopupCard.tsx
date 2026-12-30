import { useEffect, useId, useRef, type ReactNode } from 'react';
import { openDialog } from '../dialogs.ts';

interface PopupCardProps {
  art: ReactNode;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function PopupCard({ art, title, onClose, children }: PopupCardProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    openDialog(dialog.current);
  }, []);

  return (
    <dialog ref={dialog} className="dialog popup" aria-labelledby={titleId} onClose={onClose}>
      <div className="popup-art" aria-hidden="true">{art}</div>
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}
