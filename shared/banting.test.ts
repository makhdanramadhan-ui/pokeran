import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addBantingPlayer,
  beats,
  canAnswer,
  classify,
  createBantingTable,
  isStillIn,
  pass,
  playCards,
  playOnTimeout,
  removeBantingPlayer,
  startBantingRound,
  suggestPlay,
  type BantingPlayer,
  type BantingTable,
  type Play,
} from './banting.ts';
import { shuffledDeck, type Card } from './cards.ts';
import { detectEvents } from './gameEvents.ts';
import { bantingView } from './protocol.ts';

const cards = (text: string) => text.split(' ') as Card[];

function play(text: string): Play {
  const result = classify(cards(text));
  assert.ok(result, `${text} should be a valid play`);
  return result;
}

const canBeat = (attack: string, target: string) => beats(play(attack), play(target));

function tableWith(...hands: string[]): BantingTable {
  const table = createBantingTable();
  for (const index of [0, 1, 2, 3]) {
    addBantingPlayer(table, { id: `p${index}`, token: '', name: `P${index}` });
  }
  startBantingRound(table, shuffledDeck());
  for (const extra of table.players.slice(hands.length)) removeBantingPlayer(table, extra);
  hands.forEach((hand, index) => {
    seat(table, index).hand = cards(hand);
  });
  table.turnId = 'p0';
  table.mustInclude = null;
  return table;
}

function seat(table: BantingTable, index: number): BantingPlayer {
  const player = table.players.find(({ id }) => id === `p${index}`);
  assert.ok(player);
  return player;
}

test('two is the highest rank and spades the highest suit', () => {
  assert.ok(canBeat('2d', 'As'));
  assert.ok(canBeat('As', 'Ah'));
  assert.ok(canBeat('Ac', 'Ad'));
  assert.ok(!canBeat('3s', '4d'));
  assert.ok(canBeat('5s 5d', '5h 5c'));
  assert.ok(!canBeat('Ks Kd', '4s'));
});

test('five-card plays rank straight, flush, full house, bomb, straight flush', () => {
  const ordered = [
    '3d 4c 5h 6s 7d',
    '3d 5d 8d 9d Kd',
    '3d 3c 3h 4s 4d',
    '5d 5c 5h 5s 3d',
    '4h 5h 6h 7h 8h',
  ];
  assert.deepEqual(
    ordered.map((text) => play(text).kind),
    ['straight', 'flush', 'fullHouse', 'bomb', 'straightFlush'],
  );
  ordered.slice(1).forEach((text, index) => {
    assert.ok(canBeat(text, ordered[index] as string));
    assert.ok(!canBeat(ordered[index] as string, text));
  });
  assert.ok(canBeat('Td Jc Qh Ks Ad', '9d Tc Jh Qs Kd'));
});

test('invalid groups are refused, including straights that use a two', () => {
  for (const text of ['3d 4d', '3d 3c 4h', '3d 3c 4h 4s', '3d 4c 5h 6s 8d', 'Jd Qc Kh As 2d', 'Ad 2c 3h 4s 5d']) {
    assert.equal(classify(cards(text)), null, text);
  }
});

test('only four of a kind slaughters twos, with or without a kicker', () => {
  assert.ok(canBeat('3d 3c 3h 3s', '2s'));
  assert.ok(canBeat('3d 3c 3h 3s 4d', '2s 2h'));
  assert.ok(!canBeat('4h 5h 6h 7h 8h', '2s'));
  assert.ok(!canBeat('3d 3c 3h 3s', 'As'));
  assert.ok(canBeat('4d 4c 4h 4s', '3d 3c 3h 3s 9d'));
});

test('a bombed two eliminates its player and the round continues', () => {
  const table = tableWith('2s 9d', '3d 3c 3h 3s 8d', '4d 6c');
  assert.ok(playCards(table, seat(table, 0), cards('2s')));
  assert.ok(playCards(table, seat(table, 1), cards('3d 3c 3h 3s')));
  assert.equal(seat(table, 0).status, 'out');
  assert.equal(table.lastEvent?.victimId, 'p0');
  assert.equal(table.phase, 'playing');
  assert.equal(table.turnId, 'p2');
  pass(table, seat(table, 2));
  assert.equal(table.turnId, 'p1');
  assert.equal(table.pile, null);
  playCards(table, seat(table, 1), cards('8d'));
  assert.equal(table.championId, 'p1');
  assert.equal(seat(table, 1).points, 1);
});

