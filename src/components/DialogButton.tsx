import { useId, useRef, type ReactNode } from 'react';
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
        title={label}
        onClick={() => dialog.current?.showModal()}
      >
        {trigger}
      </button>
      <dialog ref={dialog} className="dialog" aria-labelledby={titleId}>
        <div className="dialog-header">
          <h2 id={titleId}>{title}</h2>
          <form method="dialog">
            <button className="icon-button" aria-label="Tutup">
              <Icon name="close" />
            </button>
          </form>
        </div>
        {children}
      </dialog>
    </>
  );
}
