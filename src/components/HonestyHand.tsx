import { useState, type CSSProperties } from 'react';
import { rankOf, type Card, type Rank } from '../../shared/cards.ts';
import { askableCards } from '../../shared/honesty.ts';
import type { ClientMessage, HonestyPlayerView, HonestyView, RoomAccess } from '../../shared/protocol.ts';
import { cardText } from '../format.ts';
import { messages } from '../i18n/language.ts';
import { playerName } from '../players.ts';
import { Countdown } from './Countdown.tsx';
import { IdleControls } from './IdleControls.tsx';
import { PlayingCard } from './PlayingCard.tsx';

interface HonestyHandProps {
  you: HonestyPlayerView;
  view: HonestyView;
  access: RoomAccess;
  revision: number;
  targets: HonestyPlayerView[];
  target: HonestyPlayerView | null;
  onTarget: (playerId: string | null) => void;
  send: (message: ClientMessage) => void;
}

export function HonestyHand({
  you,
  view,
  access,
  revision,
  targets,
  target,
  onTarget,
  send,
}: HonestyHandProps) {
  const { cancel: cancelLabel, honesty: t } = messages();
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
      {view.turnId === you.id && !view.pendingQuestion ? (
        <div className="hand-panel">
          <p className="hand-hint">
            <span>{hintText(target, question)}</span>
            {view.timer && (
              <Countdown key={revision} remaining={view.timer.remaining} isTicking />
            )}
          </p>
          {target ? (
            <ul className="ask-row" aria-label={t.askable}>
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
            <ul className="ask-row" aria-label={t.targets}>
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
                {question ? cancelLabel : t.changeTarget}
              </button>
              <button
                type="button"
                className="button button-primary"
                disabled={!question}
                onClick={ask}
              >
                {t.ask}
              </button>
            </div>
          )}
        </div>
      ) : (
        <IdleControls
          you={you}
          view={view}
          access={access}
          awayText={t.resting}
          waitingText={waitingText(you, view)}
          send={send}
        />
      )}
    </>
  );
}

function hintText(target: HonestyPlayerView | null, question: Card | null): string {
  const t = messages().honesty;
  if (!target) return t.chooseTarget;
  if (!question) return t.chooseCard(target.name);
  return t.confirm(target.name, cardText(question));
}

function waitingText(you: HonestyPlayerView, view: HonestyView): string {
  const { honesty: t, room } = messages();
  if (view.phase === 'champion') return room.nextRoundSoon;
  if (!you.isPlaying) return room.joinNextRound;
  if (view.pendingQuestion) return t.remember;
  if (you.cardCount === 0) return t.noCards;
  return t.listen(playerName(view, view.turnId));
}