test('with two players left a bomb on a two wins the round immediately', () => {
  const table = tableWith('2s 9d', '3d 3c 3h 3s 8d');
  playCards(table, seat(table, 0), cards('2s'));
  playCards(table, seat(table, 1), cards('3d 3c 3h 3s'));
  assert.equal(table.phase, 'champion');
  assert.equal(table.championId, 'p1');
});

test('passing sits out the trick and the last player to play leads again', () => {
  const table = tableWith('5d 9d 9c', '6d 7d', '8d Td');
  playCards(table, seat(table, 0), cards('5d'));
  pass(table, seat(table, 1));
  playCards(table, seat(table, 2), cards('8d'));
  assert.equal(table.turnId, 'p0');
  playCards(table, seat(table, 0), cards('9d'));
  assert.equal(table.turnId, 'p2');
  pass(table, seat(table, 2));
  assert.equal(table.turnId, 'p0');
  assert.equal(table.pile, null);
  assert.equal(seat(table, 1).status, 'playing');
  assert.equal(pass(table, seat(table, 0)), false);
});

test('illegal plays leave the table untouched', () => {
  const table = tableWith('5d 9d', '4d Kd', '8d Td');
  playCards(table, seat(table, 0), cards('5d'));
  const before = structuredClone(table);
  assert.equal(playCards(table, seat(table, 1), cards('4d')), false);
  assert.equal(playCards(table, seat(table, 1), cards('As')), false);
  assert.equal(playCards(table, seat(table, 1), cards('Kd Kd')), false);
  assert.equal(playCards(table, seat(table, 1), []), false);
  assert.equal(playCards(table, seat(table, 2), cards('8d')), false);
  assert.deepEqual(table, before);
});

test('the lowest dealt card starts and must be part of the first play', () => {
  const table = createBantingTable();
  for (const index of [0, 1, 2, 3]) {
    addBantingPlayer(table, { id: `p${index}`, token: '', name: '' });
  }
  startBantingRound(table, shuffledDeck());
  assert.equal(table.mustInclude, '3d');
  const starter = table.players.find(({ id }) => id === table.turnId) as BantingPlayer;
  assert.equal(playCards(table, starter, [starter.hand[1] as Card]), false);
  assert.ok(playCards(table, starter, ['3d']));
});

test('leaving keeps the round going and the last one standing wins', () => {
  const table = tableWith('5d 9d', '6d Kd', '8d Td');
  playCards(table, seat(table, 0), cards('5d'));
  removeBantingPlayer(table, seat(table, 1));
  assert.equal(table.turnId, 'p2');
  removeBantingPlayer(table, seat(table, 2));
  assert.equal(table.championId, 'p0');
});

test('timeouts pass or lead the lowest card, then mark the player away', () => {
  const table = tableWith('5d 9d Jd', '6d Kd 7s');
  playOnTimeout(table);
  assert.deepEqual(seat(table, 0).hand, cards('9d Jd'));
  playOnTimeout(table);
  assert.equal(seat(table, 1).hand.length, 3);
  assert.equal(table.turnId, 'p0');
  playOnTimeout(table);
  assert.equal(seat(table, 0).away, true);
});

test('suggested play always finishes rounds and conserves the deck', () => {
  const table = createBantingTable();
  for (let index = 0; index < 4; index++) {
    addBantingPlayer(table, { id: `p${index}`, token: '', name: '' });
  }
  for (let round = 1; round <= 12; round++) {
    assert.ok(startBantingRound(table, shuffledDeck()));
    const dealt = table.players.flatMap(({ hand }) => hand);
    assert.equal(new Set(dealt).size, 4 * 13);
    let turns = 0;
    while (table.phase === 'playing') {
      assert.ok(++turns < 400);
      const player = table.players.find(({ id }) => id === table.turnId) as BantingPlayer;
      assert.ok(isStillIn(player));
      const suggestion = suggestPlay(player.hand, table.pile?.play ?? null, table.mustInclude);
      if (suggestion) assert.ok(playCards(table, player, suggestion));
      else assert.ok(pass(table, player));
    }
    assert.equal(table.players.reduce((sum, { points }) => sum + points, 0), round);
  }
});

