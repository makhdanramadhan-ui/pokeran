import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shuffledDeck, type Card } from './cards.ts';
import { detectEvents, type GameEvent } from './gameEvents.ts';
import { holdemView } from './protocol.ts';
import {
  act,
  addPlayer,
  createTable,
  dealRunout,
  startNextHand,
  type Action,
  type Player,
  type Table,
} from './table.ts';

class Recorder {
  readonly table: Table = createTable();
  private view;

  constructor(...stacks: number[]) {
    stacks.forEach((chips, index) => {
      const player = addPlayer(this.table, { id: `p${index}`, token: '', name: `P${index}` });
      if (player) Object.assign(player, { chips, inRound: true });
    });
    this.table.roundRunning = true;
    this.view = this.capture();
  }

  private capture() {
    return structuredClone(holdemView(this.table, this.player(0), null));
  }

  player(index: number): Player {
    return this.table.players[index] as Player;
  }

  after(change: () => void): GameEvent[] {
    change();
    const next = this.capture();
    const events = detectEvents(this.view, next);
    this.view = next;
    return events;
  }

  act(index: number, action: Action): GameEvent[] {
    return this.after(() => assert.ok(act(this.table, this.player(index), action)));
  }

  deal(holes: string[], board: string): GameEvent[] {
    return this.after(() => {
      startNextHand(this.table, shuffledDeck());
      holes.forEach((cards, index) => {
        this.player(index).cards = cards.split(' ') as Card[];
      });
      this.table.deck = (board.split(' ') as Card[]).toReversed();
    });
  }

  runOut(): GameEvent[] {
    const events: GameEvent[] = [];
    while (this.table.phase === 'runout') events.push(...this.after(() => dealRunout(this.table)));
    return events;
  }
}

const BOARD = '2c 7d 9h Jc 3s';

test('a new hand deals two cards each and announces your turn once', () => {
  const game = new Recorder(1000, 1000);
  assert.deepEqual(game.deal(['As Ah', 'Ks Kh'], BOARD), [
    { type: 'deal', cards: 4 },
    { type: 'yourTurn' },
  ]);
  assert.deepEqual(game.after(() => undefined), []);
});

test('an all-in showdown reports the shout, one board event per street and both outcomes', () => {
  const game = new Recorder(1000, 1000);
  game.deal(['As Ah', 'Ks Kh'], BOARD);
  assert.deepEqual(game.act(0, { kind: 'raise', to: 1000 }), [
    { type: 'move', playerId: 'p0', move: 'allin', amount: 1000 },
  ]);
  assert.deepEqual(game.act(1, { kind: 'call' }), [
    { type: 'move', playerId: 'p1', move: 'allin', amount: 1000 },
  ]);
  assert.deepEqual(game.runOut(), [
    { type: 'board', cards: 3 },
    { type: 'board', cards: 1 },
    { type: 'board', cards: 1 },
    { type: 'allInWin', playerIds: ['p0'] },
    { type: 'allInLose', playerIds: ['p1'] },
  ]);
  assert.deepEqual(game.after(() => startNextHand(game.table, shuffledDeck())), [
    { type: 'champion', playerIds: ['p0'] },
  ]);
});

test('a bigger stack that loses its all-in is still teased', () => {
  const game = new Recorder(1500, 1000);
  game.deal(['Ks Kh', 'As Ah'], BOARD);
  game.act(0, { kind: 'raise', to: 1500 });
  game.act(1, { kind: 'call' });
  assert.deepEqual(game.runOut().at(-1), { type: 'allInLose', playerIds: ['p0'] });
  assert.equal(game.player(0).chips, 500);
});

test('losing the last chips to a blind is a bankruptcy, not an all-in loss', () => {
  const game = new Recorder(1000, 20);
  game.deal(['As Ah', 'Ks Kh'], BOARD);
  const events = [...game.act(0, { kind: 'call' }), ...game.runOut()];
  assert.deepEqual(events.at(-1), { type: 'bankrupt', playerIds: ['p1'] });
  assert.ok(!events.some((event) => event.type === 'allInLose'));
});

test('winning by folds is a plain win', () => {
  const game = new Recorder(1000, 1000);
  game.deal(['As Ah', 'Ks Kh'], BOARD);
  assert.deepEqual(game.act(0, { kind: 'fold' }), [
    { type: 'move', playerId: 'p0', move: 'fold', amount: 10 },
    { type: 'win', playerIds: ['p1'] },
  ]);
});
