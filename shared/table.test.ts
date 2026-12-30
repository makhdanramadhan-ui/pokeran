import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateHand, shuffledDeck, type Card } from './cards.ts';
import { GAMES } from './games.ts';
import { holdemView } from './protocol.ts';
import {
  act,
  actOnTimeout,
  addPlayer,
  createTable,
  dealRunout,
  isReady,
  optionsFor,
  removePlayer,
  resumeRound,
  startNextHand,
  type Player,
  type Table,
} from './table.ts';

const hand = (text: string) => evaluateHand(text.split(' ') as Card[]);

function tableWith(...stacks: number[]): Table {
  const table = createTable();
  stacks.forEach((chips, index) => {
    const player = addPlayer(table, { id: `p${index}`, token: `t${index}`, name: `P${index}` });
    if (!player) return;
    player.chips = chips;
    player.inRound = true;
  });
  table.roundRunning = true;
  return table;
}

function player(table: Table, index: number): Player {
  const found = table.players.find((other) => other.id === `p${index}`);
  assert.ok(found);
  return found;
}

function onTurn(table: Table): Player {
  const found = table.players.find((other) => other.id === table.turnId);
  assert.ok(found);
  return found;
}

function rig(table: Table, holes: Record<number, string>, board: string): void {
  for (const [index, cards] of Object.entries(holes)) {
    player(table, Number(index)).cards = cards.split(' ') as Card[];
  }
  table.deck = (board.split(' ') as Card[]).toReversed();
}

function dealToResult(table: Table): void {
  while (table.phase === 'runout') dealRunout(table);
  assert.equal(table.phase, 'result');
}

const totalChips = (table: Table) =>
  table.players.reduce((sum, other) => sum + other.chips, 0);

test('hand categories are ordered and named', () => {
  const ordered = [
    'As Kd 9h 7c 5s 3d 2h',
    'As Ad 9h 7c 5s 3d 2h',
    'As Ad 9h 9c 5s 3d 2h',
    'As Ad Ah 9c 5s 3d 2h',
    'As 2d 3h 4c 5s Kd Kh',
    'As Js 9s 7s 2s Kd Kh',
    'As Ad Ah 9c 9s 3d 2h',
    'As Ad Ah Ac 9s 3d 2h',
    '5s 6s 7s 8s 9s Ad Ah',
    'Ts Js Qs Ks As Ad Ah',
  ].map(hand);
  assert.deepEqual(
    ordered.map(({ name }) => name),
    [
      'High Card', 'One Pair', 'Two Pair', 'Three of a Kind', 'Straight',
      'Flush', 'Full House', 'Four of a Kind', 'Straight Flush', 'Royal Flush',
    ],
  );
  ordered.slice(1).forEach((rank, index) => {
    assert.ok(rank.score > (ordered[index]?.score ?? Infinity));
  });
});

test('hand tiebreakers follow the best five cards', () => {
  assert.ok(hand('2s 3d 4h 5c 6s Kd Qh').score > hand('As 2d 3h 4c 5s Kd Qh').score);
  assert.ok(hand('As Ad Kh 7c 5s 3d 2h').score > hand('Ah Ac Qh 7c 5s 3d 2h').score);
  assert.equal(hand('As Ad Ks Kd Qh Qc 2h').score, hand('As Ad Ks Kd Qh 3c 2h').score);
  assert.equal(hand('As Ad Ah Ks Kd Kh 2c').name, 'Full House');
});

test('heads-up button posts the small blind and acts last after the flop', () => {
  const table = tableWith(1000, 1000);
  assert.ok(startNextHand(table, shuffledDeck()));
  const button = onTurn(table);
  assert.equal(button.seat, table.buttonSeat);
  assert.equal(button.bet, 10);
  assert.ok(act(table, button, { kind: 'call' }));
  assert.ok(act(table, onTurn(table), { kind: 'check' }));
  assert.equal(table.street, 'flop');
  assert.notEqual(onTurn(table), button);
});

test('big blind keeps the option to raise after limps', () => {
  const table = tableWith(1000, 1000, 1000);
  startNextHand(table, shuffledDeck());
  act(table, onTurn(table), { kind: 'call' });
  act(table, onTurn(table), { kind: 'call' });
  assert.equal(table.street, 'preflop');
  assert.deepEqual(optionsFor(table, onTurn(table)), { toCall: 0, raise: { min: 40, max: 1000 } });
});

