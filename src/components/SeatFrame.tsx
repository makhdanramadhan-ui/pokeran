import type { CSSProperties, ReactNode } from 'react';
import type { RoomView, SeatView } from '../../shared/protocol.ts';
import { Countdown } from './Countdown.tsx';
import { Icon } from './Icon.tsx';
import { TurnTimer } from './TurnTimer.tsx';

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
          <span>{player.id === view.youId ? 'Kamu' : player.name}</span>
          {marker}
          {player.voice !== 'off' && <Icon name={player.voice === 'live' ? 'mic' : 'micOff'} />}
        </p>
        <p className="seat-chips">{detail}</p>
        {isTurn && view.timer && <TurnTimer key={revision} timer={view.timer} />}
      </div>
      {isTurn && view.timer ? (
        <p className="badge badge-turn">
          Mikir <Countdown key={revision} remaining={view.timer.remaining} />
        </p>
      ) : (
        badge
      )}
      {onSelect && (
        <button
          type="button"
          className="seat-select"
          aria-label={`Tanya ${player.name}`}
          onClick={onSelect}
        />
      )}
    </li>
  );
}
