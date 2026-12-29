import { rankOf, rankText, suitOf, type Card, type Suit } from '../shared/cards.ts';

const chipFormat = new Intl.NumberFormat('id-ID');
const SUIT_SYMBOLS: Record<Suit, string> = {
  s: '\u2660\uFE0E',
  h: '\u2665\uFE0E',
  d: '\u2666\uFE0E',
  c: '\u2663\uFE0E',
};

export const formatChips = (amount: number) => chipFormat.format(amount);

export const cardText = (card: Card) => `${rankText(rankOf(card))}${SUIT_SYMBOLS[suitOf(card)]}`;
