import { GAMES } from '../../shared/games.ts';
import type { BantingPlayerView, BantingView } from '../../shared/protocol.ts';
import { moveText, playText } from '../format.ts';
import { messages } from '../i18n/language.ts';
import { playerName, playerObject, turnText } from '../players.ts';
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
      dock={
        <BantingHand
          key={view.roundNumber}
          you={you}
          view={view}
          access={room.access}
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
              <strong>{playText(pile.play)}</strong>{' '}
              {messages().banting.playedBy(playerObject(view, pile.playerId))}
            </p>
          )}
          <div
            className={is3D ? 'visually-hidden' : 'board card-row'}
            role="group"
            aria-label={messages().banting.tableCards}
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
  const { banting: t, room } = messages();
  const missing = GAMES.banting.minPlayers - view.players.length;
  switch (view.phase) {
    case 'lobby':
      return missing > 0 ? room.invitePlayers(missing) : room.ready;
    case 'playing':
      if (view.pile) return turnText(view);
      return view.turnId === view.youId ? t.youLead : t.leads(playerName(view, view.turnId));
    case 'champion':
      return room.won(playerName(view, view.championId));
  }
}

interface SeatInfoProps {
  player: BantingPlayerView;
  view: BantingView;
}

function CardCount({ player, view }: SeatInfoProps) {
  const { banting, cards, points } = messages();
  const isIn = player.status === 'playing' || player.status === 'passed';
  if (view.phase === 'lobby' || !isIn) return points(player.points);
  const isAlmostDone = player.cardCount > 0 && player.cardCount <= FEW_CARDS;
  return (
    <span className={isAlmostDone ? 'few-cards' : undefined}>
      {isAlmostDone ? banting.fewLeft(player.cardCount) : cards(player.cardCount)}
    </span>
  );
}

function MoveBadge({ player, view }: SeatInfoProps) {
  const t = messages().room;
  if (!player.connected || player.away) {
    return <p className="badge badge-muted">{view.phase === 'playing' ? t.standIn : t.disconnected}</p>;
  }
  if (player.lastMove) {
    const tone = { playing: 'badge-call', passed: 'badge-muted', out: 'badge-fold', idle: '' };
    return (
      <p key={moveText(player.lastMove)} className={`badge ${tone[player.status]}`}>
        {moveText(player.lastMove)}
      </p>
    );
  }
  if (view.phase === 'playing' && player.status === 'idle') {
    return <p className="badge badge-muted">{t.waiting}</p>;
  }
  return null;
}
