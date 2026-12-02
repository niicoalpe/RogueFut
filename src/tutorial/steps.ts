import type { TranslationKey } from '../i18n';

export type TutorialPreferredPosition = 'top' | 'bottom' | 'left' | 'right';

export type TutorialPhase = 'prematch' | 'match' | 'shop';

export interface TutorialStep {
  /** Identificador único del paso */
  id: string;
  /** Valor del atributo data-tutorial="..." en el DOM */
  target: string;
  /** Clave de título en el sistema i18n */
  titleKey: TranslationKey;
  /** Clave de texto descriptivo en el sistema i18n */
  bodyKey: TranslationKey;
  /** Posición preferida del bocadillo en PC */
  preferredPosition: TutorialPreferredPosition;
}

export const TUTORIAL_STORAGE_KEY = 'roguefut_tutorial_state_v1';
export const PRE_MATCH_TUTORIAL_STORAGE_KEY = 'roguefut_tutorial_prematch_v1';

/**
 * Fase A — Prepartido (PreMatchStrategy):
 * Formación inicial, Rival y objetivo, y botón "Jugar Partido".
 */
export const PRE_MATCH_TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'prematch-formation',
    target: 'prematch-formation',
    titleKey: 'tutorial.prematch.formation.title',
    bodyKey: 'tutorial.prematch.formation.body',
    preferredPosition: 'top',
  },
  {
    id: 'prematch-rival',
    target: 'prematch-rival',
    titleKey: 'tutorial.prematch.rival.title',
    bodyKey: 'tutorial.prematch.rival.body',
    preferredPosition: 'bottom',
  },
  {
    id: 'prematch-play',
    target: 'prematch-play',
    titleKey: 'tutorial.prematch.play.title',
    bodyKey: 'tutorial.prematch.play.body',
    preferredPosition: 'bottom',
  },
] as const;

/**
 * Fase B — Partido (GameArena):
 * Tu plantilla, Zona de jugada y orden, Barra Rival en vivo, y Disparo + Revulsivos.
 */
export const MATCH_TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'match-squad',
    target: 'match-squad',
    titleKey: 'tutorial.match.squad.title',
    bodyKey: 'tutorial.match.squad.body',
    preferredPosition: 'top',
  },
  {
    id: 'match-playzone',
    target: 'match-playzone',
    titleKey: 'tutorial.match.playzone.title',
    bodyKey: 'tutorial.match.playzone.body',
    preferredPosition: 'left',
  },
  {
    id: 'match-rivalbar',
    target: 'match-rivalbar',
    titleKey: 'tutorial.match.rivalbar.title',
    bodyKey: 'tutorial.match.rivalbar.body',
    preferredPosition: 'right',
  },
  {
    id: 'match-shoot',
    target: 'match-shoot',
    titleKey: 'tutorial.match.shoot.title',
    bodyKey: 'tutorial.match.shoot.body',
    preferredPosition: 'top',
  },
] as const;

/**
 * Fase C — Tienda del Míster (MisterShop):
 * Monedas y ofertas, Talentos, Entrenamiento y Revulsivos, y Siguiente partido.
 */
export const SHOP_TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'shop-offers',
    target: 'shop-offers',
    titleKey: 'tutorial.shop.offers.title',
    bodyKey: 'tutorial.shop.offers.body',
    preferredPosition: 'right',
  },
  {
    id: 'shop-talents',
    target: 'shop-talents',
    titleKey: 'tutorial.shop.talents.title',
    bodyKey: 'tutorial.shop.talents.body',
    preferredPosition: 'left',
  },
  {
    id: 'shop-training',
    target: 'shop-training',
    titleKey: 'tutorial.shop.training.title',
    bodyKey: 'tutorial.shop.training.body',
    preferredPosition: 'left',
  },
  {
    id: 'shop-next',
    target: 'shop-next',
    titleKey: 'tutorial.shop.next.title',
    bodyKey: 'tutorial.shop.next.body',
    preferredPosition: 'bottom',
  },
] as const;

export const TUTORIAL_STEPS_BY_PHASE: Record<TutorialPhase, readonly TutorialStep[]> = {
  prematch: PRE_MATCH_TUTORIAL_STEPS,
  match: MATCH_TUTORIAL_STEPS,
  shop: SHOP_TUTORIAL_STEPS,
};
