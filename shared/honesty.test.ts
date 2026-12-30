import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shuffledDeck, type Card } from './cards.ts';
import { DIFFICULTIES, type Difficulty } from './difficulty.ts';
import {
  addHonestyPlayer,
  answerQuestion,
  ask as startAsking,
  askableCards,
  askOnTimeout,
  createHonestyTable,
  handSizeFor,
  removeHonestyPlayer,
  startHonestyRound,
  type HonestyPlayer,
  type HonestyTable,
} from './honesty.ts';
import { chooseQuestion } from './honestyBot.ts';

function ask(table: HonestyTable, player: HonestyPlayer, targetId: string, card: Card): boolean {
  const isAsked = startAsking(table, player, targetId, card);
  if (isAsked) answerQuestion(table);
  return isAsked;
}

const cards = (text: string) => text.split(' ').filter(Boolean) as Card[];

function newTable(size: number): HonestyTable {
  const table = createHonestyTable();
  for (let index = 0; index < size; index++) {
    addHonestyPlayer(table, { id: `p${index}`, token: '', name: `P${index}` });
  }
  return table;
}

function tableWith(deck: string, ...hands: string[]): HonestyTable {
  const table = newTable(hands.length);
  startHonestyRound(table, shuffledDeck());
  hands.forEach((hand, index) => {
    seat(table, index).hand = cards(hand);
    seat(table, index).sets = [];
  });
  table.deck = cards(deck);
  table.turnId = 'p0';
  return table;
}

function seat(table: HonestyTable, index: number): HonestyPlayer {
  const player = table.players.find(({ id }) => id === `p${index}`);
  assert.ok(player);
  return player;
}

const allCards = (table: HonestyTable) => [
  ...table.deck,
  ...table.players.flatMap(({ hand }) => hand),
  ...table.players.flatMap(({ sets }) => sets.flatMap((rank) => askableCards([`${rank}s`]))),
];

test('hand size follows the number of players', () => {
  const sizes = [3, 4, 5, 6, 7, 8, 9, 10];
  assert.deepEqual(sizes.map((size) => handSizeFor(size, null)), [5, 5, 5, 4, 3, 3, 3, 3]);
  assert.deepEqual(sizes.map((size) => handSizeFor(size, 4)), [4, 4, 4, 4, 3, 3, 3, 3]);
  assert.deepEqual(sizes.map((size) => handSizeFor(size, 5)), [5, 5, 5, 5, 3, 3, 3, 3]);
  for (const size of [3, 6, 10]) {
    const table = newTable(size);
    startHonestyRound(table, shuffledDeck());
    const dealt = table.players.reduce((sum, { hand }) => sum + hand.length, 0);
    const inSets = table.players.reduce((sum, { sets }) => sum + sets.length * 4, 0);
    assert.equal(dealt + inSets + table.deck.length, 52);
  }
});

test('at least three players are needed', () => {
  assert.equal(startHonestyRound(newTable(2), shuffledDeck()), false);
});

test('only missing suits of ranks in hand can be asked', () => {
  assert.deepEqual(askableCards(cards('Jh Kc')).toSorted(), cards('Jc Jd Js Kd Kh Ks').toSorted());
  const table = tableWith('2s', 'Jh Kc', 'Js 4d', '5d');
  assert.equal(ask(table, seat(table, 0), 'p1', 'Jh'), false);
  assert.equal(ask(table, seat(table, 0), 'p1', '4d'), false);
  assert.equal(ask(table, seat(table, 0), 'p0', 'Js'), false);
  assert.equal(ask(table, seat(table, 1), 'p0', 'Jh'), false);
  assert.equal(table.questions.length, 0);
});

test('a question stays open until it is answered', () => {
  const table = tableWith('2s 3s', 'Jh Kc', 'Js 4d', '5d');
  assert.ok(startAsking(table, seat(table, 0), 'p1', 'Js'));
  assert.deepEqual(table.pending, { playerId: 'p0', targetId: 'p1', card: 'Js' });
  assert.equal(table.questions.length, 0);
  assert.ok(seat(table, 1).hand.includes('Js'));
  assert.equal(startAsking(table, seat(table, 0), 'p2', 'Js'), false);
  answerQuestion(table);
  assert.equal(table.pending, null);
  assert.ok(seat(table, 0).hand.includes('Js'));
});

test('a leaving player voids only a question they are part of', () => {
  const openQuestion = () => {
    const table = tableWith('2s 3s', 'Jh Kc', 'Js 4d', '5d', '6d');
    startAsking(table, seat(table, 0), 'p1', 'Js');
    return table;
  };
  const withoutAsker = openQuestion();
  removeHonestyPlayer(withoutAsker, seat(withoutAsker, 0));
  assert.equal(withoutAsker.pending, null);
  assert.equal(withoutAsker.turnId, 'p1');

  const withoutTarget = openQuestion();
  removeHonestyPlayer(withoutTarget, seat(withoutTarget, 1));
  assert.equal(withoutTarget.pending, null);
  assert.equal(withoutTarget.turnId, 'p0');

  const withoutBystander = openQuestion();
  removeHonestyPlayer(withoutBystander, seat(withoutBystander, 2));
  assert.ok(withoutBystander.pending);
});

