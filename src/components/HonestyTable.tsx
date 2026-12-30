import { useState, type CSSProperties } from 'react';
import { rankText } from '../../shared/cards.ts';
import type { HonestyPlayerView, HonestyView } from '../../shared/protocol.ts';
import { cardText } from '../format.ts';
import { messages } from '../i18n/language.ts';
import { championIds, playerName, playerNames, playerObject, turnText } from '../players.ts';
import { clockwiseFromYou } from '../scene/layout.ts';
import { HonestyHand } from './HonestyHand.tsx';
import { RoomShell, type RoomProps } from './RoomShell.tsx';
import { SeatFrame } from './SeatFrame.tsx';

export function HonestyTable({ view, ...room }: RoomProps<HonestyView>) {
  const { revision, connection } = room;
  const [pickedId, setPickedId] = useState<string | null>(null);
  const you = view.players.find((player) => player.id === view.youId);
  if (!you) return null;

  const { cards, honesty: t, points } = messages();
  const isYourTurn = view.turnId === you.id && !view.pendingQuestion;
  const targets = clockwiseFromYou(view).filter(
    (player) => player !== you && player.isPlaying && player.cardCount > 0,
  );
  const target = (isYourTurn && targets.find(({ id }) => id === pickedId)) || null;

  return (
    <RoomShell
      {...room}
      view={view}
      dock={
        <HonestyHand
          key={`${view.roundNumber}:${isYourTurn}`}
          you={you}
          view={view}
          access={room.access}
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
                detail={view.phase === 'lobby' ? points(player.points) : cards(player.cardCount)}
                badge={<SetsBadge player={player} view={view} />}
                onSelect={
                  isYourTurn && targets.includes(player)
                    ? () => setPickedId(player === target ? null : player.id)
                    : undefined
                }
              />
            ))}
          </ul>
          <QuestionBox view={view} style={{ left: `${layout.question.x}%`, top: `${layout.question.y}%` }} />
          <div
            className="table-status"
            role="status"
            style={{ left: `${layout.status.x}%`, top: `${layout.status.y}%` }}
          >
            {view.phase === 'playing' && (
              <p className="table-event">
                {view.deckCount > 0 ? t.deck(view.deckCount) : t.deckEmpty}
              </p>
            )}
            {!view.pendingQuestion && (
              <p className={view.phase === 'playing' ? 'table-turn' : 'table-message'}>
                {statusText(view)}
              </p>
            )}
          </div>
        </>
      )}
    </RoomShell>
  );
}

function QuestionBox({ view, style }: { view: HonestyView; style: CSSProperties }) {
  const { pendingQuestion, lastQuestion } = view;
  const question = pendingQuestion ?? lastQuestion;
  if (!question || view.phase !== 'playing') return null;
  const t = messages().honesty;
  const [before, after] = t.question;
  const isYes = !pendingQuestion && lastQuestion?.isCorrect;
  const tone = pendingQuestion ? 'pending' : isYes ? 'yes' : 'no';

  return (
    <div className="question" role="status" style={style}>
      <p>{t.asks(playerName(view, question.playerId), playerObject(view, question.targetId))}</p>
      <p>
        {before} <strong>{cardText(question.card)}</strong> {after}
      </p>
      <p key={tone} className={`answer answer-${tone}`}>
        {pendingQuestion ? t.waitingAnswer : isYes ? t.yes : t.no}
      </p>
    </div>
  );
}

function statusText(view: HonestyView): string {
  const t = messages().room;
  switch (view.phase) {
    case 'lobby':
      return view.players.length < 3 ? t.invitePlayers(3 - view.players.length) : t.ready;
    case 'playing':
      return turnText(view);
    case 'champion':
      return t.won(playerNames(view, championIds(view)));
  }
}

function SetsBadge({ player, view }: { player: HonestyPlayerView; view: HonestyView }) {
  const { honesty, room } = messages();
  if (!player.connected || player.away) {
    return (
      <p className="badge badge-muted">
        {view.phase === 'playing' ? room.standIn : room.disconnected}
      </p>
    );
  }
  if (player.sets.length > 0) {
    return (
      <p key={player.sets.length} className="badge badge-call">
        {honesty.sets(player.sets.length, player.sets.map(rankText).join(' '))}
      </p>
    );
  }
  if (view.phase === 'playing' && !player.isPlaying) {
    return <p className="badge badge-muted">{room.waiting}</p>;
  }
  return null;
}
