import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_SETUPS, parseGameSetup } from './settings.ts';
import { addPlayer, createTable, startNextHand } from './table.ts';
import { shuffledDeck } from './cards.ts';

test('default settings are valid', () => {
  for (const { game, settings } of Object.values(DEFAULT_SETUPS)) {
    assert.deepEqual(parseGameSetup(game, settings), { game, settings });
  }
});

test('settings outside the limits are refused', () => {
  const refused: [string, Record<string, unknown>][] = [
    ['holdem', { turnSeconds: 0, startingChips: 1_000, playerLimit: 10 }],
    ['holdem', { turnSeconds: 21, startingChips: 1_000, playerLimit: 10 }],
    ['holdem', { turnSeconds: 1.5, startingChips: 1_000, playerLimit: 10 }],
    ['holdem', { turnSeconds: 10, startingChips: 499, playerLimit: 10 }],
    ['holdem', { turnSeconds: 10, startingChips: 10_500, playerLimit: 10 }],
    ['holdem', { turnSeconds: 10, startingChips: 1_000, playerLimit: 1 }],
    ['holdem', { turnSeconds: 10, startingChips: 1_000, playerLimit: 11 }],
    ['honesty', { turnSeconds: 10, handSize: null, playerLimit: 2 }],
    ['banting', { turnSeconds: 10, handSize: 14, starter: 'lowest' }],
    ['honesty', { turnSeconds: 10, handSize: 6, playerLimit: 10 }],
    ['unknown', { turnSeconds: 10 }],
  ];
  for (const [game, settings] of refused) assert.equal(parseGameSetup(game, settings), null);
  assert.ok(parseGameSetup('holdem', { turnSeconds: 1, startingChips: 500, playerLimit: 2 }));
  assert.ok(parseGameSetup('holdem', { turnSeconds: 20, startingChips: 10_000, playerLimit: 10 }));
});

test('every round starts with the chosen chips', () => {
  const table = createTable({ turnSeconds: 5, startingChips: 4_500, playerLimit: 10 });
  for (const id of ['a', 'b']) addPlayer(table, { id, token: id, name: id });
  startNextHand(table, shuffledDeck());
  const total = table.players.reduce((sum, { chips, committed }) => sum + chips + committed, 0);
  assert.equal(total, 9_000);
});
