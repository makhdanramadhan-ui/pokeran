import { useId, useRef, type ReactNode } from 'react';
import { closeDialog } from '../closeDialog.ts';
import { Icon } from './Icon.tsx';

interface DialogButtonProps {
  className: string;
  label: string;
  title: string;
  trigger: ReactNode;
  children: ReactNode;
}

export function DialogButton({ className, label, title, trigger, children }: DialogButtonProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {trigger}
      </button>
      <dialog ref={dialog} className="dialog" aria-labelledby={titleId}>
        <div className="dialog-header">
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Tutup"
            data-sound="back"
            onClick={closeDialog}
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </dialog>
    </>
  );
}
