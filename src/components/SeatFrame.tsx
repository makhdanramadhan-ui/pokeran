import type { CSSProperties, ReactNode } from 'react';
import type { RoomView, SeatView } from '../../shared/protocol.ts';
import type { VoiceState } from '../../shared/seating.ts';
import { messages } from '../i18n/language.ts';
import { Countdown } from './Countdown.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { TurnTimer } from './TurnTimer.tsx';

const VOICE_ICONS: Record<Exclude<VoiceState, 'off'>, IconName> = {
  live: 'mic',
  muted: 'micOff',
  deafened: 'headphonesOff',
};

interface SeatFrameProps {
  player: SeatView;
  view: RoomView;
  revision: number;
  isSpeaking: boolean;
  isWinner: boolean;
  isDimmed: boolean;
  style: CSSProperties;
  detail: ReactNode;
  badge: ReactNode;
  marker?: ReactNode;
  onSelect?: () => void;
  children?: ReactNode;
}

export function SeatFrame({
  player,
  view,
  revision,
  isSpeaking,
  isWinner,
  isDimmed,
  style,
  detail,
  badge,
  marker,
  onSelect,
  children,
}: SeatFrameProps) {
  const isTurn = player.id === view.turnId;
  const classes = [
    'seat',
    isTurn && 'seat-turn',
    isWinner && 'seat-winner',
    isSpeaking && 'seat-speaking',
    onSelect && 'seat-selectable',
    (isDimmed || !player.connected) && 'seat-dimmed',
  ];

  return (
    <li className={classes.filter(Boolean).join(' ')} style={style}>
      {children}
      <div className="seat-tag">
        <p className="seat-name">
          <span>{player.id === view.youId ? messages().you : player.name}</span>
        </p>
        <p className="seat-chips">
          {detail}
          {player.voice !== 'off' && <Icon name={VOICE_ICONS[player.voice]} />}
        </p>
        {isTurn && view.timer && <TurnTimer key={revision} timer={view.timer} />}
      </div>
      {player.bot && <span className="ai-tag">AI</span>}
      {marker}
      {isTurn && view.timer ? (
        <p className="badge badge-turn">
          {messages().room.thinking} <Countdown key={revision} remaining={view.timer.remaining} />
        </p>
      ) : (
        badge
      )}
      {onSelect && (
        <button
          type="button"
          className="seat-select"
          aria-label={messages().honesty.askLabel(player.name)}
          onClick={onSelect}
        />
      )}
    </li>
  );
}
