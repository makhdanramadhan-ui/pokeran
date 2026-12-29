export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'] as const;
export const SUITS = ['s', 'h', 'd', 'c'] as const;

export type Rank = (typeof RANKS)[number];
export type Suit = (typeof SUITS)[number];
export type Card = `${Rank}${Suit}`;

export const HAND_NAMES = [
  'High Card',
  'One Pair',
  'Two Pair',
  'Three of a Kind',
  'Straight',
  'Flush',
  'Full House',
  'Four of a Kind',
  'Straight Flush',
  'Royal Flush',
] as const;

export type HandName = (typeof HAND_NAMES)[number];

export interface HandRank {
  name: HandName;
  score: number;
}

const ACE = 14;
const SCORE_BASE = 15;

export const rankOf = (card: Card) => card[0] as Rank;
export const suitOf = (card: Card) => card[1] as Suit;
const valueOf = (card: Card) => RANKS.indexOf(rankOf(card)) + 2;

function randomBelow(limit: number): number {
  const ceiling = Math.floor(2 ** 32 / limit) * limit;
  const buffer = new Uint32Array(1);
  let value: number;
  do {
    value = crypto.getRandomValues(buffer)[0] as number;
  } while (value >= ceiling);
  return value % limit;
}

export function shuffledDeck(): Card[] {
  const deck = SUITS.flatMap((suit) => RANKS.map((rank): Card => `${rank}${suit}`));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [deck[i], deck[j]] = [deck[j] as Card, deck[i] as Card];
  }
  return deck;
}

function straightHigh(values: number[]): number {
  const present = new Set(values);
  if (present.has(ACE)) present.add(1);
  for (let high = ACE; high >= 5; high--) {
    if ([0, 1, 2, 3, 4].every((offset) => present.has(high - offset))) return high;
  }
  return 0;
}

function rank(category: number, tiebreakers: number[]): HandRank {
  const padded = [...tiebreakers, 0, 0, 0, 0, 0].slice(0, 5);
  return {
    name: HAND_NAMES[category] as HandName,
    score: padded.reduce((score, value) => score * SCORE_BASE + value, category),
  };
}

export function evaluateHand(cards: Card[]): HandRank {
  const values = cards.map(valueOf).sort((a, b) => b - a);
  const flushSuit = SUITS.find((suit) => cards.filter((card) => suitOf(card) === suit).length >= 5);
  const flushValues = cards
    .filter((card) => suitOf(card) === flushSuit)
    .map(valueOf)
    .sort((a, b) => b - a);

  const straightFlush = straightHigh(flushValues);
  if (straightFlush === ACE) return rank(9, [ACE]);
  if (straightFlush) return rank(8, [straightFlush]);

  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const [first, second] = groups;
  if (!first) throw new Error('Cannot evaluate an empty hand');

  const kickers = (amount: number, ...used: number[]) =>
    values.filter((value) => !used.includes(value)).slice(0, amount);

  if (first[1] === 4) return rank(7, [first[0], ...kickers(1, first[0])]);
  if (first[1] === 3 && second && second[1] >= 2) return rank(6, [first[0], second[0]]);
  if (flushSuit) return rank(5, flushValues.slice(0, 5));

  const straight = straightHigh(values);
  if (straight) return rank(4, [straight]);
  if (first[1] === 3) return rank(3, [first[0], ...kickers(2, first[0])]);
  if (first[1] === 2 && second?.[1] === 2) {
    return rank(2, [first[0], second[0], ...kickers(1, first[0], second[0])]);
  }
  if (first[1] === 2) return rank(1, [first[0], ...kickers(3, first[0])]);
  return rank(0, values.slice(0, 5));
}
