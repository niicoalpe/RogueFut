import type { TranslationKey } from '../i18n';

export type TutorialPreferredPosition = 'top' | 'bottom' | 'left' | 'right';

export type TutorialPhase = 'prematch' | 'match' | 'shop';

export type TutorialSectionId =
  | 'menu'
  | 'prematch'
  | 'match'
  | 'shop'
  | 'talents'
  | 'album'
  | 'rankings'
  | 'daily'
  | 'settings';

export const ALL_TUTORIAL_SECTIONS: readonly TutorialSectionId[] = [
  'menu',
  'prematch',
  'match',
  'shop',
  'talents',
  'album',
  'rankings',
  'daily',
  'settings',
] as const;

export const CAREER_TUTORIAL_SECTIONS: readonly TutorialPhase[] = [
  'prematch',
  'match',
  'shop',
] as const;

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

export const TUTORIAL_STORAGE_VERSION = 2;
export const TUTORIAL_STORAGE_KEY = 'roguefut_tutorial_state_v2';
export const LEGACY_TUTORIAL_STORAGE_KEY = 'roguefut_tutorial_state_v1';
export const PRE_MATCH_TUTORIAL_STORAGE_KEY = 'roguefut_tutorial_prematch_v1';

/**
 * Menú principal (MainMenu):
 * Carrera, Reto Diario y Barra inferior.
 */
export const MENU_TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'menu-career',
    target: 'menu-career',
    titleKey: 'tutorial.menu.career.title',
    bodyKey: 'tutorial.menu.career.body',
    preferredPosition: 'left',
  },
  {
    id: 'menu-daily',
    target: 'menu-daily',
    titleKey: 'tutorial.menu.daily.title',
    bodyKey: 'tutorial.menu.daily.body',
    preferredPosition: 'left',
  },
  {
    id: 'menu-footer',
    target: 'menu-footer',
    titleKey: 'tutorial.menu.footer.title',
    bodyKey: 'tutorial.menu.footer.body',
    preferredPosition: 'top',
  },
] as const;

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

/**
 * Talentos (equipar, reordenar, inspeccionar/vender):
 */
export const TALENTS_TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'talents-equip',
    target: 'talents-rack',
    titleKey: 'tutorial.talents.equip.title',
    bodyKey: 'tutorial.talents.equip.body',
    preferredPosition: 'bottom',
  },
  {
    id: 'talents-order',
    target: 'talents-rack',
    titleKey: 'tutorial.talents.order.title',
    bodyKey: 'tutorial.talents.order.body',
    preferredPosition: 'bottom',
  },
  {
    id: 'talents-sell',
    target: 'talents-rack',
    titleKey: 'tutorial.talents.sell.title',
    bodyKey: 'tutorial.talents.sell.body',
    preferredPosition: 'bottom',
  },
] as const;

/**
 * Álbum del Míster (AlbumModal):
 */
export const ALBUM_TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'album-progress',
    target: 'album-progress',
    titleKey: 'tutorial.album.progress.title',
    bodyKey: 'tutorial.album.progress.body',
    preferredPosition: 'bottom',
  },
  {
    id: 'album-tabs',
    target: 'album-tabs',
    titleKey: 'tutorial.album.tabs.title',
    bodyKey: 'tutorial.album.tabs.body',
    preferredPosition: 'bottom',
  },
] as const;

/**
 * Rankings (LeaderboardsModal):
 */
export const RANKINGS_TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'rankings-tabs',
    target: 'rankings-tabs',
    titleKey: 'tutorial.rankings.tabs.title',
    bodyKey: 'tutorial.rankings.tabs.body',
    preferredPosition: 'bottom',
  },
  {
    id: 'rankings-footer',
    target: 'rankings-footer',
    titleKey: 'tutorial.rankings.footer.title',
    bodyKey: 'tutorial.rankings.footer.body',
    preferredPosition: 'top',
  },
] as const;

/**
 * Reto Diario (DailyChallengeModal):
 */
export const DAILY_TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'daily-mutator',
    target: 'daily-mutator',
    titleKey: 'tutorial.daily.mutator.title',
    bodyKey: 'tutorial.daily.mutator.body',
    preferredPosition: 'bottom',
  },
  {
    id: 'daily-rules',
    target: 'daily-rules',
    titleKey: 'tutorial.daily.rules.title',
    bodyKey: 'tutorial.daily.rules.body',
    preferredPosition: 'top',
  },
  {
    id: 'daily-start',
    target: 'daily-start',
    titleKey: 'tutorial.daily.start.title',
    bodyKey: 'tutorial.daily.start.body',
    preferredPosition: 'top',
  },
] as const;

/**
 * Ajustes (SettingsModal):
 */
export const SETTINGS_TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'settings-profile',
    target: 'settings-profile',
    titleKey: 'tutorial.settings.profile.title',
    bodyKey: 'tutorial.settings.profile.body',
    preferredPosition: 'right',
  },
  {
    id: 'settings-controls',
    target: 'settings-controls',
    titleKey: 'tutorial.settings.controls.title',
    bodyKey: 'tutorial.settings.controls.body',
    preferredPosition: 'left',
  },
] as const;

export const TUTORIAL_STEPS_BY_SECTION: Record<TutorialSectionId, readonly TutorialStep[]> = {
  menu: MENU_TUTORIAL_STEPS,
  prematch: PRE_MATCH_TUTORIAL_STEPS,
  match: MATCH_TUTORIAL_STEPS,
  shop: SHOP_TUTORIAL_STEPS,
  talents: TALENTS_TUTORIAL_STEPS,
  album: ALBUM_TUTORIAL_STEPS,
  rankings: RANKINGS_TUTORIAL_STEPS,
  daily: DAILY_TUTORIAL_STEPS,
  settings: SETTINGS_TUTORIAL_STEPS,
};

export const TUTORIAL_STEPS_BY_PHASE: Record<TutorialPhase, readonly TutorialStep[]> = {
  prematch: PRE_MATCH_TUTORIAL_STEPS,
  match: MATCH_TUTORIAL_STEPS,
  shop: SHOP_TUTORIAL_STEPS,
};
