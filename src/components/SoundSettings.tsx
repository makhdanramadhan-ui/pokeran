import { gameAudio, useAudioSettings } from '../audio/gameAudio.ts';
import { DialogButton } from './DialogButton.tsx';
import { Icon } from './Icon.tsx';

export function SoundSettings() {
  const { music, effects } = useAudioSettings();
  return (
    <DialogButton
      className="icon-button"
      label="Suara"
      title="Suara"
      trigger={<Icon name={music || effects ? 'sound' : 'soundOff'} />}
    >
      <label className="checkbox">
        <input
          type="checkbox"
          checked={music}
          onChange={(event) => gameAudio.update({ music: event.target.checked })}
        />
        Musik santai
      </label>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={effects}
          onChange={(event) => gameAudio.update({ effects: event.target.checked })}
        />
        Efek suara dan teriakan
      </label>
    </DialogButton>
  );
}
