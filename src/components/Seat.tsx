import type { PlayerView, TableView } from '../../shared/protocol.ts';
import { formatChips } from '../format.ts';
import { PlayingCard } from './PlayingCard.tsx';

type Timer = NonNullable<TableView['timer']>;

export function TurnTimer({ timer }: { timer: Timer }) {
  return (
    <span
      className="turn-timer"
      style={{
        animationDuration: `${timer.total}ms`,
        animationDelay: `${timer.remaining - timer.total}ms`,
      }}
    />
  );
}

interface SeatProps {
  player: PlayerView;
  isButton: boolean;
  isTurn: boolean;
  isWinner: boolean;
  timer: TableView['timer'];
  revision: number;
}

function noteFor(player: PlayerView): string | null {
  if (!player.connected) return 'Terputus';
  if (player.away) return 'Istirahat';
  if (player.lastAction) return player.lastAction;
  return player.chips === 0 && player.status === 'idle' ? 'Chip habis' : null;
}

export function Seat({ player, isButton, isTurn, isWinner, timer, revision }: SeatProps) {
  const inHand = player.status === 'active' || player.status === 'allin';
  const classes = [
    'seat',
    isTurn && 'seat-turn',
    isWinner && 'seat-winner',
    (player.status === 'folded' || !player.connected) && 'seat-dimmed',
  ];
  return (
    <div className={classes.filter(Boolean).join(' ')}>
      {inHand && (
        <div className="card-row">
          <PlayingCard card={player.cards?.[0] ?? null} />
          <PlayingCard card={player.cards?.[1] ?? null} />
        </div>
      )}
      <div className="seat-tag">
        <p className="seat-name">
          <span>{player.name}</span>
          {isButton && <abbr className="dealer" title="Dealer">D</abbr>}
        </p>
        <p className="seat-chips">{formatChips(player.chips)}</p>
        {isTurn && timer && <TurnTimer key={revision} timer={timer} />}
      </div>
      <p className="seat-note">
        {noteFor(player)}
        {player.bet > 0 && <strong> {formatChips(player.bet)}</strong>}
      </p>
    </div>
  );
}
