import { useEffect, useState } from 'react';
import { EMOTES, type EmoteId } from '../../shared/emotes.ts';
import { rankText } from '../../shared/cards.ts';
import type { GameEvent } from '../../shared/gameEvents.ts';
import type { RoomView, SeatView } from '../../shared/protocol.ts';
import { announce, announceEmote } from '../audio/announcer.ts';
import { gameAudio } from '../audio/gameAudio.ts';
import { scheduleEvents } from '../eventSchedule.ts';
import { messages } from '../i18n/language.ts';
import { playerName, playerNames, playerObject } from '../players.ts';
import type { RoomConnection } from '../roomConnection.ts';
import type { SceneLayout } from '../scene/CasinoScene.ts';
import { clockwiseFromYou } from '../scene/layout.ts';
import { BANNER_MS, CHAT_BUBBLE_MS, EMOTE_MS } from '../timing.ts';

interface Banner {
  key: string;
  tone: 'allin' | 'win' | 'lose' | 'bomb';
  title: string;
  detail: string;
}

function bannerFor(event: GameEvent, view: RoomView): Omit<Banner, 'key'> | null {
  const { effects } = messages();
  switch (event.type) {
    case 'move': {
      if (event.move !== 'allin') return null;
      const [title, detail] = effects.allIn;
      return { tone: 'allin', title, detail: detail(playerName(view, event.playerId)) };
    }
    case 'bomb': {
      const [title, detail] = effects.bomb;
      const attacker = playerObject(view, event.playerId);
      return {
        tone: 'bomb',
        title,
        detail: event.victimId
          ? detail(playerName(view, event.victimId), playerName(view, event.playerId))
          : effects.bombFrom(attacker),
      };
    }
    case 'set': {
      const [title, detail] = effects.set;
      const name = playerName(view, event.playerId);
      return { tone: 'allin', title, detail: detail(name, rankText(event.rank)) };
    }
    case 'allInWin': {
      const [title, detail] = effects.allInWin;
      return { tone: 'win', title, detail: detail(playerNames(view, event.playerIds)) };
    }
    case 'allInLose':
    case 'bankrupt': {
      const [title, detail] = effects[event.type];
      return { tone: 'lose', title, detail: detail(playerNames(view, event.playerIds)) };
    }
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

interface SpeechBubblesProps {
  connection: RoomConnection;
  view: RoomView;
  layout: SceneLayout;
}

interface SpeechBubble {
  key: number;
  emote: EmoteId | null;
  text: string;
}

export function SpeechBubbles({ connection, view, layout }: SpeechBubblesProps) {
  const [bubbles, setBubbles] = useState<ReadonlyMap<string, SpeechBubble>>(new Map());

  useEffect(() => {
    const timers = new Set<number>();

    function show(playerId: string, emote: EmoteId | null, text: string) {
      const key = performance.now();
      setBubbles((current) => new Map(current).set(playerId, { key, emote, text }));
      const hide = () =>
        setBubbles((current) => {
          if (current.get(playerId)?.key !== key) return current;
          const remaining = new Map(current);
          remaining.delete(playerId);
          return remaining;
        });
      timers.add(window.setTimeout(hide, emote ? EMOTE_MS : CHAT_BUBBLE_MS));
    }

    const unsubscribe = connection.onEvent((event) => {
      if (event.type === 'emote') {
        announceEmote(event.emote);
        show(event.playerId, event.emote, messages().emotes[event.emote]);
      } else if (event.type === 'chat') {
        gameAudio.play('uiPopup');
        show(event.message.playerId, null, event.message.text);
      }
    });
    return () => {
      unsubscribe();
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [connection]);

  return clockwiseFromYou<SeatView>(view).map(({ id }, index) => {
    const bubble = bubbles.get(id);
    const anchor = layout.seats[index];
    if (!bubble || !anchor) return null;
    return (
      <p
        key={`${id}:${bubble.key}`}
        className={`speech-bubble ${bubble.emote ? '' : 'chat-bubble'}`}
        style={{ left: `clamp(6rem, ${anchor.x}%, 100% - 6rem)`, top: `${anchor.y}%` }}
      >
        {bubble.emote && <span aria-hidden="true">{EMOTES[bubble.emote]}</span>}
        <span className="speech-text">{bubble.text}</span>
      </p>
    );
  });
}
