import type { BantingMove, Play } from '../shared/banting.ts';
import { rankOf, rankText, suitOf, type Card, type HandLabel, type Suit } from '../shared/cards.ts';
import type { RoomView } from '../shared/protocol.ts';
import { messages } from './i18n/language.ts';

const SUIT_SYMBOLS: Record<Suit, string> = {
  s: '\u2660\uFE0E',
  h: '\u2665\uFE0E',
  d: '\u2666\uFE0E',
  c: '\u2663\uFE0E',
};

export const formatChips = (amount: number) => amount.toLocaleString(messages().locale);

export const cardText = (card: Card) => `${rankText(rankOf(card))}${SUIT_SYMBOLS[suitOf(card)]}`;

export function handText({ name, ranks }: HandLabel): string {
  const { upTo, both } = messages().hands;
  const [first = '', second = ''] = ranks.map(rankText);
  switch (name) {
    case 'Royal Flush':
      return name;
    case 'Straight':
    case 'Flush':
    case 'Straight Flush':
      return upTo(name, first);
    case 'Two Pair':
    case 'Full House':
      return `${name} ${both(first, second)}`;
    default:
      return `${name} ${first}`;
  }
}

export const playText = ({ kind, rank }: Pick<Play, 'kind' | 'rank'>) =>
  messages().banting.plays[kind](rankText(rank));

export function moveText(move: BantingMove): string {
  const { pass, bombed } = messages().banting;
  if (move === 'pass') return pass;
  return move === 'bombed' ? bombed : playText(move);
}

export function rulesText(view: RoomView): string {
  const { setup, cards, people } = messages();
  const { turnSeconds } = view.settings;
  const rules = [`${setup.turnTime}: ${setup.seconds(turnSeconds)}`];
  if (view.game !== 'banting') rules.unshift(`${setup.playerLimit}: ${people(view.settings.playerLimit)}`);
  switch (view.game) {
    case 'holdem':
      rules.push(`${setup.startingChips}: ${formatChips(view.settings.startingChips)}`);
      break;
    case 'banting':
      rules.push(cards(view.settings.handSize));
      rules.push(
        `${setup.starter}: ${view.settings.starter === 'lowest' ? setup.lowest : setup.champion}`,
      );
      break;
    case 'honesty':
      rules.push(
        `${setup.cardsPerPlayer}: ${view.settings.handSize ?? setup.automatic}`,
      );
      break;
  }
  return rules.join(', ');
}
