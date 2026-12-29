import { useEffect, useState, useSyncExternalStore } from 'react';
import { evaluateHand } from '../../shared/cards.ts';
import type { PlayerView, TableView } from '../../shared/protocol.ts';
import type { TableEvent } from '../../shared/table.ts';
import { formatChips } from '../format.ts';
import { highlightedCards } from '../highlights.ts';
import { navigate } from '../navigation.ts';
import { playerName } from '../players.ts';
import type { RoomConnection } from '../roomConnection.ts';
import { clockwiseFromYou } from '../scene/layout.ts';
import { VoiceChat } from '../voiceChat.ts';
import { CasinoStage } from './CasinoStage.tsx';
import { Controls } from './Controls.tsx';
import { Countdown } from './Countdown.tsx';
import { DialogButton } from './DialogButton.tsx';
import { EffectBanner, EmoteBubbles } from './Effects.tsx';
import { Icon } from './Icon.tsx';
import { Leaderboard } from './Leaderboard.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { Seat } from './Seat.tsx';
import { SoundSettings } from './SoundSettings.tsx';
import { EmotePicker, VoiceControls } from './StageTools.tsx';
import { TurnTimer } from './TurnTimer.tsx';
import { TutorialButton } from './Tutorial.tsx';

interface TableProps {
  code: string;
  view: TableView;
  revision: number;
  online: boolean;
  connection: RoomConnection;
}

export function Table({ code, view, revision, online, connection }: TableProps) {
  const [copied, setCopied] = useState(false);
  const [voice] = useState(() => new VoiceChat(connection));
  const { speaking } = useSyncExternalStore(voice.subscribe, voice.getSnapshot);
  const isYourTurn = view.turnId === view.youId;

  useEffect(() => {
    document.title = isYourTurn ? 'Giliran kamu! | Pokeran Yuk!' : `Meja ${code} | Pokeran Yuk!`;
    if (isYourTurn) navigator.vibrate?.(120);
    return () => {
      document.title = 'Pokeran Yuk!';
    };
  }, [isYourTurn, code]);

  useEffect(() => {
    voice.attach();
    return () => voice.detach();
  }, [voice]);

  useEffect(() => voice.sync(view, online), [voice, view, online]);

  const you = view.players.find((player) => player.id === view.youId);
  if (!you) return null;
  const leaderboard = <Leaderboard players={view.players} youId={you.id} />;

  async function invite() {
    const url = window.location.href;
    if (navigator.share) {
      await navigator
        .share({ title: 'Pokeran Yuk!', text: `Gabung ke meja ${code}`, url })
        .catch(() => undefined);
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
        <button type="button" className="button button-small invite" onClick={invite}>
          <Icon name="share" />
          <span>{copied ? 'Disalin' : 'Ajak'}</span>
        </button>
        <DialogButton
          className="icon-button leaderboard-button"
          label="Leaderboard"
          title="Leaderboard"
          trigger={<Icon name="trophy" />}
        >
          {leaderboard}
        </DialogButton>
        <SoundSettings />
        <TutorialButton />
      </header>
      {!online && <p className="offline" role="status">Koneksi putus. Menyambung lagi…</p>}

      <CasinoStage view={view} connection={connection}>
        {(layout, is3D) => (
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
            <TableStatus view={view} style={{ left: `${layout.status.x}%`, top: `${layout.status.y}%` }} />
            <EmoteBubbles connection={connection} view={view} layout={layout} />
          </>
        )}
      </CasinoStage>
      <EffectBanner connection={connection} />

      <aside className="leaderboard-panel">
        <h2>Leaderboard</h2>
        {leaderboard}
      </aside>
      {view.phase === 'champion' && (
        <div className="champion" role="status">
          <Icon name="trophy" />
          <h2>{playerName(view, view.championId)} menang ronde {view.roundNumber}!</h2>
          <p>Dapat 1 poin</p>
          {leaderboard}
        </div>
      )}

      <section
        className={`dock ${isYourTurn ? 'dock-turn' : ''} ${view.phase === 'lobby' ? 'dock-compact' : ''}`}
        aria-label="Kartu dan pilihan kamu"
      >
        {isYourTurn && view.timer && <TurnTimer key={revision} timer={view.timer} />}
        <div className="dock-tools">
          <EmotePicker connection={connection} />
          <VoiceControls voice={voice} />
        </div>
        <YourHand you={you} view={view} revision={revision} />
        <Controls view={view} you={you} send={(message) => connection.send(message)} />
      </section>
    </main>
  );
}

function BoardCards({ view, isVisible }: { view: TableView; isVisible: boolean }) {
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

function statusText(view: TableView): string {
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

function TableStatus({ view, style }: { view: TableView; style: { left: string; top: string } }) {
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

function YourHand({ you, view, revision }: { you: PlayerView; view: TableView; revision: number }) {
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
