import type { GameEvent } from '../shared/gameEvents.ts';
import { ANSWER_MS, BANNER_MS, SHOWDOWN_PAUSE_MS } from './timing.ts';

export interface ScheduledEvent {
  event: GameEvent;
  delayMs: number;
}

function hasBanner(event: GameEvent): boolean {
  switch (event.type) {
    case 'move':
      return event.move === 'allin';
    case 'bomb':
    case 'answer':
    case 'set':
    case 'allInWin':
    case 'allInLose':
    case 'bankrupt':
      return true;
    default:
      return false;
  }
}

export function scheduleEvents(events: GameEvent[]): ScheduledEvent[] {
  let outcomeDelay = SHOWDOWN_PAUSE_MS;
  let bannerDelay = 0;
  return events.map((event) => {
    if (event.type === 'champion' || event.type === 'set') {
      const delayMs = bannerDelay;
      if (event.type === 'set') bannerDelay += BANNER_MS;
      return { event, delayMs };
    }
    if (!('playerIds' in event)) {
      if (event.type === 'bomb') bannerDelay += BANNER_MS;
      if (event.type === 'answer') bannerDelay += ANSWER_MS;
      return { event, delayMs: 0 };
    }
    const delayMs = outcomeDelay;
    if (hasBanner(event)) outcomeDelay += BANNER_MS;
    return { event, delayMs };
  });
}
