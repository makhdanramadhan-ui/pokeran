import { evaluateHand } from '../../shared/cards.ts';
import type { HoldemPlayerView, HoldemView } from '../../shared/protocol.ts';
import type { TableEvent } from '../../shared/table.ts';
import { formatChips } from '../format.ts';
import { highlightedCards } from '../highlights.ts';
import { playerName } from '../players.ts';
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
      subtitle={`blind ${formatChips(view.bigBlind / 2)}/${formatChips(view.bigBlind)}`}
      leaveWarning="Keluar dari meja? Chip dan poin kamu bakal hilang."
      dock={
        <>
          <YourHand you={you} view={view} revision={revision} />
          <Controls view={view} you={you} send={(message) => connection.send(message)} />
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
              Pot <strong>{formatChips(view.pot)}</strong>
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
    <div className={isVisible ? 'board card-row' : 'visually-hidden'} role="group" aria-label="Kartu bandar">
      {view.board.map((card) => (
        <PlayingCard key={card} card={card} isHighlighted={highlighted.includes(card)} />
      ))}
    </div>
  );
}

function eventText({ move, amount }: TableEvent): string {
  switch (move) {
    case 'raise':
      return `raise ke ${formatChips(amount)}`;
    case 'call':
    case 'bet':
    case 'blind':
      return `${move} ${formatChips(amount)}`;
    case 'allin':
      return `all-in ${formatChips(amount)}`;
    case 'leave':
      return 'keluar';
    case 'fold':
    case 'check':
      return move;
  }
}

function statusText(view: HoldemView): string {
  switch (view.phase) {
    case 'lobby':
      if (view.roundRunning) return 'Ronde dijeda';
      return view.players.length < 2 ? 'Ajak minimal 1 teman' : 'Semua siap? Mulai aja';
    case 'waiting':
      return 'Nunggu yang putus balik';
    case 'betting':
      return view.turnId === view.youId ? 'Giliran kamu' : `Giliran ${playerName(view, view.turnId)}`;
    case 'runout':
      return 'Sisa kartu dibuka';
    case 'result':
      return view.winners
        .map(({ playerId, amount, hand }) => {
          const reason = hand ? ` dengan ${hand.label}` : '';
          return `${playerName(view, playerId)} dapat ${formatChips(amount)}${reason}`;
        })
        .join(', ');
    case 'champion':
      return '';
  }
}

function TableStatus({ view, style }: { view: HoldemView; style: { left: string; top: string } }) {
  const isPlaying = view.phase === 'betting' || view.phase === 'runout';
  const event = isPlaying ? view.lastEvent : null;
  const text = statusText(view);
  return (
    <div className="table-status" role="status" style={style}>
      {event && (
        <p key={event.sequence} className="table-event">
          {playerName(view, event.playerId)} {eventText(event)}
        </p>
      )}
      {text && <p className={view.phase === 'betting' ? 'table-turn' : 'table-message'}>{text}</p>}
    </div>
  );
}

function YourHand({ you, view, revision }: { you: HoldemPlayerView; view: HoldemView; revision: number }) {
  const cards = you.cards ?? [];
  const hand = cards.length > 0 ? evaluateHand([...cards, ...view.board]) : null;
  const isFromBoard = hand?.cards.every((card) => !cards.includes(card));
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
        <p className="you-chips">{formatChips(you.chips)} <small>chip</small></p>
        {hand && <p className="you-hand">{hand.label}</p>}
        {isFromBoard && <p className="you-hand-source">cuma dari kartu meja</p>}
      </div>
      {view.turnId === you.id && view.timer && (
        <p className="your-turn">
          Giliran kamu <Countdown key={revision} remaining={view.timer.remaining} isTicking />
        </p>
      )}
    </div>
  );
}
