import type { GameEvent } from '../shared/gameEvents.ts';
import { BANNER_MS, SHOWDOWN_PAUSE_MS } from './timing.ts';

export interface ScheduledEvent {
  event: GameEvent;
  delayMs: number;
}

function hasBanner(event: GameEvent): boolean {
  switch (event.type) {
    case 'move':
      return event.move === 'allin';
    case 'bomb':
    case 'allInWin':
    case 'allInLose':
    case 'bankrupt':
      return true;
    default:
      return false;
  }
}

export function scheduleEvents(events: GameEvent[]): ScheduledEvent[] {
  const hasBomb = events.some(({ type }) => type === 'bomb');
  let outcomeDelay = SHOWDOWN_PAUSE_MS;
  return events.map((event) => {
    if (event.type === 'champion' && hasBomb) return { event, delayMs: BANNER_MS };
    if (!('playerIds' in event)) return { event, delayMs: 0 };
    const delayMs = outcomeDelay;
    if (hasBanner(event)) outcomeDelay += BANNER_MS;
    return { event, delayMs };
  });
}
