import { evaluateHand, type Card } from '../shared/cards.ts';
import type { HoldemView } from '../shared/protocol.ts';

export function highlightedCards(view: HoldemView): Card[] {
  if (view.phase === 'result') return view.winners.flatMap(({ hand }) => hand?.cards ?? []);
  const you = view.players.find(({ id }) => id === view.youId);
  const isInHand = you?.status === 'active' || you?.status === 'allin';
  if (!isInHand || !you.cards || view.board.length === 0) return [];
  const hand = evaluateHand([...you.cards, ...view.board]);
  return hand.name === 'High Card' ? [] : hand.cards;
}
