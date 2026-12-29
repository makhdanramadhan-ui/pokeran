import { useState, type CSSProperties } from 'react';
import { rankOf, type Card, type Rank } from '../../shared/cards.ts';
import { GAMES } from '../../shared/games.ts';
import { askableCards } from '../../shared/honesty.ts';
import type { ClientMessage, HonestyPlayerView, HonestyView } from '../../shared/protocol.ts';
import { cardText } from '../format.ts';
import { aiDifficulty, playerName } from '../players.ts';
import { Countdown } from './Countdown.tsx';
import { PlayingCard } from './PlayingCard.tsx';

interface HonestyHandProps {
  you: HonestyPlayerView;
  view: HonestyView;
  revision: number;
  targets: HonestyPlayerView[];
  target: HonestyPlayerView | null;
  onTarget: (playerId: string | null) => void;
  send: (message: ClientMessage) => void;
}

export function HonestyHand({
  you,
  view,
  revision,
  targets,
  target,
  onTarget,
  send,
}: HonestyHandProps) {
  const [rank, setRank] = useState<Rank | null>(null);
  const [picked, setPicked] = useState<Card | null>(null);
  const hand = you.cards ?? [];
  const activeRank = hand.some((card) => rankOf(card) === rank) ? rank : null;
  const askable = askableCards(hand).filter((card) => !activeRank || rankOf(card) === activeRank);
  const question = picked && askable.includes(picked) ? picked : null;

  function filterBy(card: Card) {
    setRank(rankOf(card) === activeRank ? null : rankOf(card));
    setPicked(null);
  }

  function cancel() {
    if (question) setPicked(null);
    else onTarget(null);
  }

  function ask() {
    if (!target || !question) return;
    send({ type: 'ask', targetId: target.id, card: question });
    setPicked(null);
    setRank(null);
    onTarget(null);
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
                aria-pressed={target !== null && rankOf(card) === activeRank}
                disabled={!target}
                onClick={() => filterBy(card)}
              >
                <PlayingCard card={card} isHighlighted={card === view.newCard} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {view.turnId === you.id ? (
        <div className="hand-panel">
          <p className="hand-hint">
            <span>{hintText(target, question)}</span>
            {view.timer && (
              <Countdown key={revision} remaining={view.timer.remaining} isTicking />
            )}
          </p>
          {target ? (
            <ul className="ask-row" aria-label="Kartu yang bisa ditanya">
              {askable.map((card) => (
                <li key={card}>
                  <button
                    type="button"
                    className="ask-card"
                    aria-pressed={card === question}
                    onClick={() => setPicked(card === question ? null : card)}
                  >
                    <PlayingCard card={card} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="ask-row" aria-label="Pilih lawan">
              {targets.map((player) => (
                <li key={player.id}>
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() => onTarget(player.id)}
                  >
                    {player.name} <small>({player.cardCount})</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {target && (
            <div className="actions">
              <button type="button" className="button" onClick={cancel}>
                {question ? 'Batal' : 'Ganti orang'}
              </button>
              <button
                type="button"
                className="button button-primary"
                disabled={!question}
                onClick={ask}
              >
                Tanya!
              </button>
            </div>
          )}
        </div>
      ) : (
        <IdleControls you={you} view={view} send={send} />
      )}
    </>
  );
}

function hintText(target: HonestyPlayerView | null, question: Card | null): string {
  if (!target) return 'Mau tanya siapa?';
  if (!question) return `Tanya ${target.name} kartu apa?`;
  return `${target.name}, punya ${cardText(question)}?`;
}

function IdleControls({ you, view, send }: Pick<HonestyHandProps, 'you' | 'view' | 'send'>) {
  if (you.away) {
    return (
      <div className="controls">
        <p>
          {aiDifficulty(view)
            ? 'Meja dijeda sampai kamu balik.'
            : 'Kamu lagi istirahat, jadi nebaknya otomatis.'}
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
          disabled={ready < GAMES.honesty.minPlayers}
          onClick={() => send({ type: 'start' })}
        >
          Mulai main
        </button>
      </div>
    );
  }
  return <div className="controls"><p>{waitingText(you, view)}</p></div>;
}

function waitingText(you: HonestyPlayerView, view: HonestyView): string {
  if (view.phase === 'champion') return 'Ronde berikutnya mulai sebentar lagi';
  if (!you.isPlaying) return 'Kamu ikut di ronde berikutnya. Nonton dulu ya';
  if (you.cardCount === 0) return 'Kartu kamu habis. Tunggu giliran buat ambil lagi';
  return `Perhatiin ${playerName(view, view.turnId)} nanya apa, itu petunjuk`;
}
