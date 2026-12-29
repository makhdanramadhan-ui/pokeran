import { rankOf, rankText, suitOf, type Card, type Suit } from '../../shared/cards.ts';
import { SUIT_PATHS } from '../suits.ts';

const SUIT_NAMES: Record<Suit, string> = { s: 'sekop', h: 'hati', d: 'wajik', c: 'keriting' };

interface PlayingCardProps {
  card: Card;
  isHighlighted?: boolean;
}

export function PlayingCard({ card, isHighlighted = false }: PlayingCardProps) {
  const suit = suitOf(card);
  const rank = rankText(rankOf(card));
  const classes = [
    'card',
    (suit === 'h' || suit === 'd') && 'card-red',
    isHighlighted && 'card-highlighted',
  ];
  return (
    <span
      className={classes.filter(Boolean).join(' ')}
      role="img"
      aria-label={`${rank} ${SUIT_NAMES[suit]}`}
    >
      <span className="card-rank">{rank}</span>
      <svg className="card-suit" viewBox="0 0 24 24" aria-hidden="true">
        <path d={SUIT_PATHS[suit]} />
      </svg>
    </span>
  );
}
