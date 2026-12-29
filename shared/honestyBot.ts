import { rankOf, type Card } from './cards.ts';
import type { Difficulty } from './difficulty.ts';
import {
  askableCards,
  askableTargets,
  pickRandom,
  type HonestyPlayer,
  type HonestyTable,
  type Question,
} from './honesty.ts';

const EASY_ATTENTION_CHANCE = 0.4;
const MEMORY: Record<Difficulty, number> = { easy: 5, medium: 10, hard: Infinity };
const GUT_FEELING: Record<Difficulty, number> = { easy: 0.8, medium: 0.8, hard: 0.3 };
const CERTAIN = 1_000;
const DENIED_WEIGHT = 0.08;
const SAME_RANK_WEIGHT = 2.5;

export interface Guess {
  targetId: string;
  card: Card;
}

export function chooseQuestion(
  table: HonestyTable,
  player: HonestyPlayer,
  difficulty: Difficulty,
  random: () => number = Math.random,
): Guess | null {
  const cards = askableCards(player.hand);
  const targets = askableTargets(table, player);
  if (difficulty === 'easy' && random() > EASY_ATTENTION_CHANCE) {
    const target = pickRandom(targets, random);
    const card = pickRandom(cards, random);
    return target && card ? { targetId: target.id, card } : null;
  }

  const remembered = table.questions.slice(-MEMORY[difficulty]);
  let best: { guess: Guess; score: number } | null = null;
  for (const card of cards) {
    const owned = player.hand.filter((other) => rankOf(other) === rankOf(card)).length;
    for (const target of targets) {
      const hunch = 1 + (random() * 2 - 1) * GUT_FEELING[difficulty];
      const score = likelihood(card, target, remembered) * (1 + owned * 0.15) * hunch;
      if (!best || score > best.score) best = { guess: { targetId: target.id, card }, score };
    }
  }
  return best?.guess ?? null;
}

function likelihood(card: Card, target: HonestyPlayer, questions: Question[]): number {
  const lastTransfer = questions.findLast(
    (question) => question.isCorrect && question.card === card,
  );
  if (lastTransfer) return lastTransfer.playerId === target.id ? CERTAIN : 0;

  const denials = questions.filter(
    (question) =>
      question.card === card &&
      (question.targetId === target.id || question.playerId === target.id),
  ).length;
  const score = target.hand.length * DENIED_WEIGHT ** denials;
  const wantsRank = questions.some(
    (question) => question.playerId === target.id && rankOf(question.card) === rankOf(card),
  );
  return wantsRank ? score * SAME_RANK_WEIGHT : score;
}
