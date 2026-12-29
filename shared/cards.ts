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
  label: string;
  cards: Card[];
  score: number;
}

const ACE = 14;
const SCORE_BASE = 15;

export const isCard = (value: unknown): value is Card =>
  typeof value === 'string' &&
  value.length === 2 &&
  RANKS.some((rank) => rank === value[0]) &&
  SUITS.some((suit) => suit === value[1]);

export const rankOf = (card: Card) => card[0] as Rank;
export const suitOf = (card: Card) => card[1] as Suit;
export const rankText = (rank: Rank) => (rank === 'T' ? '10' : rank);
const valueOf = (card: Card) => RANKS.indexOf(rankOf(card)) + 2;
const valueText = (value: number) => rankText(RANKS[value - 2] as Rank);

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

function findStraight(cards: Card[]): { high: number; cards: Card[] } | null {
  const byValue = new Map(cards.map((card) => [valueOf(card), card]));
  const ace = byValue.get(ACE);
  if (ace) byValue.set(1, ace);
  for (let high = ACE; high >= 5; high--) {
    const run = [0, 1, 2, 3, 4].flatMap((offset) => byValue.get(high - offset) ?? []);
    if (run.length === 5) return { high, cards: run };
  }
  return null;
}

function scoreOf(category: number, tiebreakers: number[]): number {
  return [...tiebreakers, 0, 0, 0, 0, 0]
    .slice(0, 5)
    .reduce((score, value) => score * SCORE_BASE + value, category);
}

export function evaluateHand(cards: Card[]): HandRank {
  const sorted = cards.toSorted((a, b) => valueOf(b) - valueOf(a));
  const flushSuit = SUITS.find((suit) => cards.filter((card) => suitOf(card) === suit).length >= 5);
  const flushCards = sorted.filter((card) => suitOf(card) === flushSuit);

  const rank = (category: number, tiebreakers: number[], made: Card[], detail = ''): HandRank => {
    const name = HAND_NAMES[category] as HandName;
    return {
      name,
      label: detail ? `${name} ${detail}` : name,
      cards: made,
      score: scoreOf(category, tiebreakers),
    };
  };

  const straightFlush = findStraight(flushCards);
  if (straightFlush?.high === ACE) return rank(9, [ACE], straightFlush.cards);
  if (straightFlush) {
    const { high, cards: run } = straightFlush;
    return rank(8, [high], run, `sampai ${valueText(high)}`);
  }

  const byValue = new Map<number, Card[]>();
  for (const card of sorted) {
    byValue.set(valueOf(card), [...(byValue.get(valueOf(card)) ?? []), card]);
  }
  const groups = [...byValue].sort(
    ([valueA, a], [valueB, b]) => b.length - a.length || valueB - valueA,
  );
  const [first, second] = groups;
  if (!first) throw new Error('Cannot evaluate an empty hand');
  const [firstValue, firstCards] = first;
  const [secondValue, secondCards] = second ?? [0, []];

  const kickers = (amount: number, ...used: number[]) =>
    sorted.map(valueOf).filter((value) => !used.includes(value)).slice(0, amount);

  if (firstCards.length === 4) {
    return rank(7, [firstValue, ...kickers(1, firstValue)], firstCards, valueText(firstValue));
  }
  const bothValues = `${valueText(firstValue)} dan ${valueText(secondValue || firstValue)}`;
  if (firstCards.length === 3 && secondCards.length >= 2) {
    const made = [...firstCards, ...secondCards.slice(0, 2)];
    return rank(6, [firstValue, secondValue], made, bothValues);
  }
  if (flushSuit) {
    const made = flushCards.slice(0, 5);
    const values = made.map(valueOf);
    return rank(5, values, made, `sampai ${valueText(values[0] as number)}`);
  }
  const straight = findStraight(sorted);
  if (straight) {
    return rank(4, [straight.high], straight.cards, `sampai ${valueText(straight.high)}`);
  }
  if (firstCards.length === 3) {
    return rank(3, [firstValue, ...kickers(2, firstValue)], firstCards, valueText(firstValue));
  }
  if (firstCards.length === 2 && secondCards.length === 2) {
    const tiebreakers = [firstValue, secondValue, ...kickers(1, firstValue, secondValue)];
    return rank(2, tiebreakers, [...firstCards, ...secondCards], bothValues);
  }
  if (firstCards.length === 2) {
    return rank(1, [firstValue, ...kickers(3, firstValue)], firstCards, valueText(firstValue));
  }
  return rank(0, kickers(5), firstCards, valueText(firstValue));
}
