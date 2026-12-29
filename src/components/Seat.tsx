import type { CSSProperties } from 'react';
import type { PlayerView, TableView } from '../../shared/protocol.ts';
import { ABSENCE_PENALTY, type Move } from '../../shared/table.ts';
import { formatChips } from '../format.ts';
import { Countdown } from './Countdown.tsx';
import { Icon } from './Icon.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { TurnTimer } from './TurnTimer.tsx';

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
  isSpeaking: boolean;
  style: CSSProperties;
}

export function Seat({ player, view, revision, isSpeaking, style }: SeatProps) {
  const isYou = player.id === view.youId;
  const isTurn = player.id === view.turnId;
  const inHand = player.status === 'active' || player.status === 'allin';
  const isOut = view.roundRunning && player.chips === 0 && !inHand;
  const isWinner =
    player.id === view.championId || view.winners.some(({ playerId }) => playerId === player.id);
  const revealed = !isYou && inHand && player.cards ? player.cards : [];
  const classes = [
    'seat',
    isTurn && 'seat-turn',
    isWinner && 'seat-winner',
    isSpeaking && 'seat-speaking',
    (player.status === 'folded' || isOut || !player.connected) && 'seat-dimmed',
  ];

  return (
    <li className={classes.filter(Boolean).join(' ')} style={style}>
      {revealed.length > 0 && (
        <div className="card-row">
          {revealed.map((card) => <PlayingCard key={card} card={card} />)}
        </div>
      )}
      <div className="seat-tag">
        <p className="seat-name">
          <span>{isYou ? 'Kamu' : player.name}</span>
          {view.handNumber > 0 && player.seat === view.buttonSeat && (
            <abbr className="dealer-button" title="Dealer">D</abbr>
          )}
          {player.voice !== 'off' && <Icon name={player.voice === 'live' ? 'mic' : 'micOff'} />}
        </p>
        <p className="seat-chips">{formatChips(player.chips)}</p>
        {isTurn && view.timer && <TurnTimer key={revision} timer={view.timer} />}
      </div>
      <SeatBadge player={player} view={view} revision={revision} isOut={isOut} />
    </li>
  );
}

interface SeatBadgeProps {
  player: PlayerView;
  view: TableView;
  revision: number;
  isOut: boolean;
}

function SeatBadge({ player, view, revision, isOut }: SeatBadgeProps) {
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
  if (isOut) return <p className="badge badge-muted">{player.inRound ? 'Gugur' : 'Nunggu'}</p>;
  if (player.connected && !player.away) return null;
  const isCharged = view.roundRunning && player.inRound;
  return (
    <p className={`badge ${isCharged ? 'badge-fold' : 'badge-muted'}`}>
      {player.connected ? 'Istirahat' : 'Putus'}
      {isCharged && ` −${ABSENCE_PENALTY}`}
    </p>
  );
}
