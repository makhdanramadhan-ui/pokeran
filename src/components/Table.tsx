import { useEffect, useState, type CSSProperties } from 'react';
import { evaluateHand } from '../../shared/cards.ts';
import type { PlayerView, TableView } from '../../shared/protocol.ts';
import { MAX_PLAYERS } from '../../shared/table.ts';
import { formatChips } from '../format.ts';
import { navigate } from '../navigation.ts';
import type { RoomConnection } from '../roomConnection.ts';
import { Controls } from './Controls.tsx';
import { Icon } from './Icon.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { RulesDialog } from './RulesDialog.tsx';
import { Seat, TurnTimer } from './Seat.tsx';

const BOARD_SLOTS = [0, 1, 2, 3, 4];
const SEAT_ARC_DEGREES = 288;
const MAX_SEAT_GAP_DEGREES = 60;

interface TableProps {
  code: string;
  view: TableView;
  revision: number;
  online: boolean;
  connection: RoomConnection;
}

function seatPosition(index: number, count: number): CSSProperties {
  const gap = Math.min(MAX_SEAT_GAP_DEGREES, SEAT_ARC_DEGREES / Math.max(1, count - 1));
  const angle = ((270 + (index - (count - 1) / 2) * gap) * Math.PI) / 180;
  return {
    '--seat-x': `${50 + 43 * Math.cos(angle)}%`,
    '--seat-y': `${50 + 41 * Math.sin(angle)}%`,
  } as CSSProperties;
}

function statusText(view: TableView): string {
  const nameOf = (id: string | null) =>
    view.players.find((player) => player.id === id)?.name ?? 'Pemain yang keluar';

  switch (view.phase) {
    case 'lobby':
      return view.players.length < 2 ? 'Ajak minimal 1 teman buat mulai' : 'Semua siap? Mulai aja';
    case 'betting':
      return view.turnId === view.youId ? 'Giliran kamu' : `Giliran ${nameOf(view.turnId)}`;
    case 'runout':
      return 'All-in! Sisa kartu dibuka';
    case 'result':
      return view.winners
        .map(({ playerId, amount, hand }) => {
          const name = playerId === view.youId ? 'Kamu' : nameOf(playerId);
          return `${name} dapat ${formatChips(amount)}${hand ? ` (${hand})` : ''}`;
        })
        .join(', ');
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

  const others = view.players
    .filter((player) => player !== you)
    .sort(
      (a, b) =>
        ((a.seat - you.seat + MAX_PLAYERS) % MAX_PLAYERS) -
        ((b.seat - you.seat + MAX_PLAYERS) % MAX_PLAYERS),
    );
  const isWinner = (player: PlayerView) =>
    view.winners.some((winner) => winner.playerId === player.id);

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
    if (!window.confirm('Keluar dari meja? Chip kamu bakal hilang.')) return;
    connection.leave();
    navigate('/');
  }

  return (
    <main className="room">
      <header className="room-header">
        <button type="button" className="icon-button" aria-label="Keluar" title="Keluar" onClick={leave}>
          <Icon name="leave" />
        </button>
        <h1>Meja <strong>{code}</strong></h1>
        <button type="button" className="button button-small" onClick={invite}>
          <Icon name="share" />
          {copied ? 'Link disalin' : 'Ajak teman'}
        </button>
        <RulesDialog />
      </header>
      {!online && <p className="offline" role="status">Koneksi putus. Menyambung lagi…</p>}

      <section className="felt" aria-label="Meja">
        <ul className="seats">
          {others.map((player, index) => (
            <li key={player.id} style={seatPosition(index, others.length)}>
              <Seat
                player={player}
                isButton={view.handNumber > 0 && player.seat === view.buttonSeat}
                isTurn={player.id === view.turnId}
                isWinner={isWinner(player)}
                timer={view.timer}
                revision={revision}
              />
            </li>
          ))}
        </ul>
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
          <p className="board-status" role="status">{statusText(view)}</p>
        </div>
      </section>

      <section
        className={`dock ${isYourTurn ? 'dock-turn' : ''}`}
        aria-label="Kartu dan pilihan kamu"
      >
        {isYourTurn && view.timer && <TurnTimer key={revision} timer={view.timer} />}
        <div className={`you ${you.status === 'folded' ? 'you-folded' : ''}`}>
          {you.cards && you.cards.length > 0 && (
            <div className="card-row">
              {you.cards.map((card) => <PlayingCard key={card} card={card} />)}
            </div>
          )}
          <div className="you-info">
            <p className="you-name">
              {you.name}
              {view.handNumber > 0 && you.seat === view.buttonSeat && (
                <abbr className="dealer" title="Dealer">D</abbr>
              )}
            </p>
            <p className="you-chips">{formatChips(you.chips)} chip</p>
            {you.cards && you.cards.length > 0 && (
              <p className="you-hand">{evaluateHand([...you.cards, ...view.board]).name}</p>
            )}
            {you.bet > 0 && <p className="bet">Taruhan {formatChips(you.bet)}</p>}
          </div>
        </div>
        <Controls view={view} you={you} send={(message) => connection.send(message)} />
      </section>
    </main>
  );
}
