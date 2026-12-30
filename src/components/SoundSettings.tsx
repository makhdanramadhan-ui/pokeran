import { gameAudio, useAudioSettings } from '../audio/gameAudio.ts';
import { messages } from '../i18n/language.ts';
import { DialogButton } from './DialogButton.tsx';
import { Icon } from './Icon.tsx';
import { LanguageSwitch } from './LanguageSwitch.tsx';

export function SoundSettings() {
  const { music, effects } = useAudioSettings();
  const t = messages();
  return (
    <DialogButton
      className="icon-button"
      label={t.sound.title}
      title={t.sound.title}
      trigger={<Icon name={music || effects ? 'sound' : 'soundOff'} />}
    >
      <label className="checkbox">
        <input
          type="checkbox"
          checked={music}
          onChange={(event) => gameAudio.update({ music: event.target.checked })}
        />
        {t.sound.music}
      </label>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={effects}
          onChange={(event) => gameAudio.update({ effects: event.target.checked })}
        />
        {t.sound.effects}
      </label>
      <div className="language-row">
        <span>{t.language}</span>
        <LanguageSwitch />
      </div>
    </DialogButton>
  );
}