test('a correct guess takes the card and keeps the turn', () => {
  const table = tableWith('2s 3s', 'Jh Kc', 'Js 4d', '5d');
  assert.ok(ask(table, seat(table, 0), 'p1', 'Js'));
  assert.deepEqual(seat(table, 0).hand.toSorted(), cards('Jh Js Kc').toSorted());
  assert.deepEqual(seat(table, 1).hand, cards('4d'));
  assert.equal(table.turnId, 'p0');
  assert.equal(table.deck.length, 2);
});

test('a wrong guess draws one card and passes the turn', () => {
  const table = tableWith('2s 3s', 'Jh Kc', 'Js 4d', '5d');
  assert.ok(ask(table, seat(table, 0), 'p1', 'Jd'));
  assert.ok(seat(table, 0).hand.includes('3s'));
  assert.equal(table.turnId, 'p1');
  assert.equal(table.questions.at(-1)?.isCorrect, false);
});

test('four of a rank becomes a set, whether taken or drawn', () => {
  const taken = tableWith('2s', 'Jh Jc Jd Kc', 'Js 4d', '5d');
  ask(taken, seat(taken, 0), 'p1', 'Js');
  assert.deepEqual(seat(taken, 0).sets, ['J']);
  assert.equal(taken.questions.at(-1)?.completedRank, 'J');

  const drawn = tableWith('Js', 'Jh Jc Jd Kc', '4d', '5d');
  ask(drawn, seat(drawn, 0), 'p1', 'Js');
  assert.deepEqual(seat(drawn, 0).sets, ['J']);
  assert.equal(drawn.turnId, 'p1');
});

test('an emptied hand draws again and the turn continues', () => {
  const table = tableWith('2s 3s', 'Jh Jc Jd', 'Js 4d', '5d');
  ask(table, seat(table, 0), 'p1', 'Js');
  assert.deepEqual(seat(table, 0).hand, cards('3s'));
  assert.equal(table.turnId, 'p0');
});

test('the most sets win and ties share the point', () => {
  const table = tableWith('', 'Jh Jc Jd', 'Js', '');
  seat(table, 1).sets = ['4'];
  ask(table, seat(table, 0), 'p1', 'Js');
  assert.equal(table.phase, 'champion');
  assert.deepEqual(table.championIds, ['p0', 'p1']);
  assert.deepEqual(table.players.map(({ points }) => points), [1, 1, 0]);
});

test('cards of a leaving player return to the deck', () => {
  const table = newTable(4);
  startHonestyRound(table, shuffledDeck());
  const leaver = table.players.find(({ id }) => id === table.turnId) as HonestyPlayer;
  removeHonestyPlayer(table, leaver);
  assert.notEqual(table.turnId, leaver.id);
  assert.equal(new Set(allCards(table)).size, 52);
});

function playRound(levels: (Difficulty | 'timeout')[], round: number): string[] {
  const table = newTable(levels.length);
  const levelOf = (id: string) => levels[(Number(id.slice(1)) + round) % levels.length];
  startHonestyRound(table, shuffledDeck());
  let turns = 0;
  while (table.phase === 'playing') {
    assert.ok(++turns < 5_000);
    const player = table.players.find(({ id }) => id === table.turnId) as HonestyPlayer;
    const level = levelOf(player.id);
    if (level === 'timeout' || !level) {
      askOnTimeout(table);
      answerQuestion(table);
    }
    else {
      const guess = chooseQuestion(table, player, level);
      assert.ok(guess && ask(table, player, guess.targetId, guess.card));
    }
  }
  assert.equal(table.players.reduce((sum, { sets }) => sum + sets.length, 0), 13);
  return table.championIds.map((id) => String(levelOf(id)));
}

test('rounds always end with thirteen sets for every table size', () => {
  for (let size = 3; size <= 10; size++) {
    for (const level of [...(Object.keys(DIFFICULTIES) as Difficulty[]), 'timeout' as const]) {
      playRound(Array.from({ length: size }, () => level), 0);
    }
  }
});

test('stronger bots win more often', () => {
  const winsOf = (strong: Difficulty, weak: Difficulty) => {
    const wins = Array.from({ length: 1_000 }, (_, round) =>
      playRound([strong, weak, strong, weak], round),
    ).flat();
    return wins.filter((level) => level === strong).length / wins.length;
  };
  assert.ok(winsOf('medium', 'easy') > 0.55);
  assert.ok(winsOf('hard', 'medium') > 0.55);
});

test('a newcomer waits one lap, then continues with the cards of a bot', () => {
  const table = tableWith('2s 2h 2d 2c 3s 3h', 'Jh Kc', 'Qs 9h', '8d 7c');
  seat(table, 1).bot = 'easy';
  addHonestyPlayer(table, { id: 'friend', token: '', name: 'friend', takesBotSeat: true });
  ask(table, seat(table, 0), 'p1', 'Js');
  ask(table, seat(table, 1), 'p2', 'Qd');
  assert.ok(table.players.some(({ id }) => id === 'p1'));
  ask(table, seat(table, 2), 'p0', '8s');
  assert.equal(table.turnId, 'p0');
  assert.deepEqual(table.players.map(({ id }) => id), ['p0', 'friend', 'p2']);
  const friend = table.players.find(({ id }) => id === 'friend') as HonestyPlayer;
  assert.ok(friend.isPlaying && friend.hand.includes('Qs'));
  assert.equal(table.questions[1]?.playerId, 'friend');
});
