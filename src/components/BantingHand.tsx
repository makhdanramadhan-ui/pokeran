import { useMemo, useState, type CSSProperties } from 'react';
import { classify, suggestPlay, validatePlay } from '../../shared/banting.ts';
import type { Card } from '../../shared/cards.ts';
import type { BantingPlayerView, BantingView, ClientMessage, RoomAccess } from '../../shared/protocol.ts';
import { playText } from '../format.ts';
import { messages } from '../i18n/language.ts';
import { playerName } from '../players.ts';
import { Countdown } from './Countdown.tsx';
import { IdleControls } from './IdleControls.tsx';
import { PlayingCard } from './PlayingCard.tsx';

interface BantingHandProps {
  you: BantingPlayerView;
  view: BantingView;
  access: RoomAccess;
  revision: number;
  send: (message: ClientMessage) => void;
}

export function BantingHand({ you, view, access, revision, send }: BantingHandProps) {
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
          <IdleControls
            you={you}
            view={view}
            access={access}
            awayText={messages().banting.resting}
            waitingText={waitingText(you, view)}
            send={send}
          />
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
  const t = messages().banting;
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
      if (!combination) return t.notACombination;
      if (mustInclude && !selection.includes(mustInclude)) return t.needsLowest;
      if (target) return t.tooWeak(playText(combination), playText(target));
    }
    if (play) return playText(play);
    if (!suggestion) return t.nothingBeats;
    if (mustInclude) return t.startWithLowest;
    return target ? t.beatOrPass(playText(target)) : t.anythingGoes;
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
          {t.pass}
        </button>
        <button
          type="button"
          className="button"
          disabled={!suggestion}
          onClick={() => onPick(suggestion ?? [])}
        >
          {t.suggest}
        </button>
        <button
          type="button"
          className="button button-primary"
          disabled={!play}
          onClick={() => send({ type: 'play', cards: selection })}
        >
          {play?.kind === 'bomb' && target ? t.slaughter : t.play}
        </button>
      </div>
    </>
  );
}

function waitingText(you: BantingPlayerView, view: BantingView): string {
  const { banting: t, room } = messages();
  if (view.phase === 'champion') return room.nextRoundSoon;
  switch (you.status) {
    case 'idle':
      return room.joinNextRound;
    case 'out':
      return t.knockedOut;
    case 'passed':
      return t.passed;
    case 'playing':
      return t.waitFor(playerName(view, view.turnId));
  }
}
