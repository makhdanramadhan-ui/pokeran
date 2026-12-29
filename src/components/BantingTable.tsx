import type { BantingPlayerView, BantingView } from '../../shared/protocol.ts';
import { playerName } from '../players.ts';
import { clockwiseFromYou } from '../scene/layout.ts';
import { BantingHand } from './BantingHand.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { RoomShell, type RoomProps } from './RoomShell.tsx';
import { SeatFrame } from './SeatFrame.tsx';

const FEW_CARDS = 3;

export function BantingTable({ view, ...room }: RoomProps<BantingView>) {
  const { revision, connection } = room;
  const you = view.players.find((player) => player.id === view.youId);
  if (!you) return null;
  const { pile } = view;

  return (
    <RoomShell
      {...room}
      view={view}
      leaveWarning="Keluar dari meja? Poin kamu bakal hilang."
      dock={
        <BantingHand
          key={view.roundNumber}
          you={you}
          view={view}
          revision={revision}
          send={(message) => connection.send(message)}
        />
      }
    >
      {(layout, is3D, speaking) => (
        <>
          <ul className="seats">
            {clockwiseFromYou(view).map((player, index) => (
              <SeatFrame
                key={player.id}
                player={player}
                view={view}
                revision={revision}
                isSpeaking={speaking.has(player.id)}
                isWinner={player.id === view.championId}
                isDimmed={player.status === 'out' || player.status === 'passed'}
                style={{ left: `${layout.seats[index]?.x}%`, top: `${layout.seats[index]?.y}%` }}
                detail={<CardCount player={player} view={view} />}
                badge={<MoveBadge player={player} view={view} />}
              />
            ))}
          </ul>
          {pile && (
            <p className="pot" style={{ left: `${layout.pot.x}%`, top: `${layout.pot.y}%` }}>
              <strong>{pile.play.label}</strong> dari {playerName(view, pile.playerId)}
            </p>
          )}
          <div
            className={is3D ? 'visually-hidden' : 'board card-row'}
            role="group"
            aria-label="Kartu di meja"
          >
            {pile?.play.cards.map((card) => <PlayingCard key={card} card={card} />)}
          </div>
          <div
            className="table-status"
            role="status"
            style={{ left: `${layout.status.x}%`, top: `${layout.status.y}%` }}
          >
            <p className={view.phase === 'playing' ? 'table-turn' : 'table-message'}>
              {statusText(view)}
            </p>
          </div>
        </>
      )}
    </RoomShell>
  );
}

function statusText(view: BantingView): string {
  switch (view.phase) {
    case 'lobby':
      return view.players.length < 2 ? 'Ajak minimal 1 teman' : 'Semua siap? Mulai aja';
    case 'playing': {
      const name = playerName(view, view.turnId);
      if (!view.pile) return `${name} jalan duluan`;
      return view.turnId === view.youId ? 'Giliran kamu' : `Giliran ${name}`;
    }
    case 'champion':
      return `${playerName(view, view.championId)} menang`;
  }
}

interface SeatInfoProps {
  player: BantingPlayerView;
  view: BantingView;
}

function CardCount({ player, view }: SeatInfoProps) {
  const isIn = player.status === 'playing' || player.status === 'passed';
  if (view.phase === 'lobby' || !isIn) return <>{player.points} poin</>;
  const isAlmostDone = player.cardCount > 0 && player.cardCount <= FEW_CARDS;
  return (
    <span className={isAlmostDone ? 'few-cards' : undefined}>
      {isAlmostDone && 'Sisa '}
      {player.cardCount}
      {!isAlmostDone && ' kartu'}
    </span>
  );
}

function MoveBadge({ player, view }: SeatInfoProps) {
  if (player.lastMove) {
    const tone = { playing: 'badge-call', passed: 'badge-muted', out: 'badge-fold', idle: '' };
    return (
      <p key={player.lastMove} className={`badge ${tone[player.status]}`}>
        {player.lastMove}
      </p>
    );
  }
  if (!player.connected) return <p className="badge badge-muted">Putus</p>;
  if (player.away) return <p className="badge badge-muted">Istirahat</p>;
  if (view.phase === 'playing' && player.status === 'idle') {
    return <p className="badge badge-muted">Nunggu</p>;
  }
  return null;
}