test('side pots pay each all-in only what they covered', () => {
  const table = tableWith(100, 300, 1000);
  startNextHand(table, shuffledDeck());
  rig(table, { 0: 'As Ah', 1: 'Ks Kh', 2: 'Qs Qh' }, '2c 7d 9h Jc 3s');
  act(table, player(table, 0), { kind: 'raise', to: 100 });
  act(table, player(table, 1), { kind: 'raise', to: 300 });
  act(table, player(table, 2), { kind: 'raise', to: 1000 });
  act(table, player(table, 2), { kind: 'call' });
  dealToResult(table);
  assert.equal(player(table, 0).chips, 300);
  assert.equal(player(table, 1).chips, 400);
  assert.equal(player(table, 2).chips, 700);
});

test('split pots give the odd chip to the first winner left of the button', () => {
  const table = tableWith(1000, 1000, 1000);
  startNextHand(table, shuffledDeck());
  rig(table, { 0: 'As Kh', 1: '2s 3h', 2: 'Ad Kc' }, 'Qc Jd Th 4c 5s');
  act(table, player(table, 0), { kind: 'raise', to: 45 });
  act(table, player(table, 1), { kind: 'call' });
  act(table, player(table, 2), { kind: 'call' });
  while (table.phase === 'betting') act(table, onTurn(table), { kind: 'check' });
  assert.equal(player(table, 2).chips, 1023);
  assert.equal(player(table, 0).chips, 1022);
  assert.equal(totalChips(table), 3000);
});

test('a short all-in does not reopen raising for players who already acted', () => {
  const table = tableWith(1000, 1000, 130);
  startNextHand(table, shuffledDeck());
  act(table, player(table, 0), { kind: 'raise', to: 100 });
  act(table, player(table, 1), { kind: 'call' });
  act(table, player(table, 2), { kind: 'raise', to: 130 });
  assert.deepEqual(optionsFor(table, player(table, 0)), { toCall: 30, raise: null });
  assert.equal(act(table, player(table, 0), { kind: 'raise', to: 500 }), false);
});

test('illegal actions are refused without changing the table', () => {
  const table = tableWith(1000, 1000, 1000);
  startNextHand(table, shuffledDeck());
  const before = structuredClone(table);
  const current = onTurn(table);
  assert.equal(act(table, current, { kind: 'check' }), false);
  for (const to of [21, 39, 40.5, 1001, -5, Number.NaN]) {
    assert.equal(act(table, current, { kind: 'raise', to }), false);
  }
  assert.equal(act(table, player(table, 1), { kind: 'fold' }), false);
  assert.deepEqual(table, before);
});

test('everyone folding returns the uncalled bet and reveals only the winner', () => {
  const table = tableWith(1000, 1000);
  startNextHand(table, shuffledDeck());
  const raiser = onTurn(table);
  act(table, raiser, { kind: 'raise', to: 500 });
  const folder = onTurn(table);
  act(table, folder, { kind: 'fold' });
  assert.equal(raiser.chips, 1020);
  assert.deepEqual(table.winners, [{ playerId: raiser.id, amount: 40, hand: null }]);
  const seen = holdemView(table, folder, null).players.find(({ id }) => id === raiser.id);
  assert.deepEqual(seen?.cards, raiser.cards);
  const folded = holdemView(table, raiser, null).players.find(({ id }) => id === folder.id);
  assert.equal(folded?.cards, null);
});

test('views never expose the deck, tokens or live opponent cards', () => {
  const table = tableWith(1000, 1000, 1000);
  startNextHand(table, shuffledDeck());
  const you = player(table, 0);
  const serialized = JSON.stringify(holdemView(table, you, null));
  const hidden = [...table.deck, ...player(table, 1).cards, ...player(table, 2).cards];
  for (const secret of [...hidden, 't0', 't1', 't2']) {
    assert.ok(!serialized.includes(`"${secret}"`));
  }
});

