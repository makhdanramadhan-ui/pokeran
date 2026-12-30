import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateHand, ownHand, shuffledDeck, winningHand, type Card, type HandLabel } from './cards.ts';

const cards = (text: string) => text.split(' ').filter(Boolean) as Card[];
const text = (label: HandLabel | null) => label && [label.name, ...label.ranks].join(' ');
const labelOf = (hole: string, board: string) => text(ownHand(cards(hole), cards(board)));

test('a combination made only by the board is not credited to the player', () => {
  assert.equal(labelOf('8d 7c', '2s 2h Qd Ac Js'), 'High Card 8');
  assert.equal(labelOf('8d 7c', '2s 8h Qd Ac Js'), 'One Pair 8');
  assert.equal(labelOf('8d 7c', '2s 5h Qd Ac Js'), 'High Card 8');
  assert.equal(labelOf('Ad 7c', '2s 5h Qd 9c Js'), 'High Card A');
  assert.equal(labelOf('8d 7c', 'Qs Qh Qd Ac Js'), 'High Card 8');
  assert.equal(labelOf('Kd 7c', 'Qs Qh As Ac Js'), 'High Card K');
  assert.equal(labelOf('9d 9c', 'Qs Qh As Ac Js'), 'One Pair 9');
  assert.equal(labelOf('Kd 3c', '5s 6h 7d 8c 9s'), 'High Card K');
  assert.equal(labelOf('8d 8c', ''), 'One Pair 8');
});

test('board cards count once the player adds to them', () => {
  assert.equal(labelOf('2d 7c', '2s 2h Qd Ac Js'), 'Three of a Kind 2');
  assert.equal(labelOf('8d 7c', '2s 2h 8h Ac Js'), 'Two Pair 8 2');
  assert.equal(labelOf('8d 8c', 'Qs Qh Qd Ac Js'), 'Full House Q 8');
  assert.equal(labelOf('Td 3c', '5s 6h 7d 8c 9s'), 'Straight T');
  assert.equal(labelOf('Ah 3h', '5h 9h Kh 2c 2s'), 'Flush A');
});

test('a stronger board hand is reported separately', () => {
  const strongerOn = (hole: string, board: string) =>
    text(ownHand(cards(hole), cards(board)).strongerBoardHand);
  assert.equal(strongerOn('9d 9c', 'Qs Qh As Ac Js'), 'Two Pair A Q');
  assert.equal(strongerOn('8d 7c', '2s 2h Qd Ac Js'), 'One Pair 2');
  assert.equal(strongerOn('8d 7c', '2s 5h Qd Ac Js'), null);
  assert.equal(strongerOn('Ac 9c', 'Qs Qh As 4c Js'), null);
});

test('the winner is explained by the hand and the kicker that decided it', () => {
  const reason = (board: string, winner: string, ...losers: string[]) => {
    const rivals = [winner, ...losers].map((hole) => evaluateHand(cards(`${hole} ${board}`)));
    const { label, isBoardHand, kicker } = winningHand(cards(winner), cards(board), rivals);
    return [text(label), kicker, isBoardHand];
  };
  assert.deepEqual(reason('2s 8h Qd Ac Js', '8d 7c', 'Kd 3c'), ['One Pair 8', null, false]);
  assert.deepEqual(reason('2s 8h Qd 4c Js', '8d Ac', '8s Kc'), ['One Pair 8', 'A', false]);
  assert.deepEqual(reason('2s 2h Qd Ac Js', 'Kd 7c', '9d 8c'), ['One Pair 2', 'K', true]);
  assert.deepEqual(reason('2s 2h 5d 4c 3s', 'Kd 9c', 'Kc 8c'), ['One Pair 2', '9', true]);
  assert.deepEqual(reason('Qs Qh As Ac 5s', '9d 9c', '8d 7c'), ['Two Pair A Q', '9', true]);
  assert.deepEqual(reason('Ts Js Qs Ks As', '8d 7c', '9d 2c'), [null, null, true]);
});

test('random deals always credit a card the player holds', () => {
  for (let round = 0; round < 5_000; round++) {
    const deck = shuffledDeck();
    const hole = deck.splice(-2);
    const board = deck.splice(0, [0, 3, 4, 5][round % 4]);
    const own = ownHand(hole, board);
    assert.ok(own.cards.some((card) => hole.includes(card)), `${hole} | ${board}: ${text(own)}`);
    assert.ok(evaluateHand(own.cards).score <= evaluateHand([...hole, ...board]).score);
  }
});
