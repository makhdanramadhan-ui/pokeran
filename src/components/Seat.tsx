import type { CSSProperties } from 'react';
import type { HoldemPlayerView, HoldemView } from '../../shared/protocol.ts';
import { ABSENCE_PENALTY, type Move } from '../../shared/table.ts';
import { formatChips } from '../format.ts';
import { messages } from '../i18n/language.ts';
import { PlayingCard } from './PlayingCard.tsx';
import { SeatFrame } from './SeatFrame.tsx';

const MOVE_LABELS: Record<Exclude<Move, 'leave'>, string> = {
  blind: 'Blind',
  check: 'Check',
  call: 'Call',
  bet: 'Bet',
  raise: 'Raise',
  allin: 'All-in',
  fold: 'Fold',
};

interface SeatProps {
  player: HoldemPlayerView;
  view: HoldemView;
  revision: number;
  isSpeaking: boolean;
  style: CSSProperties;
}

export function Seat({ player, view, revision, isSpeaking, style }: SeatProps) {
  const inHand = player.status === 'active' || player.status === 'allin';
  const isOut = view.roundRunning && player.chips === 0 && !inHand;
  const revealed = player.id !== view.youId && inHand && player.cards ? player.cards : [];
  const isWinner =
    player.id === view.championId || view.winners.some(({ playerId }) => playerId === player.id);

  return (
    <SeatFrame
      player={player}
      view={view}
      revision={revision}
      isSpeaking={isSpeaking}
      isWinner={isWinner}
      isDimmed={player.status === 'folded' || isOut}
      style={style}
      detail={formatChips(player.chips)}
      badge={<SeatBadge player={player} view={view} isOut={isOut} />}
      marker={
        view.handNumber > 0 &&
        player.seat === view.buttonSeat && (
          <span className="dealer-button" role="img" aria-label={messages().holdem.dealer}>D</span>
        )
      }
    >
      {revealed.length > 0 && (
        <div className="card-row">
          {revealed.map((card) => <PlayingCard key={card} card={card} />)}
        </div>
      )}
    </SeatFrame>
  );
}

interface SeatBadgeProps {
  player: HoldemPlayerView;
  view: HoldemView;
  isOut: boolean;
}

function SeatBadge({ player, view, isOut }: SeatBadgeProps) {
  const { holdem, room } = messages();
  if (player.lastMove) {
    return (
      <p key={`${player.lastMove}:${player.bet}`} className={`badge badge-${player.lastMove}`}>
        {player.lastMove === 'leave' ? holdem.left : MOVE_LABELS[player.lastMove]}
        {player.bet > 0 && player.lastMove !== 'fold' && ` ${formatChips(player.bet)}`}
      </p>
    );
  }
  if (isOut) return <p className="badge badge-muted">{player.inRound ? holdem.eliminated : room.waiting}</p>;
  if (player.connected && !player.away) return null;
  const isCharged = view.roundRunning && player.inRound;
  return (
    <p className={`badge ${isCharged ? 'badge-fold' : 'badge-muted'}`}>
      {player.connected ? room.resting : room.disconnected}
      {isCharged && ` −${ABSENCE_PENALTY}`}
    </p>
  );
}
