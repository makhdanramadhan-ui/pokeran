import { useState } from 'react';
import { rankText } from '../../shared/cards.ts';
import type { HonestyPlayerView, HonestyView } from '../../shared/protocol.ts';
import { cardText } from '../format.ts';
import { championIds, playerName, playerNames } from '../players.ts';
import { clockwiseFromYou } from '../scene/layout.ts';
import { HonestyHand } from './HonestyHand.tsx';
import { RoomShell, type RoomProps } from './RoomShell.tsx';
import { SeatFrame } from './SeatFrame.tsx';

export function HonestyTable({ view, ...room }: RoomProps<HonestyView>) {
  const { revision, connection } = room;
  const [pickedId, setPickedId] = useState<string | null>(null);
  const you = view.players.find((player) => player.id === view.youId);
  if (!you) return null;

  const isYourTurn = view.turnId === you.id;
  const targets = clockwiseFromYou(view).filter(
    (player) => player !== you && player.isPlaying && player.cardCount > 0,
  );
  const target = (isYourTurn && targets.find(({ id }) => id === pickedId)) || null;
  const { lastQuestion } = view;

  return (
    <RoomShell
      {...room}
      view={view}
      leaveWarning="Kartu kamu balik ke tumpukan dan poin kamu bakal hilang."
      dock={
        <HonestyHand
          key={`${view.roundNumber}:${isYourTurn}`}
          you={you}
          view={view}
          revision={revision}
          targets={targets}
          target={target}
          onTarget={setPickedId}
          send={(message) => connection.send(message)}
        />
      }
    >
      {(layout, _is3D, speaking) => (
        <>
          <ul className="seats">
            {clockwiseFromYou(view).map((player, index) => (
              <SeatFrame
                key={player.id}
                player={player}
                view={view}
                revision={revision}
                isSpeaking={speaking.has(player.id)}
                isWinner={view.championIds.includes(player.id) || player === target}
                isDimmed={view.phase === 'playing' && !player.isPlaying}
                style={{ left: `${layout.seats[index]?.x}%`, top: `${layout.seats[index]?.y}%` }}
                detail={view.phase === 'lobby' ? `${player.points} poin` : `${player.cardCount} kartu`}
                badge={<SetsBadge player={player} view={view} />}
                onSelect={
                  isYourTurn && targets.includes(player)
                    ? () => setPickedId(player === target ? null : player.id)
                    : undefined
                }
              />
            ))}
          </ul>
          {lastQuestion && view.phase === 'playing' && (
            <p
              key={lastQuestion.sequence}
              className="pot question"
              style={{ left: `${layout.pot.x}%`, top: `${layout.pot.y}%` }}
            >
              {playerName(view, lastQuestion.playerId)} tanya{' '}
              {playerName(view, lastQuestion.targetId)}:{' '}
              <strong>{cardText(lastQuestion.card)}</strong>{' '}
              {lastQuestion.isCorrect ? 'ada!' : 'gaada'}
            </p>
          )}
          <div
            className="table-status"
            role="status"
            style={{ left: `${layout.status.x}%`, top: `${layout.status.y}%` }}
          >
            {view.phase === 'playing' && (
              <p className="table-event">
                {view.deckCount > 0 ? `Sisa tumpukan ${view.deckCount}` : 'Tumpukan habis'}
              </p>
            )}
            <p className={view.phase === 'playing' ? 'table-turn' : 'table-message'}>
              {statusText(view)}
            </p>
          </div>
        </>
      )}
    </RoomShell>
  );
}

function statusText(view: HonestyView): string {
  switch (view.phase) {
    case 'lobby':
      return view.players.length < 3 ? 'Minimal 3 orang buat mulai' : 'Semua siap? Mulai aja';
    case 'playing':
      return view.turnId === view.youId ? 'Giliran kamu' : `Giliran ${playerName(view, view.turnId)}`;
    case 'champion':
      return `${playerNames(view, championIds(view))} menang`;
  }
}

function SetsBadge({ player, view }: { player: HonestyPlayerView; view: HonestyView }) {
  if (player.sets.length > 0) {
    return (
      <p key={player.sets.length} className="badge badge-call">
        {player.sets.length} set: {player.sets.map(rankText).join(' ')}
      </p>
    );
  }
  if (!player.connected) return <p className="badge badge-muted">Putus</p>;
  if (player.away) return <p className="badge badge-muted">Istirahat</p>;
  if (view.phase === 'playing' && !player.isPlaying) {
    return <p className="badge badge-muted">Nunggu</p>;
  }
  return null;
}
