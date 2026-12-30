import type { ReactNode } from 'react';
import type { Card, HandName } from '../../shared/cards.ts';
import { Icon, type IconName } from '../components/Icon.tsx';
import { PlayingCard } from '../components/PlayingCard.tsx';

export interface TutorialStep {
  title: string;
  content: ReactNode;
}

export type Combination = [name: string, cards: Card[], meaning: string];

const HOLDEM_HANDS: [HandName, Card[]][] = [
  ['Royal Flush', ['As', 'Ks', 'Qs', 'Js', 'Ts']],
  ['Straight Flush', ['9h', '8h', '7h', '6h', '5h']],
  ['Four of a Kind', ['Qs', 'Qh', 'Qd', 'Qc']],
  ['Full House', ['Ks', 'Kh', 'Kd', '7c', '7h']],
  ['Flush', ['Ad', 'Jd', '8d', '6d', '2d']],
  ['Straight', ['Ts', '9d', '8c', '7h', '6s']],
  ['Three of a Kind', ['8s', '8h', '8d']],
  ['Two Pair', ['Js', 'Jd', '5c', '5h']],
  ['One Pair', ['Ah', 'Ac']],
  ['High Card', ['Ks']],
];

export const holdemHands = (meanings: Record<HandName, string>): Combination[] =>
  HOLDEM_HANDS.map(([name, cards]) => [name, cards, meanings[name]]);

export function CardRow({ cards, highlighted = [] }: { cards: Card[]; highlighted?: Card[] }) {
  return (
    <span className="card-row">
      {cards.map((card) => (
        <PlayingCard key={card} card={card} isHighlighted={highlighted.includes(card)} />
      ))}
    </span>
  );
}

export function CombinationList({ combinations }: { combinations: Combination[] }) {
  return (
    <ol className="tutorial-hands">
      {combinations.map(([name, cards, meaning]) => (
        <li key={name}>
          <span><strong>{name}</strong>{meaning}</span>
          <CardRow cards={cards} />
        </li>
      ))}
    </ol>
  );
}

export function IconList({ items }: { items: [IconName, ReactNode][] }) {
  return (
    <ul className="tutorial-tools">
      {items.map(([icon, text]) => (
        <li key={icon}><Icon name={icon} /><span>{text}</span></li>
      ))}
    </ul>
  );
}
