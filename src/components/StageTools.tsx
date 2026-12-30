import { useState, useSyncExternalStore } from 'react';
import { EMOTES, type EmoteId } from '../../shared/emotes.ts';
import { messages } from '../i18n/language.ts';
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
    <div className="emote-tool">
      {isOpen && (
        <ul className="emote-picker">
          {(Object.keys(EMOTES) as EmoteId[]).map((emote) => (
            <li key={emote}>
              <button type="button" onClick={() => send(emote)}>
                <span aria-hidden="true">{EMOTES[emote]}</span>
                {messages().emotes[emote]}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="round-button"
        aria-label={messages().room.taunt}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Icon name={isOpen ? 'close' : 'smile'} />
      </button>
    </div>
  );
}

export function VoiceControls({ voice }: { voice: VoiceChat }) {
  const { state, hasMicProblem } = useSyncExternalStore(voice.subscribe, voice.getSnapshot);
  const t = messages().room;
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
          aria-label={t.turnMicOn}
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
      {hasMicProblem && <p className="voice-problem" role="alert">{t.micProblem}</p>}
      <button
        type="button"
        className="round-button round-button-danger"
        aria-label={t.leaveVoice}
        onClick={() => voice.leave()}
      >
        <Icon name="hangUp" />
      </button>
      <button
        type="button"
        className={`round-button ${state === 'live' ? 'round-button-live' : ''}`}
        aria-label={state === 'live' ? t.muteMic : t.turnMicOn}
        disabled={hasMicProblem}
        onClick={() => voice.toggleMute()}
      >
        <Icon name={state === 'live' ? 'mic' : 'micOff'} />
      </button>
    </div>
  );
}
