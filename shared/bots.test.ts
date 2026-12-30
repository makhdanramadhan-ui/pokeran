import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addBantingPlayer,
  createBantingTable,
  pass,
  playCards,
  removeBantingPlayer,
  startBantingRound,
} from './banting.ts';
import { chooseBantingPlay } from './bantingBot.ts';
import { shuffledDeck, type Card } from './cards.ts';
import { DIFFICULTIES, type Difficulty } from './difficulty.ts';
import { chooseHoldemAction, estimateEquity } from './holdemBot.ts';
import { act, addPlayer, createTable, dealRunout, startNextHand } from './table.ts';

const LEVELS = Object.keys(DIFFICULTIES) as Difficulty[];
const cards = (text: string) => text.split(' ') as Card[];

for (const difficulty of LEVELS) {
  test(`${difficulty} bots only make legal hold'em moves until a round is won`, () => {
    const table = createTable();
    for (const id of ['a', 'b', 'c']) addPlayer(table, { id, token: '', name: id });
    let steps = 0;
    while (table.phase !== 'champion') {
      assert.ok(++steps < 20_000);
      const player = table.players.find(({ id }) => id === table.turnId);
      if (table.phase === 'betting' && player) {
        const action = chooseHoldemAction(table, player, difficulty);
        assert.ok(action && act(table, player, action));
      } else if (table.phase === 'runout') dealRunout(table);
      else startNextHand(table, shuffledDeck());
    }
  });

  test(`${difficulty} bots only make legal capsa plays until a round is won`, () => {
    const table = createBantingTable();
    for (const id of ['a', 'b', 'c', 'd']) addBantingPlayer(table, { id, token: '', name: id });
    startBantingRound(table, shuffledDeck());
    let turns = 0;
    while (table.phase === 'playing') {
      assert.ok(++turns < 400);
      const player = table.players.find(({ id }) => id === table.turnId);
      assert.ok(player);
      const selection = chooseBantingPlay(table, player, difficulty);
      assert.ok(selection ? playCards(table, player, selection) : pass(table, player));
    }
  });
}

test('equity separates strong, weak, and unbeatable hands', () => {
  assert.ok(estimateEquity(cards('As Ah'), [], 1, 800) > 0.75);
  assert.ok(estimateEquity(cards('7s 2h'), [], 1, 800) < 0.45);
  assert.equal(estimateEquity(cards('As Ks'), cards('Qs Js Ts 2h 2d'), 3, 50), 1);
});

test('hard capsa bots slaughter a two whenever they hold a bomb', () => {
  const table = createBantingTable();
  for (const id of ['a', 'b', 'c', 'd']) addBantingPlayer(table, { id, token: '', name: id });
  startBantingRound(table, shuffledDeck());
  const [victim, bomber, ...others] = table.players;
  for (const other of others) removeBantingPlayer(table, other);
  assert.ok(victim && bomber);
  victim.hand = cards('2s 9d');
  bomber.hand = cards('5d 5c 5h 5s 7d 8c');
  table.turnId = victim.id;
  table.mustInclude = null;
  playCards(table, victim, cards('2s'));
  const selection = chooseBantingPlay(table, bomber, 'hard');
  assert.ok(selection && playCards(table, bomber, selection));
  assert.equal(table.championId, bomber.id);
});

test('the round ends for the chip leader once every human is out', () => {
  const table = createTable();
  addPlayer(table, { id: 'human', token: '', name: 'human' });
  addPlayer(table, { id: 'x', token: '', name: 'x', bot: 'easy' });
  addPlayer(table, { id: 'y', token: '', name: 'y', bot: 'easy' });
  startNextHand(table, shuffledDeck());
  const [human, x, y] = table.players;
  assert.ok(human && x && y);
  table.phase = 'result';
  human.chips = 0;
  x.chips = 1000;
  y.chips = 2000;
  startNextHand(table, shuffledDeck());
  assert.equal(table.championId, 'y');
  assert.equal(y.points, 1);
});
