import type { MouseEvent } from 'react';

const EXIT: KeyframeAnimationOptions = { duration: 150, easing: 'ease-in', fill: 'forwards' };

export function openDialog(dialog: HTMLDialogElement | null): void {
  if (!dialog) return;
  dialog.showModal();
  dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
}

export function closeDialog({ currentTarget }: MouseEvent<HTMLElement>): void {
  const dialog = currentTarget.closest('dialog');
  if (!dialog) return;
  const exits = [
    dialog.animate({ opacity: 0, transform: 'translateY(1rem) scale(0.94)' }, EXIT),
    dialog.animate({ opacity: 0 }, { ...EXIT, pseudoElement: '::backdrop' }),
  ];
  void Promise.all(exits.map(({ finished }) => finished)).then(() => {
    dialog.close();
    for (const exit of exits) exit.cancel();
  });
}
