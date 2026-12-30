import type { GameId } from '../../shared/games.ts';
import type { Language } from '../i18n/language.ts';
import { EN_TUTORIALS } from './en.tsx';
import { ID_TUTORIALS } from './id.tsx';
import type { TutorialStep } from './parts.tsx';

export const TUTORIALS: Record<Language, Record<GameId, TutorialStep[]>> = {
  id: ID_TUTORIALS,
  en: EN_TUTORIALS,
};
