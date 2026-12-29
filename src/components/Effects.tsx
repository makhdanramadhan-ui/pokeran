import { useEffect, useState } from 'react';
import { EMOTES, type EmoteId } from '../../shared/emotes.ts';
import { rankText } from '../../shared/cards.ts';
import { cardText } from '../format.ts';
import type { GameEvent } from '../../shared/gameEvents.ts';
import type { RoomView, SeatView } from '../../shared/protocol.ts';
import { announce, announceEmote } from '../audio/announcer.ts';
import { scheduleEvents } from '../eventSchedule.ts';
import { playerName, playerNames } from '../players.ts';
import type { RoomConnection } from '../roomConnection.ts';
import type { SceneLayout } from '../scene/CasinoScene.ts';
import { clockwiseFromYou } from '../scene/layout.ts';
import { BANNER_MS, EMOTE_MS } from '../timing.ts';

interface Banner {
  key: string;
  tone: 'allin' | 'win' | 'lose' | 'bomb';
  title: string;
  detail: string;
}

function bannerFor(event: GameEvent, view: RoomView): Omit<Banner, 'key'> | null {
  switch (event.type) {
    case 'move':
      return event.move === 'allin'
        ? { tone: 'allin', title: 'ALL IN!', detail: `${playerName(view, event.playerId)} taruh semuanya` }
        : null;
    case 'bomb':
      return {
        tone: 'bomb',
        title: 'BOM!',
        detail: event.victimId
          ? `${playerName(view, event.victimId)} dibantai ${playerName(view, event.playerId)}`
          : `Dari ${playerName(view, event.playerId)}`,
      };
    case 'answer':
      return event.isCorrect
        ? {
            tone: 'win',
            title: 'KENA!',
            detail: `${playerName(view, event.targetId)} kasih ${cardText(event.card)} ke ${playerName(view, event.playerId)}`,
          }
        : {
            tone: 'lose',
            title: 'GAADA!',
            detail: `${playerName(view, event.targetId)} nggak punya ${cardText(event.card)}`,
          };
    case 'set':
      return {
        tone: 'allin',
        title: 'JADI!',
        detail: `${playerName(view, event.playerId)} kumpulin empat ${rankText(event.rank)}`,
      };
    case 'allInWin':
      return { tone: 'win', title: 'GOKIL!', detail: `${playerNames(view, event.playerIds)} menang all-in` };
    case 'allInLose':
      return { tone: 'lose', title: 'Yah, kalah!', detail: `${playerNames(view, event.playerIds)} all-in, zonk` };
    case 'bankrupt':
      return { tone: 'lose', title: 'Bangkrut!', detail: `Chip ${playerNames(view, event.playerIds)} ludes` };
    default:
      return null;
  }
}

export function EffectBanner({ connection }: { connection: RoomConnection }) {
  const [banner, setBanner] = useState<Banner | null>(null);

  useEffect(() => {
    const timers = new Set<number>();
    const unsubscribe = connection.onEvent((message) => {
      if (message.type !== 'game') return;
      scheduleEvents(message.events).forEach(({ event, delayMs }, index) => {
        announce(event, message.view, delayMs);
        const content = bannerFor(event, message.view);
        if (!content) return;
        const key = `${performance.now()}:${index}`;
        timers.add(window.setTimeout(() => setBanner({ key, ...content }), delayMs));
        timers.add(
          window.setTimeout(
            () => setBanner((current) => (current?.key === key ? null : current)),
            delayMs + BANNER_MS,
          ),
        );
      });
    });
    return () => {
      unsubscribe();
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [connection]);

  if (!banner) return null;
  return (
    <div key={banner.key} className={`banner banner-${banner.tone}`} role="status">
      <strong>{banner.title}</strong>
      <span>{banner.detail}</span>
    </div>
  );
}

interface EmoteBubblesProps {
  connection: RoomConnection;
  view: RoomView;
  layout: SceneLayout;
}

export function EmoteBubbles({ connection, view, layout }: EmoteBubblesProps) {
  const [emotes, setEmotes] = useState<ReadonlyMap<string, { emote: EmoteId; key: number }>>(
    new Map(),
  );

  useEffect(() => {
    const timers = new Set<number>();
    const unsubscribe = connection.onEvent((message) => {
      if (message.type !== 'emote') return;
      const { playerId, emote } = message;
      const key = performance.now();
      announceEmote(emote);
      setEmotes((current) => new Map(current).set(playerId, { emote, key }));
      timers.add(
        window.setTimeout(() => {
          setEmotes((current) => {
            if (current.get(playerId)?.key !== key) return current;
            const remaining = new Map(current);
            remaining.delete(playerId);
            return remaining;
          });
        }, EMOTE_MS),
      );
    });
    return () => {
      unsubscribe();
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [connection]);

  return clockwiseFromYou<SeatView>(view).map(({ id }, index) => {
    const shown = emotes.get(id);
    const anchor = layout.seats[index];
    if (!shown || !anchor) return null;
    const { face, text } = EMOTES[shown.emote];
    return (
      <p
        key={`${id}:${shown.key}`}
        className="emote-bubble"
        style={{ left: `clamp(6rem, ${anchor.x}%, 100% - 6rem)`, top: `${anchor.y}%` }}
      >
        <span aria-hidden="true">{face}</span>
        {text}
      </p>
    );
  });
}
