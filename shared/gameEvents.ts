import type { BantingView, HoldemView, RoomView } from './protocol.ts';
import type { Move } from './table.ts';

const VISIBLE_DEAL_CARDS = 20;

export type GameEvent =
  | { type: 'deal'; cards: number }
  | { type: 'move'; playerId: string; move: Move; amount: number }
  | { type: 'board'; cards: number }
  | { type: 'play'; playerId: string; cards: number }
  | { type: 'pass'; playerId: string }
  | { type: 'bomb'; playerId: string; victimId: string | null }
  | { type: 'yourTurn' }
  | { type: 'champion'; playerId: string }
  | OutcomeEvent;

export interface OutcomeEvent {
  type: 'allInWin' | 'win' | 'allInLose' | 'bankrupt';
  playerIds: string[];
}

function outcomeEvents(next: HoldemView): OutcomeEvent[] {
  const winners = new Set(next.winners.map(({ playerId }) => playerId));
  const groups: Record<OutcomeEvent['type'], string[]> = {
    allInWin: [],
    win: [],
    allInLose: [],
    bankrupt: [],
  };
  for (const { id, status, wentAllIn, chips } of next.players) {
    if (status === 'idle') continue;
    if (winners.has(id)) groups[wentAllIn ? 'allInWin' : 'win'].push(id);
    else if (wentAllIn) groups.allInLose.push(id);
    else if (chips === 0) groups.bankrupt.push(id);
  }
  return Object.entries(groups)
    .filter(([, playerIds]) => playerIds.length > 0)
    .map(([type, playerIds]) => ({ type: type as OutcomeEvent['type'], playerIds }));
}

function droppedPlayers(previous: HoldemView, next: HoldemView): OutcomeEvent[] {
  const chipsBefore = new Map(previous.players.map(({ id, chips }) => [id, chips]));
  const playerIds = next.players
    .filter(({ id, chips, inRound, status }) => {
      const hadChips = (chipsBefore.get(id) ?? 0) > 0;
      return hadChips && inRound && chips === 0 && status === 'idle';
    })
    .map(({ id }) => id);
  return playerIds.length > 0 ? [{ type: 'bankrupt', playerIds }] : [];
}

function holdemEvents(previous: HoldemView, next: HoldemView): GameEvent[] {
  const events: GameEvent[] = [];
  const isNewHand = next.handNumber !== previous.handNumber;

  const move = next.lastEvent;
  if (move && move.sequence !== previous.lastEvent?.sequence) {
    const { playerId, move: kind, amount } = move;
    events.push({ type: 'move', playerId, move: kind, amount });
  }
  if (isNewHand || (next.phase === 'champion' && previous.phase !== 'champion')) {
    if (next.roundNumber === previous.roundNumber) events.push(...droppedPlayers(previous, next));
  }
  if (isNewHand) {
    const dealt = next.players.filter((player) => player.status !== 'idle').length;
    events.push({ type: 'deal', cards: dealt * 2 });
  }
  const boardBefore = isNewHand ? 0 : previous.board.length;
  if (next.board.length > boardBefore) {
    events.push({ type: 'board', cards: next.board.length - boardBefore });
  }
  if (next.phase === 'result' && (isNewHand || previous.phase !== 'result')) {
    events.push(...outcomeEvents(next));
  }
  if (next.phase === 'champion' && previous.phase !== 'champion' && next.championId) {
    events.push({ type: 'champion', playerId: next.championId });
  }
  if (next.turnId === next.youId && (isNewHand || previous.turnId !== next.turnId)) {
    events.push({ type: 'yourTurn' });
  }
  return events;
}

function bantingEvents(previous: BantingView, next: BantingView): GameEvent[] {
  const events: GameEvent[] = [];
  const isNewRound = next.roundNumber !== previous.roundNumber;
  const move = next.lastEvent;
  if (move && move.sequence !== previous.lastEvent?.sequence) {
    const { playerId, victimId } = move;
    if (move.kind === 'bomb') events.push({ type: 'bomb', playerId, victimId });
    else if (move.kind === 'play') {
      events.push({ type: 'play', playerId, cards: next.pile?.play.cards.length ?? 1 });
    } else events.push({ type: 'pass', playerId });
  }
  if (isNewRound) events.push({ type: 'deal', cards: VISIBLE_DEAL_CARDS });
  if (next.phase === 'champion' && previous.phase !== 'champion' && next.championId) {
    events.push({ type: 'champion', playerId: next.championId });
  }
  if (next.turnId === next.youId && (isNewRound || previous.turnId !== next.turnId)) {
    events.push({ type: 'yourTurn' });
  }
  return events;
}

export function detectEvents(previous: RoomView, next: RoomView): GameEvent[] {
  if (previous.game === 'holdem' && next.game === 'holdem') return holdemEvents(previous, next);
  if (previous.game === 'banting' && next.game === 'banting') return bantingEvents(previous, next);
  return [];
}
