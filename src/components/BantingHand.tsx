import { useMemo, useState, type CSSProperties } from 'react';
import { classify, suggestPlay, validatePlay } from '../../shared/banting.ts';
import type { Card } from '../../shared/cards.ts';
import type { BantingPlayerView, BantingView, ClientMessage } from '../../shared/protocol.ts';
import { aiDifficulty, playerName } from '../players.ts';
import { Countdown } from './Countdown.tsx';
import { PlayingCard } from './PlayingCard.tsx';

interface BantingHandProps {
  you: BantingPlayerView;
  view: BantingView;
  revision: number;
  send: (message: ClientMessage) => void;
}

export function BantingHand({ you, view, revision, send }: BantingHandProps) {
  const [picked, setPicked] = useState<Card[]>([]);
  const hand = you.cards ?? [];
  const selection = hand.filter((card) => picked.includes(card));
  const isYourTurn = view.turnId === you.id;

  function toggle(card: Card) {
    setPicked((current) =>
      current.includes(card) ? current.filter((other) => other !== card) : [...current, card],
    );
  }

  return (
    <>
      {hand.length > 0 && (
        <ul className="hand" style={{ '--count': hand.length } as CSSProperties}>
          {hand.map((card) => (
            <li key={card}>
              <button
                type="button"
                className="hand-card"
                aria-pressed={selection.includes(card)}
                disabled={view.phase !== 'playing'}
                onClick={() => toggle(card)}
              >
                <PlayingCard card={card} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="hand-panel">
        {isYourTurn ? (
          <TurnControls
            hand={hand}
            selection={selection}
            view={view}
            revision={revision}
            onPick={setPicked}
            send={send}
          />
        ) : (
          <IdleControls you={you} view={view} send={send} />
        )}
      </div>
    </>
  );
}

interface TurnControlsProps {
  hand: Card[];
  selection: Card[];
  view: BantingView;
  revision: number;
  onPick: (cards: Card[]) => void;
  send: (message: ClientMessage) => void;
}

function TurnControls({ hand, selection, view, revision, onPick, send }: TurnControlsProps) {
  const target = view.pile?.play ?? null;
  const { mustInclude } = view;
  const suggestion = useMemo(
    () => suggestPlay(hand, target, mustInclude),
    [hand, target, mustInclude],
  );
  const play = validatePlay(selection, target, mustInclude);

  function hint() {
    if (selection.length > 0 && !play) {
      const combination = classify(selection);
      if (!combination) return 'Itu bukan kombinasi';
      if (mustInclude && !selection.includes(mustInclude)) return 'Wajib sertakan kartu terkecil';
      return `${combination.label} belum bisa ngalahin ${target?.label}`;
    }
    if (play) return play.label;
    if (!suggestion) return 'Nggak ada yang bisa ngalahin, pass aja';
    if (mustInclude) return 'Kamu mulai. Wajib sertakan kartu terkecil';
    return target ? `Kalahin ${target.label} atau pass` : 'Bebas, keluarin apa aja';
  }

  return (
    <>
      <p className="hand-hint">
        <span>{hint()}</span>
        {view.timer && (
          <Countdown key={revision} remaining={view.timer.remaining} isTicking />
        )}
      </p>
      <div className="actions">
        <button
          type="button"
          className="button button-fold"
          disabled={!target}
          onClick={() => send({ type: 'pass' })}
        >
          Pass
        </button>
        <button
          type="button"
          className="button"
          disabled={!suggestion}
          onClick={() => onPick(suggestion ?? [])}
        >
          Saran
        </button>
        <button
          type="button"
          className="button button-primary"
          disabled={!play}
          onClick={() => send({ type: 'play', cards: selection })}
        >
          {play?.kind === 'bomb' && target ? 'Bantai!' : 'Keluarin'}
        </button>
      </div>
    </>
  );
}

function IdleControls({ you, view, send }: Omit<BantingHandProps, 'revision'>) {
  if (you.away) {
    return (
      <div className="controls">
        <p>
          {aiDifficulty(view)
            ? 'Meja dijeda sampai kamu balik.'
            : 'Kamu lagi istirahat, jadi otomatis pass.'}
        </p>
        <button type="button" className="button button-primary" onClick={() => send({ type: 'back' })}>
          Main lagi
        </button>
      </div>
    );
  }
  if (view.phase === 'lobby') {
    const ready = view.players.filter(({ connected, away }) => connected && !away).length;
    return (
      <div className="controls">
        <p>{ready} pemain siap</p>
        <button
          type="button"
          className="button button-primary"
          disabled={ready < 2}
          onClick={() => send({ type: 'start' })}
        >
          Mulai main
        </button>
      </div>
    );
  }
  return <div className="controls"><p>{waitingText(you, view)}</p></div>;
}

function waitingText(you: BantingPlayerView, view: BantingView): string {
  if (view.phase === 'champion') return 'Ronde berikutnya mulai sebentar lagi';
  switch (you.status) {
    case 'idle':
      return 'Kamu ikut di ronde berikutnya. Nonton dulu ya';
    case 'out':
      return 'Poker 2 kamu kena bom. Tunggu ronde berikutnya';
    case 'passed':
      return 'Kamu pass. Tunggu putaran baru';
    case 'playing':
      return `Nunggu ${playerName(view, view.turnId)}. Siapin kartu kamu`;
  }
}
