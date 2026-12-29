import type { ReactNode, SubmitEvent } from 'react';
import { gameAudio } from '../audio/gameAudio.ts';

interface FormProps {
  className?: string;
  onSubmit: () => void;
  children: ReactNode;
}

export function Form({ className, onSubmit, children }: FormProps) {
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    form.dataset.attempted = 'true';
    if (form.checkValidity()) {
      onSubmit();
      return;
    }
    gameAudio.playOnGesture('uiError');
    form.querySelector<HTMLInputElement>('input:invalid')?.focus();
  }

  return (
    <form className={className} noValidate onSubmit={submit}>
      {children}
    </form>
  );
}
