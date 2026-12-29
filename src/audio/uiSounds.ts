import { gameAudio, type SoundName } from './gameAudio.ts';

const CONTROL = 'button, label.choice, label.checkbox';
const SOUNDS: [string, SoundName][] = [
  ['.play-button', 'uiPlay'],
  ['.menu-option', 'uiChoose'],
  ['.hand-card, .ask-card', 'uiChoose'],
  ['[aria-haspopup=dialog]', 'uiPopup'],
  ['.choice, .checkbox', 'uiToggle'],
  ['[data-sound=back]', 'uiBack'],
];

export function playUiSounds(): void {
  document.addEventListener('click', ({ target }) => {
    const control = target instanceof Element ? target.closest(CONTROL) : null;
    if (!control) return;
    const match = SOUNDS.find(([selector]) => control.matches(selector));
    gameAudio.playOnGesture(match?.[1] ?? 'uiTap');
  });
}
