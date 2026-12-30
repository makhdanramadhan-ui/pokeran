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
  const [isBusy, setIsBusy] = useState(false);
  const isConnected = state !== 'off';
  const isLive = state === 'live';
  const isListening = isLive || state === 'muted';

  async function run(action: () => Promise<void>) {
    setIsBusy(true);
    await action();
    setIsBusy(false);
  }

  return (
    <div className="stage-tool stage-tool-right">
      {hasMicProblem && <p className="voice-problem" role="alert">{t.micProblem}</p>}
      {isConnected && (
        <button
          type="button"
          className="round-button round-button-danger"
          aria-label={t.leaveVoice}
          onClick={() => voice.leave()}
        >
          <Icon name="hangUp" />
        </button>
      )}
      <button
        type="button"
        className={`round-button ${isListening ? 'round-button-live' : ''}`}
        aria-label={isConnected ? (isListening ? t.deafen : t.undeafen) : t.listenOnly}
        disabled={isBusy}
        onClick={() => run(() => voice.toggleDeafen())}
      >
        <Icon name={isListening ? 'headphones' : 'headphonesOff'} />
      </button>
      <button
        type="button"
        className={`round-button ${isLive ? 'round-button-live' : ''}`}
        aria-label={isLive ? t.muteMic : t.turnMicOn}
        disabled={isBusy}
        onClick={() => run(() => voice.toggleMicrophone())}
      >
        <Icon name={isLive ? 'mic' : 'micOff'} />
      </button>
    </div>
  );
}
