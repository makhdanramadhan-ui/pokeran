import { useState, useSyncExternalStore } from 'react';
import { EMOTES, type EmoteId } from '../../shared/emotes.ts';
import type { RoomConnection } from '../roomConnection.ts';
import type { VoiceChat } from '../voiceChat.ts';
import { Icon } from './Icon.tsx';

export function EmotePicker({ connection }: { connection: RoomConnection }) {
  const [isOpen, setIsOpen] = useState(false);

  function send(emote: EmoteId) {
    connection.send({ type: 'emote', emote });
    setIsOpen(false);
  }

  return (
    <div className="stage-tool stage-tool-left">
      {isOpen && (
        <ul className="emote-picker">
          {(Object.keys(EMOTES) as EmoteId[]).map((emote) => (
            <li key={emote}>
              <button type="button" onClick={() => send(emote)}>
                <span aria-hidden="true">{EMOTES[emote].face}</span>
                {EMOTES[emote].text}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="round-button"
        aria-label="Ejek lawan"
        aria-expanded={isOpen}
        title="Ejek lawan"
        onClick={() => setIsOpen(!isOpen)}
      >
        <Icon name={isOpen ? 'close' : 'smile'} />
      </button>
    </div>
  );
}

export function VoiceControls({ voice }: { voice: VoiceChat }) {
  const { state, problem } = useSyncExternalStore(voice.subscribe, voice.getSnapshot);
  const [isJoining, setIsJoining] = useState(false);

  async function join() {
    setIsJoining(true);
    await voice.join();
    setIsJoining(false);
  }

  if (state === 'off') {
    return (
      <div className="stage-tool stage-tool-right">
        <button
          type="button"
          className="round-button"
          aria-label="Nyalakan mic"
          title="Nyalakan mic"
          disabled={isJoining}
          onClick={join}
        >
          <Icon name="micOff" />
        </button>
      </div>
    );
  }
  return (
    <div className="stage-tool stage-tool-right">
      {problem && <p className="voice-problem" role="alert">{problem}</p>}
      <button
        type="button"
        className="round-button round-button-danger"
        aria-label="Keluar dari obrolan suara"
        title="Keluar dari obrolan suara"
        onClick={() => voice.leave()}
      >
        <Icon name="hangUp" />
      </button>
      <button
        type="button"
        className={`round-button ${state === 'live' ? 'round-button-live' : ''}`}
        aria-label={state === 'live' ? 'Bisukan mic' : 'Nyalakan mic'}
        title={state === 'live' ? 'Bisukan mic' : 'Nyalakan mic'}
        disabled={problem !== null}
        onClick={() => voice.toggleMute()}
      >
        <Icon name={state === 'live' ? 'mic' : 'micOff'} />
      </button>
    </div>
  );
}
