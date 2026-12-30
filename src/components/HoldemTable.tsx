import { ownHand, rankText } from '../../shared/cards.ts';
import type { HoldemPlayerView, HoldemView } from '../../shared/protocol.ts';
import type { Winner } from '../../shared/table.ts';
import { formatChips, handText } from '../format.ts';
import { highlightedCards } from '../highlights.ts';
import { messages } from '../i18n/language.ts';
import { playerName, turnText } from '../players.ts';
import { clockwiseFromYou } from '../scene/layout.ts';
import { Controls } from './Controls.tsx';
import { Countdown } from './Countdown.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { RoomShell, type RoomProps } from './RoomShell.tsx';
import { Seat } from './Seat.tsx';

export function HoldemTable({ view, ...room }: RoomProps<HoldemView>) {
  const { revision, connection } = room;
  const you = view.players.find((player) => player.id === view.youId);
  if (!you) return null;

  return (
    <RoomShell
      {...room}
      view={view}
      subtitle={messages().room.blinds(
        formatChips(view.bigBlind / 2),
        formatChips(view.bigBlind),
      )}
      dock={
        <>
          <YourHand you={you} view={view} revision={revision} />
          <Controls
            view={view}
            you={you}
            access={room.access}
            send={(message) => connection.send(message)}
          />
        </>
      }
    >
      {(layout, is3D, speaking) => (
        <>
          <ul className="seats">
            {clockwiseFromYou(view).map((player, index) => (
              <Seat
                key={player.id}
                player={player}
                view={view}
                revision={revision}
                isSpeaking={speaking.has(player.id)}
                style={{ left: `${layout.seats[index]?.x}%`, top: `${layout.seats[index]?.y}%` }}
              />
            ))}
          </ul>
          {view.pot > 0 && (
            <p className="pot" style={{ left: `${layout.pot.x}%`, top: `${layout.pot.y}%` }}>
              {messages().holdem.pot} <strong>{formatChips(view.pot)}</strong>
            </p>
          )}
          <BoardCards view={view} isVisible={!is3D} />
          <TableStatus
            view={view}
            style={{ left: `${layout.status.x}%`, top: `${layout.status.y}%` }}
          />
        </>
      )}
    </RoomShell>
  );
}

function BoardCards({ view, isVisible }: { view: HoldemView; isVisible: boolean }) {
  const highlighted = highlightedCards(view);
  return (
    <div className={isVisible ? 'board card-row' : 'visually-hidden'} role="group" aria-label={messages().holdem.board}>
      {view.board.map((card) => (
        <PlayingCard key={card} card={card} isHighlighted={highlighted.includes(card)} />
      ))}
    </div>
  );
}

function statusText(view: HoldemView): string {
  const { holdem: t, room } = messages();
  switch (view.phase) {
    case 'lobby':
      if (view.roundRunning) return t.paused;
      return view.players.length < 2 ? room.invitePlayers(1) : room.ready;
    case 'waiting':
      return t.waitingForReturn;
    case 'betting':
      return turnText(view);
    case 'runout':
      return t.runout;
    case 'result':
      return view.winners.map((winner) => winnerText(view, winner)).join(', ');
    case 'champion':
      return '';
  }
}

function winnerText(view: HoldemView, { playerId, amount, hand }: Winner): string {
  const t = messages().holdem;
  const name = playerName(view, playerId);
  const chips = formatChips(amount);
  if (!hand) return t.potWon(name, chips, null);
  if (!hand.label) return t.potShared(name, chips);
  const label = handText(hand.label);
  const kicker = hand.kicker && rankText(hand.kicker);
  if (hand.isBoardHand && kicker) return t.potWonByKicker(name, chips, kicker, label);
  return t.potWon(name, chips, kicker ? t.withKicker(label, kicker) : label);
}

function TableStatus({ view, style }: { view: HoldemView; style: { left: string; top: string } }) {
  const isPlaying = view.phase === 'betting' || view.phase === 'runout';
  const event = isPlaying ? view.lastEvent : null;
  const text = statusText(view);
  return (
    <div className="table-status" role="status" style={style}>
      {event && (
        <p key={event.sequence} className="table-event">
          {playerName(view, event.playerId)} {messages().holdem.events[event.move](formatChips(event.amount))}
        </p>
      )}
      {text && <p className={view.phase === 'betting' ? 'table-turn' : 'table-message'}>{text}</p>}
    </div>
  );
}

function YourHand({ you, view, revision }: { you: HoldemPlayerView; view: HoldemView; revision: number }) {
  const cards = you.cards ?? [];
  const hand = cards.length > 0 ? ownHand(cards, view.board) : null;
  const { holdem: t, room } = messages();
  const highlighted = highlightedCards(view);
  return (
    <div className={`you ${you.status === 'folded' ? 'you-folded' : ''}`}>
      {cards.length > 0 && (
        <div className="card-row">
          {cards.map((card) => (
            <PlayingCard key={card} card={card} isHighlighted={highlighted.includes(card)} />
          ))}
        </div>
      )}
      <div className="you-info">
        <p className="you-chips">{formatChips(you.chips)} <small>{t.chips}</small></p>
        {hand && <p className="you-hand">{handText(hand)}</p>}
        {hand?.strongerBoardHand && (
          <p className="you-hand-source">{t.boardOwns(handText(hand.strongerBoardHand))}</p>
        )}
      </div>
      {view.turnId === you.id && view.timer && (
        <p className="your-turn">
          {room.yourTurn} <Countdown key={revision} remaining={view.timer.remaining} isTicking />
        </p>
      )}
    </div>
  );
}