test('leaving mid-hand folds, keeps the bet in the pot and frees the seat later', () => {
  const table = tableWith(1000, 1000, 1000);
  startNextHand(table, shuffledDeck());
  removePlayer(table, player(table, 1));
  assert.equal(onTurn(table).id, 'p0');
  act(table, player(table, 0), { kind: 'fold' });
  assert.equal(table.phase, 'result');
  assert.equal(player(table, 2).chips, 1010);
  assert.ok(startNextHand(table, shuffledDeck()));
  assert.equal(table.players.length, 2);
});

test('a timeout checks or folds, and the second one marks the player away', () => {
  const table = tableWith(1000, 1000);
  startNextHand(table, shuffledDeck());
  const slow = onTurn(table);
  actOnTimeout(table);
  assert.equal(slow.status, 'folded');
  assert.ok(isReady(slow));
  startNextHand(table, shuffledDeck());
  while (onTurn(table) !== slow) act(table, onTurn(table), { kind: 'call' });
  actOnTimeout(table);
  assert.equal(isReady(slow), false);
});

test('labels name the ranks and list the cards that make the hand', () => {
  const boardPair = hand('8s Js 2d 5s Kd 5h 3c');
  assert.deepEqual(boardPair.ranks, ['5']);
  assert.deepEqual(boardPair.cards, ['5s', '5h']);
  assert.deepEqual(hand('Ts Td 5c 5h As 2d 3c').ranks, ['T', '5']);
  assert.deepEqual(hand('Ks Qd 9c 7h 5s 3d 2c').ranks, ['K']);
  assert.deepEqual(hand('As 2d 3h 4c 5s Kd Qh').ranks, ['5']);
  assert.deepEqual(hand('As Ad Ah Ks Kd 3h 2c').cards, ['As', 'Ad', 'Ah', 'Ks', 'Kd']);
  assert.equal(hand('9h 8h 7h 6h 5h Ad Ac').cards.length, 5);
});

test('blinds larger than both stacks still resolve', () => {
  const table = tableWith(5, 5);
  startNextHand(table, shuffledDeck());
  dealToResult(table);
  assert.equal(totalChips(table), 10);
});

test('the last player with chips earns one point and a fresh round follows', () => {
  const table = tableWith(1000, 1000);
  startNextHand(table, shuffledDeck());
  rig(table, { 0: 'As Ah', 1: 'Ks Kh' }, '2c 7d 9h Jc 3s');
  act(table, onTurn(table), { kind: 'raise', to: 1000 });
  act(table, onTurn(table), { kind: 'call' });
  dealToResult(table);
  const latecomer = addPlayer(table, { id: 'p2', token: 't2', name: 'P2' });
  assert.equal(latecomer?.chips, 0);

  assert.equal(startNextHand(table, shuffledDeck()), false);
  assert.equal(table.phase, 'champion');
  assert.equal(table.championId, 'p0');
  assert.deepEqual(table.players.map(({ points }) => points), [1, 0, 0]);

  assert.ok(startNextHand(table, shuffledDeck()));
  assert.equal(table.roundNumber, 1);
  assert.deepEqual(table.players.map(({ chips, bet }) => chips + bet), [1000, 1000, 1000]);
  assert.deepEqual(table.players.map(({ points }) => points), [1, 0, 0]);
});

test('eliminated players are not dealt in while the round continues', () => {
  const table = tableWith(0, 1000, 1000);
  assert.ok(startNextHand(table, shuffledDeck()));
  assert.equal(player(table, 0).status, 'idle');
  assert.deepEqual(player(table, 0).cards, []);
  assert.equal(optionsFor(table, player(table, 0)), null);
});

test('an absent player is skipped, pays 100 chips per deal and rejoins the next one', () => {
  const table = tableWith(1000, 1000, 1000);
  const absent = player(table, 1);
  absent.disconnectedAt = 1;
  for (const expected of [900, 800]) {
    assert.ok(startNextHand(table, shuffledDeck()));
    assert.equal(absent.chips, expected);
    assert.equal(absent.status, 'idle');
    act(table, onTurn(table), { kind: 'fold' });
  }
  absent.disconnectedAt = null;
  assert.ok(startNextHand(table, shuffledDeck()));
  assert.equal(absent.status, 'active');
  assert.equal(absent.chips + absent.bet, 800);
});

