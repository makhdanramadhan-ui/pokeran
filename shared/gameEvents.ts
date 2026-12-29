import type { TableView } from './protocol.ts';
import type { Move } from './table.ts';

export type GameEvent =
  | { type: 'deal'; cards: number }
  | { type: 'move'; playerId: string; move: Move; amount: number }
  | { type: 'board'; cards: number }
  | { type: 'yourTurn' }
  | { type: 'champion'; playerId: string }
  | OutcomeEvent;

export interface OutcomeEvent {
  type: 'allInWin' | 'win' | 'allInLose' | 'bankrupt';
  playerIds: string[];
}

function outcomeEvents(next: TableView): OutcomeEvent[] {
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

function droppedPlayers(previous: TableView, next: TableView): OutcomeEvent[] {
  const chipsBefore = new Map(previous.players.map(({ id, chips }) => [id, chips]));
  const playerIds = next.players
    .filter(({ id, chips, inRound, status }) => {
      const hadChips = (chipsBefore.get(id) ?? 0) > 0;
      return hadChips && inRound && chips === 0 && status === 'idle';
    })
    .map(({ id }) => id);
  return playerIds.length > 0 ? [{ type: 'bankrupt', playerIds }] : [];
}

export function detectEvents(previous: TableView, next: TableView): GameEvent[] {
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
