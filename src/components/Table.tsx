import { useEffect, useState, type CSSProperties } from 'react';
import { evaluateHand } from '../../shared/cards.ts';
import type { PlayerView, TableView } from '../../shared/protocol.ts';
import { MAX_PLAYERS, type TableEvent } from '../../shared/table.ts';
import { formatChips } from '../format.ts';
import { navigate } from '../navigation.ts';
import type { RoomConnection } from '../roomConnection.ts';
import { Controls } from './Controls.tsx';
import { Countdown } from './Countdown.tsx';
import { DialogButton } from './DialogButton.tsx';
import { Icon } from './Icon.tsx';
import { Leaderboard } from './Leaderboard.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { RulesDialog } from './RulesDialog.tsx';
import { Seat } from './Seat.tsx';

const BOARD_SLOTS = [0, 1, 2, 3, 4];
const SEAT_RADIUS_PERCENT = 41;

interface TableProps {
  code: string;
  view: TableView;
  revision: number;
  online: boolean;
  connection: RoomConnection;
}

function seatPosition(index: number, count: number): CSSProperties {
  const angle = Math.PI / 2 + (index * 2 * Math.PI) / count;
  return {
    left: `${50 + SEAT_RADIUS_PERCENT * Math.cos(angle)}%`,
    top: `${50 + SEAT_RADIUS_PERCENT * Math.sin(angle)}%`,
  };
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

export function Table({ code, view, revision, online, connection }: TableProps) {
  const [copied, setCopied] = useState(false);
  const isYourTurn = view.turnId === view.youId;

  useEffect(() => {
    document.title = isYourTurn ? 'Giliran kamu! | Pokeran' : `Meja ${code} | Pokeran`;
    if (isYourTurn) navigator.vibrate?.(120);
    return () => {
      document.title = 'Pokeran';
    };
  }, [isYourTurn, code]);

  const you = view.players.find((player) => player.id === view.youId);
  if (!you) return null;

  const clockwiseFromYou = view.players.toSorted(
    (a, b) =>
      ((a.seat - you.seat + MAX_PLAYERS) % MAX_PLAYERS) -
      ((b.seat - you.seat + MAX_PLAYERS) % MAX_PLAYERS),
  );
  const leaderboard = <Leaderboard players={view.players} youId={you.id} />;

  async function invite() {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: 'Pokeran', text: `Gabung ke meja ${code}`, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  function leave() {
    if (!window.confirm('Keluar dari meja? Chip dan poin kamu bakal hilang.')) return;
    connection.leave();
    navigate('/');
  }

  return (
    <main className="room">
      <header className="room-header">
        <button type="button" className="icon-button" aria-label="Keluar" title="Keluar" onClick={leave}>
          <Icon name="leave" />
        </button>
        <div className="room-title">
          <h1>Meja <strong>{code}</strong></h1>
          {view.roundNumber > 0 && (
            <p>
              Ronde {view.roundNumber}, blind {formatChips(view.bigBlind / 2)}/{formatChips(view.bigBlind)}
            </p>
          )}
        </div>
        <button type="button" className="button button-small" onClick={invite}>
          <Icon name="share" />
          {copied ? 'Disalin' : 'Ajak'}
        </button>
        <DialogButton
          className="icon-button leaderboard-button"
          label="Leaderboard"
          title="Leaderboard"
          trigger={<Icon name="trophy" />}
        >
          {leaderboard}
        </DialogButton>
        <RulesDialog />
      </header>
      {!online && <p className="offline" role="status">Koneksi putus. Menyambung lagi…</p>}

      <aside className="leaderboard-panel">
        <h2>Leaderboard</h2>
        {leaderboard}
      </aside>

      <section className="felt" aria-label="Meja">
        <div className="ring">
          <ul className="seats">
            {clockwiseFromYou.map((player, index) => (
              <li
                key={player.id}
                className={player.id === view.turnId ? 'seat-slot-turn' : undefined}
                style={seatPosition(index, clockwiseFromYou.length)}
              >
                <Seat player={player} view={view} revision={revision} />
              </li>
            ))}
          </ul>
          <Board view={view} />
          {view.phase === 'champion' && (
            <div className="champion" role="status">
              <Icon name="trophy" />
              <h2>{nameOf(view, view.championId)} menang ronde {view.roundNumber}!</h2>
              <p>Dapat 1 poin</p>
              {leaderboard}
            </div>
          )}
        </div>
      </section>

      <section
        className={`dock ${isYourTurn ? 'dock-turn' : ''}`}
        aria-label="Kartu dan pilihan kamu"
      >
        <YourHand you={you} view={view} revision={revision} />
        <Controls view={view} you={you} send={(message) => connection.send(message)} />
      </section>
    </main>
  );
}

function nameOf(view: TableView, id: string | null): string {
  if (id === view.youId) return 'Kamu';
  return view.players.find((player) => player.id === id)?.name ?? 'Pemain yang keluar';
}

function statusText(view: TableView): string {
  switch (view.phase) {
    case 'lobby':
      if (view.roundRunning) return 'Ronde dijeda';
      return view.players.length < 2 ? 'Ajak minimal 1 teman' : 'Semua siap? Mulai aja';
    case 'betting':
      return view.turnId === view.youId ? 'Giliran kamu' : `Giliran ${nameOf(view, view.turnId)}`;
    case 'runout':
      return 'Sisa kartu dibuka';
    case 'result':
      return view.winners
        .map(
          ({ playerId, amount, hand }) =>
            `${nameOf(view, playerId)} dapat ${formatChips(amount)}${hand ? ` (${hand})` : ''}`,
        )
        .join(', ');
    case 'champion':
      return '';
  }
}

function Board({ view }: { view: TableView }) {
  const event = view.phase === 'betting' || view.phase === 'runout' ? view.lastEvent : null;
  return (
    <div className="board">
      <p className="pot">Pot <strong>{formatChips(view.pot)}</strong></p>
      <div className="card-row" aria-label="Kartu bandar">
        {BOARD_SLOTS.map((slot) => {
          const card = view.board[slot];
          return card ? (
            <PlayingCard key={card} card={card} />
          ) : (
            <span key={slot} className="card card-slot" />
          );
        })}
      </div>
      <div className="board-text" role="status">
        {event && (
          <p
            key={`${view.handNumber}:${view.street}:${event.playerId}:${event.move}:${event.amount}`}
            className="board-event"
          >
            {nameOf(view, event.playerId)} {eventText(event)}
          </p>
        )}
        <p className={`board-status ${view.phase === 'betting' ? 'board-status-turn' : ''}`}>
          {statusText(view)}
        </p>
      </div>
    </div>
  );
}

function YourHand({ you, view, revision }: { you: PlayerView; view: TableView; revision: number }) {
  const cards = you.cards ?? [];
  return (
    <div className={`you ${you.status === 'folded' ? 'you-folded' : ''}`}>
      {cards.length > 0 && (
        <div className="card-row">
          {cards.map((card) => <PlayingCard key={card} card={card} />)}
        </div>
      )}
      <div className="you-info">
        <p className="you-name">{you.name}</p>
        <p className="you-chips">{formatChips(you.chips)} chip</p>
        {cards.length > 0 && (
          <p className="you-hand">{evaluateHand([...cards, ...view.board]).name}</p>
        )}
      </div>
      {view.turnId === you.id && view.timer && (
        <p className="your-turn">
          Giliran kamu <Countdown key={revision} remaining={view.timer.remaining} />
        </p>
      )}
    </div>
  );
}