test('a lone player waits for the absent one, who can come back or run out of chips', () => {
  const table = tableWith(1000, 1000);
  const absent = player(table, 1);
  absent.disconnectedAt = 1;
  assert.equal(startNextHand(table, shuffledDeck()), false);
  assert.equal(table.phase, 'waiting');
  assert.equal(absent.chips, 900);

  absent.disconnectedAt = null;
  resumeRound(table, absent, shuffledDeck());
  assert.equal(table.phase, 'betting');
  assert.equal(absent.chips + absent.bet, 900);

  act(table, onTurn(table), { kind: 'fold' });
  absent.disconnectedAt = 1;
  absent.chips = 250;
  let deals = 0;
  while (table.phase !== 'champion') {
    startNextHand(table, shuffledDeck());
    assert.ok(++deals <= 3);
  }
  assert.equal(deals, 3);
  assert.equal(table.championId, 'p0');
});

test('an eliminated player reconnecting does not trigger another penalty', () => {
  const table = tableWith(1000, 1000, 0);
  player(table, 1).disconnectedAt = 1;
  startNextHand(table, shuffledDeck());
  resumeRound(table, player(table, 2), shuffledDeck());
  assert.equal(player(table, 1).chips, 900);
  assert.equal(table.phase, 'waiting');
});

test('a round pauses instead of dealing while everyone is absent', () => {
  const table = tableWith(1000, 1000);
  for (const absent of table.players) absent.disconnectedAt = 1;
  assert.equal(startNextHand(table, shuffledDeck()), false);
  assert.equal(table.phase, 'lobby');
  assert.ok(table.roundRunning);
  assert.equal(totalChips(table), 2000);
});

test('the round goes to the remaining player when everyone else leaves', () => {
  const table = tableWith(1000, 1000);
  startNextHand(table, shuffledDeck());
  removePlayer(table, player(table, 1));
  startNextHand(table, shuffledDeck());
  assert.equal(table.championId, 'p0');
  assert.equal(startNextHand(table, shuffledDeck()), false);
  assert.equal(table.phase, 'lobby');
  assert.equal(player(table, 0).chips, 1000);
});

test('random play conserves chips and always finishes for every table size', () => {
  for (let size = 2; size <= GAMES.holdem.capacity; size++) {
    const table = tableWith(...Array.from({ length: size }, (_, index) => 100 + index * 170));
    const expected = totalChips(table);
    for (let round = 0; round < 300 && startNextHand(table, shuffledDeck()); round++) {
      let steps = 0;
      while (table.phase !== 'result') {
        assert.ok(++steps < 500);
        if (table.phase === 'runout') {
          dealRunout(table);
          continue;
        }
        const current = onTurn(table);
        const options = optionsFor(table, current);
        assert.ok(options);
        const roll = Math.random();
        if (options.raise && roll < 0.25) {
          const { min, max } = options.raise;
          const to = roll < 0.03 ? max : Math.min(max, min + Math.floor(Math.random() * 60));
          assert.ok(act(table, current, { kind: 'raise', to }));
        } else if (options.toCall === 0) assert.ok(act(table, current, { kind: 'check' }));
        else assert.ok(act(table, current, { kind: roll < 0.6 ? 'fold' : 'call' }));
      }
      assert.equal(totalChips(table), expected);
      assert.ok(table.players.every(({ chips }) => chips >= 0 && Number.isInteger(chips)));
    }
  }
});

test('a newcomer waits for the next hand, then replaces a living bot with capped chips', () => {
  for (const [botChips, expected] of [[1_800, 1_000], [340, 340]] as const) {
    const table = tableWith(1_000, 0, botChips);
    for (const index of [1, 2]) player(table, index).bot = 'easy';
    startNextHand(table, shuffledDeck());
    addPlayer(table, { id: 'friend', token: '', name: 'friend', takesBotSeat: true });
    act(table, onTurn(table), { kind: 'fold' });
    assert.equal(table.players.find(({ id }) => id === 'friend')?.status, 'idle');
    player(table, 2).chips = botChips;

    startNextHand(table, shuffledDeck());
    const friend = table.players.find(({ id }) => id === 'friend');
    assert.ok(friend);
    assert.equal(friend.status, 'active');
    assert.equal(friend.seat, 2);
    assert.equal(friend.chips + friend.bet, expected);
    assert.deepEqual(table.players.map(({ id }) => id), ['p0', 'p1', 'friend']);
  }
});
