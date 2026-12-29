import type { PlayerView, TableView } from '../../shared/protocol.ts';
import type { Move } from '../../shared/table.ts';
import { formatChips } from '../format.ts';
import { Countdown } from './Countdown.tsx';
import { PlayingCard } from './PlayingCard.tsx';

const MOVE_LABELS: Record<Move, string> = {
  blind: 'Blind',
  check: 'Check',
  call: 'Call',
  bet: 'Bet',
  raise: 'Raise',
  allin: 'All-in',
  fold: 'Fold',
  leave: 'Keluar',
};

interface SeatProps {
  player: PlayerView;
  view: TableView;
  revision: number;
}

export function Seat({ player, view, revision }: SeatProps) {
  const isYou = player.id === view.youId;
  const isTurn = player.id === view.turnId;
  const inHand = player.status === 'active' || player.status === 'allin';
  const isOut = view.roundRunning && player.chips === 0 && !inHand;
  const isWinner =
    player.id === view.championId || view.winners.some(({ playerId }) => playerId === player.id);
  const classes = [
    'seat',
    isTurn && 'seat-turn',
    isWinner && 'seat-winner',
    (player.status === 'folded' || isOut || !player.connected) && 'seat-dimmed',
  ];

  return (
    <div className={classes.filter(Boolean).join(' ')}>
      {inHand && !isYou && (
        <div className="card-row">
          <PlayingCard card={player.cards?.[0] ?? null} />
          <PlayingCard card={player.cards?.[1] ?? null} />
        </div>
      )}
      <div className="seat-tag">
        <p className="seat-name">
          <span>{isYou ? 'Kamu' : player.name}</span>
          {view.handNumber > 0 && player.seat === view.buttonSeat && (
            <abbr className="dealer" title="Dealer">D</abbr>
          )}
        </p>
        <p className="seat-chips">{formatChips(player.chips)}</p>
      </div>
      <SeatBadge player={player} view={view} revision={revision} isOut={isOut} />
    </div>
  );
}

function SeatBadge({ player, view, revision, isOut }: SeatProps & { isOut: boolean }) {
  if (player.id === view.turnId && view.timer) {
    return (
      <p className="badge badge-turn">
        Mikir <Countdown key={revision} remaining={view.timer.remaining} />
      </p>
    );
  }
  if (player.lastMove) {
    return (
      <p key={`${player.lastMove}:${player.bet}`} className={`badge badge-${player.lastMove}`}>
        {MOVE_LABELS[player.lastMove]}
        {player.bet > 0 && player.lastMove !== 'fold' && ` ${formatChips(player.bet)}`}
      </p>
    );
  }
  if (!player.connected) return <p className="badge badge-muted">Terputus</p>;
  if (isOut) return <p className="badge badge-muted">{player.inRound ? 'Gugur' : 'Nunggu'}</p>;
  if (player.away) return <p className="badge badge-muted">Istirahat</p>;
  return <p className="badge badge-empty" />;
}