test('opponents only see how many cards a player holds until the round ends', () => {
  const table = tableWith('5d 9d', '6d');
  const hidden = bantingView(table, seat(table, 1), null).players[0];
  assert.equal(hidden?.cards, null);
  assert.equal(hidden?.cardCount, 2);
  playCards(table, seat(table, 0), cards('5d'));
  playCards(table, seat(table, 1), cards('6d'));
  assert.deepEqual(bantingView(table, seat(table, 1), null).players[0]?.cards, cards('9d'));
});

test('a bomb on a two is announced with its victim', () => {
  const table = tableWith('2s 9d', '3d 3c 3h 3s 8d', '4d 6c');
  playCards(table, seat(table, 0), cards('2s'));
  const before = bantingView(table, seat(table, 1), null);
  playCards(table, seat(table, 1), cards('3d 3c 3h 3s'));
  const events = detectEvents(before, bantingView(table, seat(table, 1), null));
  assert.deepEqual(events, [{ type: 'bomb', playerId: 'p1', victimId: 'p0' }]);
});

test('the table settings decide the hand size and who starts', () => {
  const table = createBantingTable({ turnSeconds: 5, handSize: 7, starter: 'champion' });
  for (const id of ['a', 'b', 'c', 'd']) addBantingPlayer(table, { id, token: id, name: id });
  startBantingRound(table, shuffledDeck());
  assert.deepEqual(table.players.map(({ hand }) => hand.length), [7, 7, 7, 7]);
  assert.ok(table.mustInclude);

  table.phase = 'champion';
  table.championId = 'b';
  startBantingRound(table, shuffledDeck());
  assert.equal(table.turnId, 'b');
  assert.equal(table.mustInclude, null);
});

test('a round needs exactly four seats, and absent players are still dealt in', () => {
  const table = createBantingTable();
  for (const id of ['a', 'b', 'c']) addBantingPlayer(table, { id, token: id, name: id });
  assert.equal(startBantingRound(table, shuffledDeck()), false);
  const last = addBantingPlayer(table, { id: 'd', token: 'd', name: 'd' });
  assert.ok(last);
  last.disconnectedAt = 1;
  assert.ok(startBantingRound(table, shuffledDeck()));
  assert.equal(last.hand.length, 13);
});

test('suits rank diamonds, hearts, clubs, spades', () => {
  assert.ok(canBeat('Ah', 'Ad'));
  assert.ok(canBeat('Ac', 'Ah'));
  assert.ok(canBeat('As', 'Ac'));
  assert.ok(!canBeat('Ah', 'Ac'));
});

test('an unbeaten card wins the trick and its player leads with anything', () => {
  const table = tableWith('Ks 4d', 'Ac 5d 6d 7d', '9d Ah', 'Td Jd');
  assert.ok(playCards(table, seat(table, 0), cards('Ks')));
  assert.ok(playCards(table, seat(table, 1), cards('Ac')));
  for (const index of [2, 3, 0]) {
    assert.equal(table.turnId, `p${index}`);
    assert.equal(canAnswer(table, seat(table, index)), false);
    assert.ok(pass(table, seat(table, index)));
  }
  assert.equal(table.turnId, 'p1');
  assert.equal(table.pile, null);
  assert.ok(playCards(table, seat(table, 1), cards('5d')));
});

test('an answer must use as many cards as the lead', () => {
  assert.ok(!canBeat('5d 5h 5c', '3d 3h'));
  assert.ok(!canBeat('5d 5h 5c 5s', '3d 3h'));
  assert.ok(!canBeat('9d 9h', '3d 3h 3c'));
  assert.ok(canBeat('5d 5h', '3d 3h'));
});

test('a newcomer waits until the trick ends, then continues with the cards of a bot', () => {
  const table = tableWith('5d 9d', '6d Kd', '8d Td');
  seat(table, 1).bot = 'easy';
  addBantingPlayer(table, { id: 'friend', token: '', name: 'friend', takesBotSeat: true });
  const isWaiting = () => table.players.some(({ takesBotSeat }) => takesBotSeat);
  playCards(table, seat(table, 0), cards('5d'));
  playCards(table, seat(table, 1), cards('Kd'));
  pass(table, seat(table, 2));
  assert.ok(isWaiting());
  pass(table, seat(table, 0));
  assert.equal(isWaiting(), false);
  assert.equal(table.turnId, 'friend');
  const friend = table.players.find(({ id }) => id === 'friend') as BantingPlayer;
  assert.deepEqual(friend.hand, cards('6d'));
  assert.ok(playCards(table, friend, cards('6d')));
  assert.equal(table.championId, 'friend');
});
