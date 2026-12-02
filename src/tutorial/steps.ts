import type { TranslationKey } from '../i18n';

export type TutorialPreferredPosition = 'top' | 'bottom' | 'left' | 'right';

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

export const PRE_MATCH_TUTORIAL_STORAGE_KEY = 'roguefut_tutorial_prematch_v1';

/**
 * 3 pasos de prueba en la pantalla de prepartido (cabecera, rival, botón de acción).
 */
export const PRE_MATCH_TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'prematch-header',
    target: 'prematch-header',
    titleKey: 'tutorial.prematch.header.title',
    bodyKey: 'tutorial.prematch.header.body',
    preferredPosition: 'bottom',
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
    preferredPosition: 'top',
  },
] as const;
