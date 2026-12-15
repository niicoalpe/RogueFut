import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  ChevronRight,
  ClipboardList,
  Droplets,
  Flame,
  HeartPulse,
  Info,
  Plus,
  RotateCcw,
  Sparkles,
  Sprout,
  Syringe,
  Target,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import {
  applyComboSoftCap,
  calculateChance,
  canUseEmergencyLastBreath,
  evaluateMutatorCardFilter,
  evaluatePokerCombos,
  evaluateTacticalSequence,
  findFalso9CardId,
  getLiveTotalRunGoals,
  getLocalizedFormationText,
  getMaxCardsAllowedForAttack,
  getMinCardsRequiredForAttack,
  isRevulsivoBlockedByBoss,
  round2,
} from '../core';
import {
  ChanceRecord,
  PendingChance,
  PlayerCard,
  PokerComboId,
  Position,
  RunState,
} from '../core/types';
import {
  formatOrdinal,
  localizeComboName,
  localizeRevulsivo,
  useI18n,
} from '../i18n';
import {
  playCardStepFx,
  playCardTapFx,
  playComboFlashFx,
  playDuelOutcomeFx,
  playPerkShiftFx,
  playRevulsivoFx,
  playShopCoinFx,
  playShotKickFx,
} from '../utils/audio';
import { setMusicDucking } from '../utils/music';
import {
  isCoarsePointer,
  isMobileLandscapeViewport,
  useMobileLandscape,
} from '../utils/device';
import { CardDetailSheet } from './CardDetailSheet';
import {
  CardLang,
  CardMetaLine,
  getCardDisplayMeta,
  PitchCollectibleCard,
  POSITION_BANNER,
  POSITION_LABELS_I18N,
} from './CollectibleCard';
import { ComboPlaybookModal } from './ComboPlaybookModal';
import { GoldenGoalCelebration } from './GoldenGoalOverlay';
import { OpponentGoal, ShotBarBeat, ShotBeatValues } from './OpponentGoal';
import { PegadaIcon } from './PegadaIcon';
import { PerksMedalRack } from './PerksMedalRack';
import { ShotImpactOverlay } from './ShotImpactOverlay';
import {
  loadDiscoveredCombos,
  markCombosDiscovered,
} from '../utils/comboDiscovery';

interface GameArenaProps {
  run: RunState;
  soundEnabled: boolean;
  lang?: CardLang;
  landscapeTopBar?: React.ReactNode;
  onToggleCard: (cardId: string) => void;
  onInsertCardAt?: (cardId: string, insertIndex?: number) => void;
  onSwapSelectedCards: (fromIndex: number, toIndex: number) => void;
  onRemoveSelectedCard?: (cardId: string) => void;
  onClearSelection: () => void;
  onReorderPerks: (fromIndex: number, toIndex: number) => void;
  onSellPerk?: (slotIndex: number) => void;
  onActivateInyeccion: (targetCardIds?: string[]) => void;
  onActivateSuero: (targetCardId?: string) => void;
  onEmergencyLastBreath: () => void;
  onSelectRevulsivo: (slotIndex: number | null) => void;
  onExecuteDuel: () => ChanceRecord | null;
  onAdvanceAfterShot: () => void;
  onGoalCoinsBurst?: () => void;
}

type ShotPhase = 'idle' | 'prepare' | 'cards' | 'combo' | 'perks' | 'impact';

interface DragHoverTarget {
  zone: 'play';
  slotIndex: number;
}

interface DragPending {
  source: 'play' | 'squad';
  card: PlayerCard;
  fromIndex: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  pointerId: number;
  pointerType: string;
  engaged: boolean;
  longPressTimerId: number | null;
}

interface DragSession {
  source: 'play' | 'squad';
  card: PlayerCard;
  fromIndex: number;
  pointerType: string;
  hoverTarget: DragHoverTarget | null;
}

// Constante única de ritmo ágil para la secuencia de 3 golpes (Base → Combo → Talentos)
const COMBO_PACE = 0.85;

// Tiempos base (ms) rápidos y emocionantes (3 golpes legibles ~900ms total)
const BASE_CARD_STEP_MS = 75;
const BASE_COMBO_PRE_GAP_MS = 30;
const BASE_NO_COMBO_GAP_MS = 60;
const BASE_COMBO_DURATION_MS = 280;
const BASE_PERK_STEP_MS = 95;
const BASE_POST_COMBO_PAUSE_MS = 90;

// Constantes ajustables de la cámara al chutar en PC y tablet horizontal (>= 1024px)
const PC_CAMERA_BREAKPOINT_PX = 1024;
const PC_CAMERA_TO_COMBOS_MS = 160;
const PC_CAMERA_HOLD_COMBOS_MS = 120;
const PC_CAMERA_TO_GOAL_MS = 200;
const PC_CAMERA_RETURN_MS = 260;
const PC_CAMERA_CARDS_START_MS = PC_CAMERA_TO_COMBOS_MS;

function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function isDesktopCameraViewport(): boolean {
  return (
    typeof window !== 'undefined' && window.innerWidth >= PC_CAMERA_BREAKPOINT_PX
  );
}

function isMobileVerticalViewport(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.innerWidth < 768 &&
    window.innerHeight > 520
  );
}

function prefersReducedMotionQuery(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function instantScrollToY(top: number): void {
  if (typeof window === 'undefined') return;
  window.scrollTo({ top: Math.max(0, top), behavior: 'instant' as ScrollBehavior });
}

function isSameHoverTarget(
  a: DragHoverTarget | null,
  b: DragHoverTarget | null
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.zone === b.zone && a.slotIndex === b.slotIndex;
}

function formatMobileTacticalRole(roleLabel: string, lang: CardLang): string {
  if (lang === 'en') {
    return roleLabel
      .replace(/(\d+)º/g, (_, num) => formatOrdinal(Number(num), lang))
      .replace('Salida:', 'Bld:')
      .replace('Pase:', 'Pas:')
      .replace('Remate:', 'Fin:')
      .replace('POR', 'GK')
      .replace('MED', 'MID')
      .replace('DEL', 'FWD');
  }
  return roleLabel
    .replace('Salida:', 'Sal:')
    .replace('Pase:', 'Pas:')
    .replace('Remate:', 'Rem:');
}

function formatDesktopTacticalRole(roleLabel: string, lang: CardLang): string {
  if (lang !== 'en') return roleLabel;
  return roleLabel
    .replace(/(\d+)º/g, (_, num) => formatOrdinal(Number(num), lang))
    .replace('Salida:', 'Build:')
    .replace('Pase:', 'Pass:')
    .replace('Remate:', 'Finish:')
    .replace('POR', 'GK')
    .replace('MED', 'MID')
    .replace('DEL', 'FWD');
}

function formatMobileTacticalBonus(bonusLabel: string | null, lang: CardLang): string | null {
  if (!bonusLabel) return null;
  if (bonusLabel.startsWith('Salida Limpia')) return lang === 'en' ? '+25 PWR' : '+25 PG';
  if (bonusLabel.startsWith('Definición +50%')) {
    const m = /\(\+([\d.]+)/.exec(bonusLabel);
    return m ? `+50%(+${m[1]})` : lang === 'en' ? '+50% PWR' : '+50% PG';
  }
  if (bonusLabel.includes('FÍS < 60')) return lang === 'en' ? 'PHY<60' : 'FÍS<60';
  if (bonusLabel.includes('No DEL')) return lang === 'en' ? 'Not FWD' : 'No DEL';
  if (bonusLabel === '+0.35 Mult') return '+0.35×';
  return bonusLabel;
}

function formatDesktopTacticalBonus(bonusLabel: string | null, lang: CardLang): string | null {
  if (!bonusLabel || lang !== 'en') return bonusLabel;
  return bonusLabel
    .replace('Salida Limpia', 'Clean Build-up')
    .replace('Definición', 'Finishing')
    .replace('Bloqueado', 'Blocked')
    .replace('Sin remate', 'No finish')
    .replace('FÍS < 60', 'PHY < 60')
    .replace('No DEL', 'Not FWD')
    .replace('PEGADA', 'POWER')
    .replace('Pegada', 'POWER')
    .replace('PG', 'PWR');
}

/** Splits selected cards into at most 2 balanced rows (1-3 -> 1 row, 4 -> 2+2, 5 -> 3+2, 6 -> 3+3). */
function splitCardsIntoRows<T>(items: T[]): T[][] {
  const count = items.length;
  if (count === 0) return [];
  if (count <= 3) return [items];
  if (count === 4) return [items.slice(0, 2), items.slice(2, 4)];
  return [items.slice(0, 3), items.slice(3)];
}

export const GameArena: React.FC<GameArenaProps> = ({
  run,
  soundEnabled,
  landscapeTopBar,
  onToggleCard,
  onInsertCardAt,
  onSwapSelectedCards,
  onClearSelection,
  onReorderPerks,
  onSellPerk,
  onActivateInyeccion,
  onActivateSuero,
  onEmergencyLastBreath,
  onSelectRevulsivo,
  onExecuteDuel,
  onAdvanceAfterShot,
  onGoalCoinsBurst,
  lang,
}) => {
  const { lang: i18nLang, t } = useI18n();
  const activeLang: CardLang = lang ?? i18nLang;
  const cardTexts = {
    revivePickShort: t('arena.revivePickShort'),
    reviveShort: t('arena.reviveShort'),
    exhaustedShort: t('arena.exhaustedShort'),
    finisherShort: t('arena.finisherShort'),
    revivePickFull: t('arena.revivePickFull'),
    reviveFull: t('arena.reviveFull'),
    exhaustedFull: t('arena.exhaustedFull'),
    leadOutFull: t('arena.leadOutFull'),
    finisherFull: t('arena.finisherFull'),
    passFull: t('arena.passFull'),
    tapToRevive: t('arena.tapToRevive'),
    noEnergyMatch: t('arena.noEnergyMatch'),
    squadTitleShort: t('arena.squadTitle'),
    filterAll: t('arena.filterAll'),
    filterEmpty: t('arena.filterEmpty'),
    showAllBtn: t('arena.showAllBtn'),
    inspectAriaPrefix: t('arena.inspectAriaPrefix'),
  };
  const { matchState, opponent, perks, maxPerkSlots } = run;
  const [shotPhase, setShotPhase] = useState<ShotPhase>('idle');

  useEffect(() => {
    setMusicDucking(shotPhase !== 'idle');
  }, [shotPhase]);

  useEffect(() => {
    return () => {
      setMusicDucking(false);
    };
  }, []);
  const [highlightedCardIdx, setHighlightedCardIdx] = useState<number>(-1);
  const [highlightedPerkIdx, setHighlightedPerkIdx] = useState<number>(-1);
  const [shotSnapshot, setShotSnapshot] = useState<PendingChance | null>(null);
  const [impactRecord, setImpactRecord] = useState<ChanceRecord | null>(null);
  const [impactOverlayReady, setImpactOverlayReady] = useState(false);
  const [paloFreeze, setPaloFreeze] = useState(false);
  const [revulsivosOpen, setRevulsivosOpen] = useState(false);
  const [revivingKind, setRevivingKind] = useState<'inyeccion' | 'suero' | null>(null);
  const [revivePicks, setRevivePicks] = useState<string[]>([]);
  const [playbookOpen, setPlaybookOpen] = useState(false);
  const [discoveredCombos, setDiscoveredCombos] = useState<PokerComboId[]>(() =>
    loadDiscoveredCombos()
  );
  const [newComboToast, setNewComboToast] = useState<string[] | null>(null);
  const newComboToastTimerRef = useRef<number | null>(null);
  const [dragSession, setDragSession] = useState<DragSession | null>(null);
  const [showSquadBottomFade, setShowSquadBottomFade] = useState(false);
  const [showSquadRightFade, setShowSquadRightFade] = useState(false);
  const [seqFade, setSeqFade] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });
  const [squadFilter, setSquadFilter] = useState<'ALL' | Position>('ALL');
  const [inspectedCard, setInspectedCard] = useState<PlayerCard | null>(null);
  const [pcFocusTarget, setPcFocusTarget] = useState<'none' | 'combos' | 'goal'>('none');
  const [isMobileVertical, setIsMobileVertical] = useState<boolean>(() =>
    isMobileVerticalViewport()
  );
  const isMobileLandscape = useMobileLandscape();
  const layoutMode: 'vertical' | 'landscape' | 'other' = isMobileLandscape
    ? 'landscape'
    : isMobileVertical
    ? 'vertical'
    : 'other';

  const timersRef = useRef<number[]>([]);
  const goalSectionRef = useRef<HTMLElement | null>(null);
  const pcComboBadgeRef = useRef<HTMLDivElement | null>(null);
  const pcSequenceRef = useRef<HTMLDivElement | null>(null);
  const mobileSeqRef = useRef<HTMLDivElement | null>(null);
  const powerBarRef = useRef<HTMLDivElement | null>(null);
  const cameraCleanupRef = useRef<(() => void) | null>(null);
  const returnCleanupRef = useRef<(() => void) | null>(null);
  const savedScrollYRef = useRef<number | null>(null);
  const playZoneRef = useRef<HTMLDivElement | null>(null);
  const mobilePlaySlotRefs = useRef<Record<number, HTMLElement | null>>({});
  const pcPlaySlotRefs = useRef<Record<number, HTMLElement | null>>({});
  const squadScrollRef = useRef<HTMLDivElement | null>(null);
  const squadCardRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const prevSquadRectsRef = useRef<Map<string, { rect: DOMRect; exhausted: boolean }>>(
    new Map()
  );
  const prevExhaustedSigRef = useRef<string | null>(null);
  const prevMatchSeedRef = useRef<string>(matchState.config.seed);
  const prevChanceResetKeyRef = useRef<string | null>(null);
  const prevSquadFilterRef = useRef<'ALL' | Position>(squadFilter);
  const prevLayoutModeRef = useRef<'vertical' | 'landscape' | 'other'>(layoutMode);
  const lastScrollRatioRef = useRef<number>(0);
  const flipCleanupTimersRef = useRef<number[]>([]);
  const dragPendingRef = useRef<DragPending | null>(null);
  const dragGhostRef = useRef<HTMLDivElement | null>(null);
  const dragPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const suppressClickRef = useRef(false);
  const suppressClickTimerRef = useRef<number | null>(null);
  const inspectGestureRef = useRef<{
    pointerId: number;
    card: PlayerCard;
    startX: number;
    startY: number;
    moved: boolean;
    longPressTriggered: boolean;
    timerId: number | null;
  } | null>(null);

  const applyGhostTransform = (x: number, y: number, pointerType: string) => {
    const el = dragGhostRef.current;
    if (!el) return;
    const offsetY = pointerType === 'touch' ? y - 32 : y;
    el.style.transform = `translate3d(${x}px, ${offsetY}px, 0) translate3d(-50%, -50%, 0) scale(1.09) rotate(-2deg)`;
  };

  useLayoutEffect(() => {
    if (dragSession) {
      applyGhostTransform(
        dragPosRef.current.x,
        dragPosRef.current.y,
        dragSession.pointerType
      );
    }
  }, [dragSession]);

  const triggerHaptic = (ms = 14) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore if vibration API is blocked
    }
  };

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  const clearPendingDrag = () => {
    const pending = dragPendingRef.current;
    if (pending?.longPressTimerId !== null && pending?.longPressTimerId !== undefined) {
      window.clearTimeout(pending.longPressTimerId);
    }
    dragPendingRef.current = null;
  };

  const clearInspectGesture = () => {
    const ig = inspectGestureRef.current;
    if (ig?.timerId !== null && ig?.timerId !== undefined) {
      window.clearTimeout(ig.timerId);
    }
    inspectGestureRef.current = null;
  };

  const stopCameraSequence = useCallback(() => {
    if (cameraCleanupRef.current) {
      cameraCleanupRef.current();
      cameraCleanupRef.current = null;
    }
  }, []);

  const stopReturnScroll = useCallback(() => {
    if (returnCleanupRef.current) {
      returnCleanupRef.current();
      returnCleanupRef.current = null;
    }
  }, []);

  const computeGoalTargetY = useCallback((): number => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
    const maxScrollY = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const goalEl = goalSectionRef.current;
    if (!goalEl) return 0;
    const rect = goalEl.getBoundingClientRect();
    const goalTop = rect.top + window.scrollY;
    const goalBottom = rect.bottom + window.scrollY;
    if (goalBottom <= window.innerHeight - 12) {
      return 0;
    }
    const ideal = Math.min(
      Math.max(0, goalTop - 16),
      Math.max(0, goalBottom - window.innerHeight + 16)
    );
    return Math.max(0, Math.min(maxScrollY, ideal));
  }, []);

  const computeCombosTargetY = useCallback(
    (startY: number, goalY: number): number => {
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        return goalY;
      }
      const maxScrollY = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const topEl =
        pcComboBadgeRef.current ?? pcSequenceRef.current ?? playZoneRef.current;
      const bottomEl = powerBarRef.current ?? playZoneRef.current;
      if (!topEl || !bottomEl) {
        return Math.max(goalY, Math.min(startY, Math.round((startY + goalY) * 0.5)));
      }
      const zoneTop = topEl.getBoundingClientRect().top + window.scrollY;
      const zoneBottom = bottomEl.getBoundingClientRect().bottom + window.scrollY;
      const zoneHeight = Math.max(0, zoneBottom - zoneTop);
      const vh = window.innerHeight;

      if (zoneHeight > vh - 40) {
        const tightTarget = Math.max(goalY, Math.min(startY, zoneTop - 16));
        return Math.max(0, Math.min(maxScrollY, tightTarget));
      }

      const minVisibleCombosY = Math.max(goalY, zoneBottom - vh + 24);
      const maxVisibleCombosY = Math.max(minVisibleCombosY, zoneTop - 16);
      const idealCenteredY = zoneTop - (vh - zoneHeight) * 0.42;
      const framedY = Math.max(
        minVisibleCombosY,
        Math.min(maxVisibleCombosY, idealCenteredY)
      );

      let candidateY = framedY;
      if (startY < framedY && startY > minVisibleCombosY) {
        candidateY = Math.max(
          minVisibleCombosY,
          startY - Math.min(140, (startY - goalY) * 0.4)
        );
      }

      return Math.max(goalY, Math.min(startY, maxScrollY, candidateY));
    },
    []
  );

  const startReturnScroll = useCallback(
    (targetY: number) => {
      stopReturnScroll();
      if (typeof window === 'undefined' || typeof document === 'undefined') return;
      if (!isDesktopCameraViewport()) return;

      const getClampedTarget = () => {
        const maxScrollY = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight
        );
        return Math.max(0, Math.min(maxScrollY, targetY));
      };

      const initialTarget = getClampedTarget();
      if (prefersReducedMotionQuery()) {
        instantScrollToY(initialTarget);
        return;
      }

      const startY = window.scrollY;
      if (Math.abs(startY - initialTarget) <= 1) {
        instantScrollToY(initialTarget);
        return;
      }

      let rafId = 0;
      let startTime: number | null = null;
      let currentTarget = initialTarget;

      const onUserCancel = () => {
        stopReturnScroll();
      };

      const onResize = () => {
        if (!isDesktopCameraViewport()) {
          stopReturnScroll();
          return;
        }
        currentTarget = getClampedTarget();
      };

      const cleanup = () => {
        if (rafId) window.cancelAnimationFrame(rafId);
        window.removeEventListener('wheel', onUserCancel);
        window.removeEventListener('touchstart', onUserCancel);
        window.removeEventListener('pointerdown', onUserCancel);
        window.removeEventListener('keydown', onUserCancel);
        window.removeEventListener('resize', onResize);
      };

      window.addEventListener('wheel', onUserCancel, { passive: true });
      window.addEventListener('touchstart', onUserCancel, { passive: true });
      window.addEventListener('pointerdown', onUserCancel, { passive: true });
      window.addEventListener('keydown', onUserCancel);
      window.addEventListener('resize', onResize);

      const step = (now: number) => {
        if (startTime === null) startTime = now;
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / PC_CAMERA_RETURN_MS);
        const eased = easeInOutCubic(progress);
        const nextY = startY + (currentTarget - startY) * eased;
        instantScrollToY(nextY);
        if (progress < 1) {
          rafId = window.requestAnimationFrame(step);
        } else {
          stopReturnScroll();
        }
      };

      returnCleanupRef.current = cleanup;
      rafId = window.requestAnimationFrame(step);
    },
    [stopReturnScroll]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateViewport = () => {
      setIsMobileVertical(isMobileVerticalViewport());
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      clearPendingDrag();
      clearInspectGesture();
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
      }
      if (newComboToastTimerRef.current !== null) {
        window.clearTimeout(newComboToastTimerRef.current);
      }
      stopCameraSequence();
      stopReturnScroll();
      for (const id of flipCleanupTimersRef.current) {
        window.clearTimeout(id);
      }
      flipCleanupTimersRef.current = [];
    };
  }, [stopCameraSequence, stopReturnScroll]);

  useEffect(() => {
    clearTimers();
    clearPendingDrag();
    clearInspectGesture();
    stopCameraSequence();
    stopReturnScroll();
    savedScrollYRef.current = null;
    setShotPhase('idle');
    setHighlightedCardIdx(-1);
    setHighlightedPerkIdx(-1);
    setShotSnapshot(null);
    setImpactRecord(null);
    setImpactOverlayReady(false);
    setPaloFreeze(false);
    setRevulsivosOpen(false);
    setRevivingKind(null);
    setRevivePicks([]);
    setPlaybookOpen(false);
    setDragSession(null);
    setSquadFilter('ALL');
    setInspectedCard(null);
    setPcFocusTarget('none');
  }, [matchState.config.seed, stopCameraSequence, stopReturnScroll]);

  const activePerks = perks.slice(0, maxPerkSlots);
  const isHomeGame =
    matchState.config.isHomeGame ?? opponent.isHomeGame ?? true;

  const selectedIds = matchState.selectedCardIds ?? [];
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const exhaustedIds = useMemo(
    () => matchState.exhaustedCardIds ?? [],
    [matchState.exhaustedCardIds]
  );
  const exhaustedSet = useMemo(() => new Set(exhaustedIds), [exhaustedIds]);
  const shotChainIdSet = useMemo(
    () =>
      shotPhase !== 'idle' && shotSnapshot
        ? new Set(shotSnapshot.chain.map((c) => c.id))
        : null,
    [shotPhase, shotSnapshot]
  );
  const displayedExhaustedSet = useMemo(() => {
    if (!shotChainIdSet) return exhaustedSet;
    const merged = new Set(exhaustedSet);
    shotChainIdSet.forEach((id) => merged.add(id));
    return merged;
  }, [shotChainIdSet, exhaustedSet]);

  // Firma estable del estado de agotadas para reordenar solo cuando cambia (nunca al seleccionar cartas)
  const exhaustedSignature = useMemo(
    () =>
      matchState.squad
        .map((c) => (displayedExhaustedSet.has(c.id) ? '1' : '0'))
        .join(''),
    [matchState.squad, displayedExhaustedSet]
  );

  // Orden de visualización calculado al dibujar (sin mutar runState/squad/autoguardado)
  const orderedSquad = useMemo(() => {
    const exhaustedLookup = new Set<string>();
    matchState.squad.forEach((c, idx) => {
      if (exhaustedSignature[idx] === '1') {
        exhaustedLookup.add(c.id);
      }
    });
    const available: PlayerCard[] = [];
    const exhausted: PlayerCard[] = [];
    for (const card of matchState.squad) {
      if (exhaustedLookup.has(card.id)) {
        exhausted.push(card);
      } else {
        available.push(card);
      }
    }
    return [...available, ...exhausted];
  }, [matchState.squad, exhaustedSignature]);

  const displayedSquad = useMemo(() => {
    if (squadFilter === 'ALL') return orderedSquad;
    return orderedSquad.filter((c) => c.position === squadFilter);
  }, [orderedSquad, squadFilter]);

  const availableCount = matchState.squad.length - displayedExhaustedSet.size;
  const isGoldenGoal = matchState.status === 'EXTRA_TIME';
  const shouldOfferLastBreath =
    availableCount === 0 || (isGoldenGoal && canUseEmergencyLastBreath(matchState));
  const minRequired = getMinCardsRequiredForAttack(matchState);
  const maxSelectable = getMaxCardsAllowedForAttack(matchState);
  const hasAvailableDef = matchState.squad.some(
    (c) => !displayedExhaustedSet.has(c.id) && c.position === 'DEF'
  );
  const potentialMaxForFormation =
    matchState.config.formation === '5-3-2' && hasAvailableDef
      ? Math.max(maxSelectable, 6)
      : maxSelectable;
  const maxPossible = Math.max(
    minRequired,
    Math.min(availableCount, potentialMaxForFormation)
  );
  const formationText = getLocalizedFormationText(
    matchState.config.formation,
    activeLang
  );

  const cardMap = new Map(matchState.squad.map((c) => [c.id, c]));
  const liveSelectedCards: PlayerCard[] = selectedIds
    .map((id) => cardMap.get(id))
    .filter((c): c is PlayerCard => Boolean(c));

  const activeSnapshot = shotSnapshot ?? matchState.pendingChance;
  const displayCards: PlayerCard[] =
    shotPhase !== 'idle' && activeSnapshot
      ? activeSnapshot.chain
      : liveSelectedCards;

  const activeCalc =
    impactRecord?.calculation ?? activeSnapshot?.calculation ?? null;

  const liveChanceNumber =
    matchState.history.length + 1;

  const totalRunGoals = getLiveTotalRunGoals(run);

  const livePreviewCalc =
    activeCalc ??
    (displayCards.length > 0
      ? calculateChance({
          chain: displayCards,
          formation: matchState.config.formation,
          formationChainBonusApplied: false,
          perks: activePerks,
          revulsivo: null,
          barraRivalBase: matchState.barraRivalBase,
          kickoffBarraOriginal:
            matchState.kickoffBarraOriginal ?? matchState.barraRivalBase,
          paloWearActive: Boolean(matchState.paloWearActive),
          isExtraTime: matchState.status === 'EXTRA_TIME',
          bossModifier: opponent.bossModifier ?? 'NONE',
          dailyModifierId: matchState.config.dailyModifierId ?? null,
          mutatorOverride: matchState.config.mutatorOverride ?? null,
          division: matchState.config.division,
          matchNumber: matchState.config.matchNumber,
          matchSeed: matchState.config.seed,
          enablePokerCombos: true,
          enableTacticalOrder: true,
          isHomeGame,
          chanceNumber: liveChanceNumber,
          chancesRegularTotal: matchState.chancesRegularTotal,
          infiniteSeason: matchState.config.infiniteSeason ?? run.infiniteSeason,
          totalRunGoals,
        })
      : null);

  const liveFalso9Id =
    livePreviewCalc?.falso9CardId ?? findFalso9CardId(displayCards, activePerks);
  const tacticalSeq =
    livePreviewCalc?.tacticalSequence ??
    evaluateTacticalSequence(displayCards, {
      falso9CardId: liveFalso9Id,
      bossModifier: opponent.bossModifier ?? 'NONE',
    });
  const firstParedIdx = tacticalSeq.cardRoles.findIndex(
    (r) => r.paredWithPrevious
  );
  const liveCombos =
    livePreviewCalc?.pokerCombos ??
    evaluatePokerCombos(displayCards, { falso9CardId: liveFalso9Id });

  const activeFichas = livePreviewCalc ? livePreviewCalc.finalFichas : 0;
  const activeMult = livePreviewCalc ? livePreviewCalc.finalMult : 1;
  const activePeligro = livePreviewCalc ? livePreviewCalc.peligro : 0;
  const isBossBarro = opponent.bossModifier === 'BARRO_FISICO_60';
  const discoveredComboSet = useMemo(
    () => new Set<PokerComboId>(discoveredCombos),
    [discoveredCombos]
  );
  const baseCalSum = useMemo(
    () => displayCards.reduce((sum, c) => sum + c.attributes.calidad, 0),
    [displayCards]
  );
  const shotBeatValues = useMemo<ShotBeatValues | null>(() => {
    const calc = impactRecord?.calculation ?? shotSnapshot?.calculation ?? null;
    if (!calc) return null;
    const baseVal = calc.chain.reduce((sum, c) => sum + c.attributes.calidad, 0);
    const comboVal = round2(calc.baseFichasBeforePerks * calc.baseMultBeforePerks);
    const finalVal = impactRecord?.duel.peligro ?? calc.peligro;
    return {
      base: Math.min(baseVal, comboVal),
      combo: comboVal,
      final: finalVal,
    };
  }, [impactRecord, shotSnapshot]);
  const shotBeat: ShotBarBeat =
    shotPhase === 'impact'
      ? 'impact'
      : shotPhase === 'perks'
      ? 'talents'
      : shotPhase === 'combo'
      ? 'combo'
      : shotPhase === 'cards'
      ? 'base'
      : 'idle';

  const canShoot =
    shotPhase === 'idle' &&
    minRequired > 0 &&
    liveSelectedCards.length >= minRequired &&
    liveSelectedCards.length <= maxSelectable &&
    matchState.pendingChance !== null;

  const hasInyeccionPerk = activePerks.some(
    (p) => p.specialEffect === 'INYECCION_REVIVE_2'
  );
  const canUseInyeccion =
    shotPhase === 'idle' &&
    hasInyeccionPerk &&
    !matchState.inyeccionUsedThisMatch &&
    exhaustedSet.size > 0;

  const hasSueroPerk = activePerks.some(
    (p) => p.specialEffect === 'SUERO_REVIVE_1'
  );
  const canUseSuero =
    shotPhase === 'idle' &&
    hasSueroPerk &&
    !matchState.sueroUsedThisMatch &&
    exhaustedSet.size > 0;

  const availableRevulsivos = matchState.revulsivos.filter((r) => !r.used).length;
  const armedRevulsivo =
    matchState.pendingChance?.revulsivoSlotIndex !== null &&
    matchState.pendingChance?.revulsivoSlotIndex !== undefined
      ? matchState.revulsivos[matchState.pendingChance.revulsivoSlotIndex]
      : null;

  const finishImpactCycle = useCallback(() => {
    clearTimers();
    stopCameraSequence();
    const returnTargetY = savedScrollYRef.current;
    savedScrollYRef.current = null;

    setShotPhase('idle');
    setPcFocusTarget('none');
    setHighlightedCardIdx(-1);
    setHighlightedPerkIdx(-1);
    setShotSnapshot(null);
    setImpactRecord(null);
    setImpactOverlayReady(false);
    setPaloFreeze(false);
    setRevulsivosOpen(false);
    onAdvanceAfterShot();

    if (
      returnTargetY !== null &&
      run.phase === 'IN_MATCH' &&
      isDesktopCameraViewport()
    ) {
      window.requestAnimationFrame(() => {
        startReturnScroll(returnTargetY);
      });
    }
  }, [onAdvanceAfterShot, run.phase, startReturnScroll, stopCameraSequence]);

  const handleClosePlaybook = useCallback(() => {
    setPlaybookOpen(false);
  }, []);

  useEffect(() => {
    if (shotPhase !== 'impact' || !impactRecord || !impactOverlayReady || paloFreeze) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        finishImpactCycle();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shotPhase, impactRecord, impactOverlayReady, paloFreeze, finishImpactCycle]);

  const handleToggleInyeccionMode = useCallback(() => {
    if (!canUseInyeccion) return;
    if (exhaustedSet.size <= 2) {
      playRevulsivoFx(soundEnabled);
      onActivateInyeccion(exhaustedIds);
      setRevivingKind(null);
      setRevivePicks([]);
      return;
    }
    setRevivePicks([]);
    setSquadFilter('ALL');
    setRevivingKind((prev) => (prev === 'inyeccion' ? null : 'inyeccion'));
  }, [canUseInyeccion, exhaustedIds, exhaustedSet.size, onActivateInyeccion, soundEnabled]);

  const handleToggleSueroMode = useCallback(() => {
    if (!canUseSuero) return;
    if (exhaustedSet.size === 1) {
      playRevulsivoFx(soundEnabled);
      onActivateSuero(exhaustedIds[0]);
      setRevivingKind(null);
      setRevivePicks([]);
      return;
    }
    setRevivePicks([]);
    setSquadFilter('ALL');
    setRevivingKind((prev) => (prev === 'suero' ? null : 'suero'));
  }, [canUseSuero, exhaustedIds, exhaustedSet.size, onActivateSuero, soundEnabled]);

  const computeDragHoverTarget = (
    clientX: number,
    clientY: number,
    fromIndex: number,
    source: 'play' | 'squad' = 'play',
    candidateCardId?: string
  ): DragHoverTarget | null => {
    const playEl = playZoneRef.current;
    const occupiedCount = liveSelectedCards.length;
    if (!playEl) return null;
    if (source === 'play' && occupiedCount < 2) return null;

    const pr = playEl.getBoundingClientRect();
    const insidePlay =
      clientX >= pr.left - 20 &&
      clientX <= pr.right + 20 &&
      clientY >= pr.top - 36 &&
      clientY <= pr.bottom + 36;

    if (!insidePlay) return null;

    const activeSlotRefs =
      typeof window !== 'undefined' && window.innerWidth >= 1024
        ? pcPlaySlotRefs.current
        : mobilePlaySlotRefs.current;

    if (source === 'squad') {
      const maxAllowed = getMaxCardsAllowedForAttack(matchState, candidateCardId);
      if (occupiedCount >= maxAllowed) return null;
      const slotLimit = Math.min(
        matchState.config.formation === '5-3-2' && availableCount >= 6 ? 6 : 5,
        maxAllowed
      );

      for (let i = 0; i < slotLimit; i++) {
        const slotEl = activeSlotRefs[i];
        if (!slotEl) continue;
        const sr = slotEl.getBoundingClientRect();
        if (
          clientX >= sr.left - 6 &&
          clientX <= sr.right + 6 &&
          clientY >= sr.top - 10 &&
          clientY <= sr.bottom + 10
        ) {
          return { zone: 'play', slotIndex: Math.min(i, occupiedCount) };
        }
      }

      let nearestIdx = occupiedCount;
      let bestDist = Infinity;
      for (let i = 0; i < slotLimit; i++) {
        const slotEl = activeSlotRefs[i];
        if (!slotEl) continue;
        const sr = slotEl.getBoundingClientRect();
        const centerX = sr.left + sr.width / 2;
        const dx = Math.abs(clientX - centerX);
        if (dx < bestDist) {
          bestDist = dx;
          nearestIdx = i;
        }
      }

      return { zone: 'play', slotIndex: Math.min(nearestIdx, occupiedCount) };
    }

    // 1. Impacto directo sobre alguno de los huecos ocupados
    for (let i = 0; i < occupiedCount; i++) {
      const slotEl = activeSlotRefs[i];
      if (!slotEl) continue;
      const sr = slotEl.getBoundingClientRect();
      if (
        clientX >= sr.left - 6 &&
        clientX <= sr.right + 6 &&
        clientY >= sr.top - 10 &&
        clientY <= sr.bottom + 10
      ) {
        return { zone: 'play', slotIndex: i };
      }
    }

    // 2. Ajuste al hueco ocupado más cercano dentro de la zona de jugada
    let nearestIdx = fromIndex;
    let bestDist = Infinity;
    for (let i = 0; i < occupiedCount; i++) {
      const slotEl = activeSlotRefs[i];
      if (!slotEl) continue;
      const sr = slotEl.getBoundingClientRect();
      const centerX = sr.left + sr.width / 2;
      const centerY = sr.top + sr.height / 2;
      const dist = Math.hypot(clientX - centerX, clientY - centerY);
      if (dist < bestDist) {
        bestDist = dist;
        nearestIdx = i;
      }
    }

    return { zone: 'play', slotIndex: nearestIdx };
  };

  const dragCallbacksRef = useRef({
    computeDragHoverTarget,
    onSwapSelectedCards,
    onInsertCardAt,
    onToggleCard,
    soundEnabled,
  });
  dragCallbacksRef.current = {
    computeDragHoverTarget,
    onSwapSelectedCards,
    onInsertCardAt,
    onToggleCard,
    soundEnabled,
  };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const ig = inspectGestureRef.current;
      if (ig && ig.pointerId === e.pointerId && !ig.moved && !ig.longPressTriggered) {
        const idx = e.clientX - ig.startX;
        const idy = e.clientY - ig.startY;
        if (Math.hypot(idx, idy) > 8) {
          ig.moved = true;
          if (ig.timerId !== null) {
            window.clearTimeout(ig.timerId);
            ig.timerId = null;
          }
          suppressClickRef.current = true;
        }
      }

      const pending = dragPendingRef.current;
      if (!pending || pending.pointerId !== e.pointerId) return;

      pending.lastX = e.clientX;
      pending.lastY = e.clientY;
      const dx = e.clientX - pending.startX;
      const dy = e.clientY - pending.startY;
      const dist = Math.hypot(dx, dy);

      if (!pending.engaged) {
        if (pending.source === 'squad') {
          if (dist > 8) {
            // Movimiento vertical/táctil antes de 250ms: cancelar pulsación larga y permitir scroll nativo
            if (pending.longPressTimerId !== null) {
              window.clearTimeout(pending.longPressTimerId);
              pending.longPressTimerId = null;
            }
            dragPendingRef.current = null;
          }
          return;
        }
        if (dist < 8) return;
        pending.engaged = true;
        suppressClickRef.current = true;
        if (pending.pointerType === 'touch') triggerHaptic(14);
      }

      // Direct GPU transform mutation — zero React re-renders per pointer pixel
      dragPosRef.current = { x: e.clientX, y: e.clientY };
      applyGhostTransform(e.clientX, e.clientY, pending.pointerType);

      const hoverTarget = dragCallbacksRef.current.computeDragHoverTarget(
        e.clientX,
        e.clientY,
        pending.fromIndex,
        pending.source,
        pending.card.id
      );

      setDragSession((prev) => {
        if (
          prev &&
          prev.source === pending.source &&
          prev.card.id === pending.card.id &&
          isSameHoverTarget(prev.hoverTarget, hoverTarget)
        ) {
          return prev;
        }
        return {
          source: pending.source,
          card: pending.card,
          fromIndex: pending.fromIndex,
          pointerType: pending.pointerType,
          hoverTarget,
        };
      });
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (dragPendingRef.current?.engaged) {
        e.preventDefault();
      }
    };

    const handlePointerEnd = (e: PointerEvent) => {
      const ig = inspectGestureRef.current;
      if (ig && ig.pointerId === e.pointerId) {
        if (ig.timerId !== null) {
          window.clearTimeout(ig.timerId);
          ig.timerId = null;
        }
        if (ig.moved || ig.longPressTriggered || e.type === 'pointercancel') {
          suppressClickRef.current = true;
          if (suppressClickTimerRef.current !== null) {
            window.clearTimeout(suppressClickTimerRef.current);
          }
          suppressClickTimerRef.current = window.setTimeout(() => {
            suppressClickRef.current = false;
            suppressClickTimerRef.current = null;
          }, 80);
        }
        inspectGestureRef.current = null;
      }

      const pending = dragPendingRef.current;
      if (!pending || pending.pointerId !== e.pointerId) return;

      if (pending.longPressTimerId !== null) {
        window.clearTimeout(pending.longPressTimerId);
        pending.longPressTimerId = null;
      }

      if (pending.engaged) {
        if (e.type !== 'pointercancel') {
          const hoverTarget = dragCallbacksRef.current.computeDragHoverTarget(
            e.clientX,
            e.clientY,
            pending.fromIndex,
            pending.source,
            pending.card.id
          );
          const {
            onSwapSelectedCards: swapFn,
            onInsertCardAt: insertFn,
            onToggleCard: toggleFn,
            soundEnabled: sfx,
          } = dragCallbacksRef.current;

          if (pending.source === 'squad') {
            if (hoverTarget?.zone === 'play') {
              if (insertFn) {
                insertFn(pending.card.id, hoverTarget.slotIndex);
              } else {
                toggleFn(pending.card.id);
              }
              playCardTapFx(true, sfx);
              if (pending.pointerType === 'touch') triggerHaptic(10);
            }
          } else if (hoverTarget && hoverTarget.slotIndex !== pending.fromIndex) {
            swapFn(pending.fromIndex, hoverTarget.slotIndex);
            playPerkShiftFx(sfx);
            if (pending.pointerType === 'touch') triggerHaptic(10);
          }
        }

        if (suppressClickTimerRef.current !== null) {
          window.clearTimeout(suppressClickTimerRef.current);
        }
        suppressClickTimerRef.current = window.setTimeout(() => {
          suppressClickRef.current = false;
          suppressClickTimerRef.current = null;
        }, 80);
      }

      dragPendingRef.current = null;
      setDragSession(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, []);

  const startInspectLongPress = (e: React.PointerEvent, card: PlayerCard) => {
    if (!isMobileVerticalViewport() && !isMobileLandscapeViewport() && !isCoarsePointer()) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    if (suppressClickTimerRef.current !== null) {
      window.clearTimeout(suppressClickTimerRef.current);
      suppressClickTimerRef.current = null;
    }
    suppressClickRef.current = false;
    clearInspectGesture();

    const pointerId = e.pointerId;
    const pointerType = e.pointerType;
    const timerId = window.setTimeout(() => {
      const ig = inspectGestureRef.current;
      if (!ig || ig.pointerId !== pointerId || ig.moved) return;
      ig.longPressTriggered = true;
      ig.timerId = null;
      suppressClickRef.current = true;
      clearPendingDrag();
      if (pointerType === 'touch') triggerHaptic(14);
      setInspectedCard(ig.card);
    }, 400);

    inspectGestureRef.current = {
      pointerId,
      card,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      longPressTriggered: false,
      timerId,
    };
  };

  const handleStartPlaySlotDrag = (
    e: React.PointerEvent,
    card: PlayerCard,
    fromIndex: number
  ) => {
    startInspectLongPress(e, card);

    if (shotPhase !== 'idle' || revivingKind !== null) return;
    if (liveSelectedCards.length < 2) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    clearPendingDrag();
    dragPendingRef.current = {
      source: 'play',
      card,
      fromIndex,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      engaged: false,
      longPressTimerId: null,
    };
  };

  const handleStartSquadLongPressDrag = (
    e: React.PointerEvent,
    card: PlayerCard
  ) => {
    if (isMobileVerticalViewport() || isMobileLandscapeViewport()) {
      startInspectLongPress(e, card);
      return;
    }

    if (typeof window === 'undefined' || window.innerWidth >= 768) return;
    if (shotPhase !== 'idle' || revivingKind !== null) return;
    if (exhaustedSet.has(card.id) || selectedIdSet.has(card.id)) return;
    const limitForCard = getMaxCardsAllowedForAttack(matchState, card.id);
    if (selectedIds.length >= limitForCard) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    clearPendingDrag();
    const pointerId = e.pointerId;
    const pointerType = e.pointerType;

    const timerId = window.setTimeout(() => {
      const pending = dragPendingRef.current;
      if (
        !pending ||
        pending.pointerId !== pointerId ||
        pending.source !== 'squad' ||
        pending.engaged
      ) {
        return;
      }

      pending.engaged = true;
      pending.longPressTimerId = null;
      suppressClickRef.current = true;
      dragPosRef.current = { x: pending.lastX, y: pending.lastY };
      if (pointerType === 'touch') triggerHaptic(18);

      const hoverTarget = dragCallbacksRef.current.computeDragHoverTarget(
        pending.lastX,
        pending.lastY,
        -1,
        'squad',
        card.id
      );

      setDragSession({
        source: 'squad',
        card,
        fromIndex: -1,
        pointerType,
        hoverTarget,
      });
    }, 250);

    dragPendingRef.current = {
      source: 'squad',
      card,
      fromIndex: -1,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      pointerId,
      pointerType,
      engaged: false,
      longPressTimerId: timerId,
    };
  };

  const handleCardTap = (card: PlayerCard) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (shotPhase !== 'idle') return;

    if (revivingKind !== null) {
      if (!exhaustedSet.has(card.id)) return;
      if (revivingKind === 'suero') {
        playRevulsivoFx(soundEnabled);
        onActivateSuero(card.id);
        setRevivingKind(null);
        setRevivePicks([]);
        return;
      }

      const alreadyPicked = revivePicks.includes(card.id);
      const nextPicks = alreadyPicked
        ? revivePicks.filter((id) => id !== card.id)
        : [...revivePicks, card.id];
      playCardTapFx(!alreadyPicked, soundEnabled);

      const targetCount = Math.min(2, exhaustedSet.size);
      if (nextPicks.length >= targetCount) {
        playRevulsivoFx(soundEnabled);
        onActivateInyeccion(nextPicks);
        setRevivingKind(null);
        setRevivePicks([]);
      } else {
        setRevivePicks(nextPicks);
      }
      return;
    }

    if (exhaustedSet.has(card.id)) return;

    const currentlySelected = selectedIdSet.has(card.id);
    const limitForCard = getMaxCardsAllowedForAttack(matchState, card.id);
    if (!currentlySelected && selectedIds.length >= limitForCard) return;

    playCardTapFx(!currentlySelected, soundEnabled);
    onToggleCard(card.id);
  };

  const handleReorderPerks = useCallback(
    (fromIdx: number, toIdx: number) => {
      if (shotPhase !== 'idle') return;
      playPerkShiftFx(soundEnabled);
      onReorderPerks(fromIdx, toIdx);
    },
    [onReorderPerks, shotPhase, soundEnabled]
  );

  const handleShoot = () => {
    if (!canShoot || !matchState.pendingChance) return;

    clearTimers();
    stopCameraSequence();
    stopReturnScroll();
    savedScrollYRef.current = null;
    setRevulsivosOpen(false);
    setRevivingKind(null);
    setRevivePicks([]);
    const snapshot = matchState.pendingChance;
    setShotSnapshot(snapshot);
    setImpactRecord(null);
    setImpactOverlayReady(false);

    const isDesktop = isDesktopCameraViewport();
    const isMland = isMobileLandscapeViewport();
    const reducedMotion = prefersReducedMotionQuery();

    const totalCards = snapshot.chain.length;
    const hasCombos = (snapshot.calculation.pokerCombos?.length ?? 0) > 0;
    const activePerksCount = activePerks.length;
    const pace = reducedMotion ? 1 : COMBO_PACE;

    const cardStepMs = Math.round(BASE_CARD_STEP_MS * pace);
    const comboPreGapMs = Math.round(BASE_COMBO_PRE_GAP_MS * pace);
    const noComboGapMs = Math.round(BASE_NO_COMBO_GAP_MS * pace);
    const comboDurationMs = hasCombos
      ? Math.round(BASE_COMBO_DURATION_MS * pace)
      : 0;
    const perkStepMs = Math.round(BASE_PERK_STEP_MS * pace);
    const postComboPauseMs = Math.round(BASE_POST_COMBO_PAUSE_MS * pace);

    let impactTriggered = false;
    const triggerImpactNow = () => {
      if (impactTriggered) return;
      impactTriggered = true;
      setHighlightedCardIdx(-1);
      setHighlightedPerkIdx(-1);
      playShotKickFx(soundEnabled);
      const record = onExecuteDuel();
      if (record) {
        const activatedCombos = record.calculation.pokerCombos ?? [];
        if (activatedCombos.length > 0) {
          const { discoveredIds, newlyDiscovered } = markCombosDiscovered(
            activatedCombos.map((c) => c.id)
          );
          if (newlyDiscovered.length > 0) {
            setDiscoveredCombos(discoveredIds);
            const names = activatedCombos
              .filter((c) => newlyDiscovered.includes(c.id))
              .map((c) => localizeComboName(c, activeLang));
            setNewComboToast(names);
            if (newComboToastTimerRef.current !== null) {
              window.clearTimeout(newComboToastTimerRef.current);
            }
            newComboToastTimerRef.current = window.setTimeout(() => {
              setNewComboToast(null);
              newComboToastTimerRef.current = null;
            }, 3200);
          }
        }
        setImpactRecord(record);
        setShotPhase('impact');

        if (record.isExtraTime) {
          if (record.duel.outcome === 'GOL') {
            setPaloFreeze(false);
            playDuelOutcomeFx('GOL', soundEnabled);
            onGoalCoinsBurst?.();
            if ((record.instantCoinsEarned ?? 0) > 0) {
              playShopCoinFx(soundEnabled);
            }
            const finishTimer = window.setTimeout(() => {
              finishImpactCycle();
            }, 1550);
            timersRef.current.push(finishTimer);
          } else if (record.duel.outcome === 'PALO') {
            setPaloFreeze(true);
            playDuelOutcomeFx('PALO', soundEnabled);
            const unfreezeTimer = window.setTimeout(() => {
              setPaloFreeze(false);
            }, 320);
            const finishTimer = window.setTimeout(() => {
              finishImpactCycle();
            }, 850);
            timersRef.current.push(unfreezeTimer, finishTimer);
          } else {
            setPaloFreeze(false);
            playDuelOutcomeFx('PARADA', soundEnabled);
            const finishTimer = window.setTimeout(() => {
              finishImpactCycle();
            }, 750);
            timersRef.current.push(finishTimer);
          }
        } else if (record.duel.outcome === 'PALO') {
          // Pausa dramática de impacto (0.3s freeze-frame) antes de sacudir y mostrar ¡AL PALO!
          setPaloFreeze(true);
          playDuelOutcomeFx('PALO', soundEnabled);
          const unfreezeTimer = window.setTimeout(() => {
            setPaloFreeze(false);
            setImpactOverlayReady(true);
          }, 320);
          timersRef.current.push(unfreezeTimer);
        } else {
          setPaloFreeze(false);
          playDuelOutcomeFx(record.duel.outcome, soundEnabled);
          if (record.duel.outcome === 'GOL') {
            onGoalCoinsBurst?.();
          }
          if ((record.instantCoinsEarned ?? 0) > 0) {
            playShopCoinFx(soundEnabled);
          }
          // Esperar a que termine la transición de balón y portero (300ms) antes de mostrar el cartel
          const revealTimer = window.setTimeout(() => {
            setImpactOverlayReady(true);
          }, 320);
          timersRef.current.push(revealTimer);
        }
      } else {
        finishImpactCycle();
      }
    };

    let cursorMs = 0;
    let runDesktopTwoStepCamera = false;
    let runDesktopSoftFocus = false;

    if (isDesktop) {
      const shouldUseProgrammaticScroll =
        typeof window !== 'undefined' &&
        typeof document !== 'undefined' &&
        (window.innerHeight < 600 ||
          document.documentElement.scrollHeight > window.innerHeight + 2);

      if (shouldUseProgrammaticScroll) {
        const startScrollY = window.scrollY;
        const initialGoalY = computeGoalTargetY();
        if (startScrollY > initialGoalY + 2) {
          savedScrollYRef.current = startScrollY;
          if (reducedMotion) {
            instantScrollToY(initialGoalY);
            setShotPhase('cards');
          } else {
            runDesktopTwoStepCamera = true;
            setShotPhase('prepare');
            cursorMs = PC_CAMERA_CARDS_START_MS;
          }
        } else {
          setShotPhase('cards');
        }
      } else {
        runDesktopSoftFocus = true;
        setPcFocusTarget('combos');
        setShotPhase('prepare');
        cursorMs = reducedMotion ? 180 : PC_CAMERA_CARDS_START_MS;
      }
    } else if (isMland) {
      runDesktopSoftFocus = true;
      setPcFocusTarget('combos');
      setShotPhase('prepare');
      cursorMs = reducedMotion ? 180 : PC_CAMERA_CARDS_START_MS;
    } else {
      const hasPageScroll =
        typeof window !== 'undefined' &&
        typeof document !== 'undefined' &&
        (window.scrollY > 0 ||
          document.documentElement.scrollHeight > window.innerHeight + 1);

      if (hasPageScroll && !reducedMotion) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setShotPhase('prepare');
        cursorMs = 200;
      } else {
        if (hasPageScroll && reducedMotion) {
          instantScrollToY(0);
        }
        setShotPhase('cards');
      }
    }

    // 1. Selected cards ignite in order
    for (let i = 0; i < totalCards; i++) {
      const delay = cursorMs;
      const t = window.setTimeout(() => {
        setShotPhase('cards');
        setHighlightedCardIdx(i);
        playCardStepFx(i, soundEnabled);
      }, delay);
      timersRef.current.push(t);
      cursorMs += cardStepMs;
    }

    // 2. Combo badge flashes
    if (hasCombos) {
      const comboDelay = cursorMs + comboPreGapMs;
      const comboTimer = window.setTimeout(() => {
        setHighlightedCardIdx(-1);
        setShotPhase('combo');
        playComboFlashFx(soundEnabled);
      }, comboDelay);
      timersRef.current.push(comboTimer);
      cursorMs = comboDelay + comboDurationMs;
    } else {
      cursorMs += noComboGapMs;
    }

    // 3. Perks multiply sequentially left-to-right with ascending sounds
    for (let p = 0; p < activePerksCount; p++) {
      const pDelay = cursorMs;
      const perkTimer = window.setTimeout(() => {
        setHighlightedCardIdx(-1);
        setShotPhase('perks');
        setHighlightedPerkIdx(p);
        playCardStepFx(totalCards + p, soundEnabled);
      }, pDelay);
      timersRef.current.push(perkTimer);
      cursorMs += perkStepMs;
    }

    // 4. Total Peligro slams into the rival Defense Bar!
    const naturalImpactDelay = cursorMs + postComboPauseMs;
    const minCameraHoldEndMs =
      PC_CAMERA_TO_COMBOS_MS + Math.round(PC_CAMERA_HOLD_COMBOS_MS * pace);
    const cameraHoldEndMs = Math.max(minCameraHoldEndMs, naturalImpactDelay);
    const cameraTotalMs = cameraHoldEndMs + PC_CAMERA_TO_GOAL_MS;
    const impactDelay =
      runDesktopTwoStepCamera || runDesktopSoftFocus
        ? cameraTotalMs
        : naturalImpactDelay;

    if (runDesktopSoftFocus) {
      const shiftGoalTimer = window.setTimeout(() => {
        setPcFocusTarget('goal');
      }, cameraHoldEndMs);
      timersRef.current.push(shiftGoalTimer);
    }

    const impactTimer = window.setTimeout(() => {
      if (runDesktopTwoStepCamera) {
        stopCameraSequence();
        instantScrollToY(computeGoalTargetY());
      } else if (runDesktopSoftFocus) {
        stopCameraSequence();
        setPcFocusTarget('goal');
      }
      triggerImpactNow();
    }, impactDelay);

    timersRef.current.push(impactTimer);

    // 5a. Foco suave de cámara en PC (>= 1024px dentro de 100dvh): permite saltar al foco de portería con toque o tecla
    if (runDesktopSoftFocus) {
      let armRafId = 0;
      let skipListenersAttached = false;

      const skipToGoal = () => {
        stopCameraSequence();
        clearTimers();
        setPcFocusTarget('goal');
        triggerImpactNow();
      };

      const onSkipInput = (e: PointerEvent) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        e.stopPropagation();
        skipToGoal();
      };

      const onSkipKeyDown = (e: KeyboardEvent) => {
        if (e.repeat) return;
        if (
          e.key === 'Shift' ||
          e.key === 'Control' ||
          e.key === 'Alt' ||
          e.key === 'Meta' ||
          e.key === 'CapsLock'
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        skipToGoal();
      };

      const onResize = () => {
        if (!isDesktopCameraViewport() && !isMobileLandscapeViewport()) {
          setPcFocusTarget('none');
          stopCameraSequence();
        }
      };

      const cleanup = () => {
        if (armRafId) window.cancelAnimationFrame(armRafId);
        if (skipListenersAttached) {
          window.removeEventListener('pointerdown', onSkipInput, true);
          window.removeEventListener('keydown', onSkipKeyDown, true);
        }
        window.removeEventListener('resize', onResize);
      };

      window.addEventListener('resize', onResize);
      armRafId = window.requestAnimationFrame(() => {
        if (cameraCleanupRef.current !== cleanup) return;
        window.addEventListener('pointerdown', onSkipInput, true);
        window.addEventListener('keydown', onSkipKeyDown, true);
        skipListenersAttached = true;
      });
      cameraCleanupRef.current = cleanup;
    }

    // 5b. Alternativa scroll programático en PC solo si la ventana es menor a ~600 px de alto o tiene scroll
    if (runDesktopTwoStepCamera) {
      const startY = window.scrollY;
      let goalY = computeGoalTargetY();
      let combosY = computeCombosTargetY(startY, goalY);
      let rafId = 0;
      let armRafId = 0;
      let startTime: number | null = null;
      let skipListenersAttached = false;

      const skipToGoal = () => {
        stopCameraSequence();
        instantScrollToY(computeGoalTargetY());
        clearTimers();
        triggerImpactNow();
      };

      const onSkipInput = (e: PointerEvent) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        e.stopPropagation();
        skipToGoal();
      };

      const onSkipKeyDown = (e: KeyboardEvent) => {
        if (e.repeat) return;
        if (
          e.key === 'Shift' ||
          e.key === 'Control' ||
          e.key === 'Alt' ||
          e.key === 'Meta' ||
          e.key === 'CapsLock'
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        skipToGoal();
      };

      const onResize = () => {
        if (!isDesktopCameraViewport()) {
          savedScrollYRef.current = null;
          stopCameraSequence();
          return;
        }
        const maxScrollY = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight
        );
        if (savedScrollYRef.current !== null) {
          savedScrollYRef.current = Math.max(
            0,
            Math.min(maxScrollY, savedScrollYRef.current)
          );
        }
        goalY = computeGoalTargetY();
        combosY = computeCombosTargetY(startY, goalY);
      };

      const cleanup = () => {
        if (rafId) window.cancelAnimationFrame(rafId);
        if (armRafId) window.cancelAnimationFrame(armRafId);
        if (skipListenersAttached) {
          window.removeEventListener('pointerdown', onSkipInput, true);
          window.removeEventListener('keydown', onSkipKeyDown, true);
        }
        window.removeEventListener('resize', onResize);
      };

      window.addEventListener('resize', onResize);
      armRafId = window.requestAnimationFrame(() => {
        if (cameraCleanupRef.current !== cleanup) return;
        window.addEventListener('pointerdown', onSkipInput, true);
        window.addEventListener('keydown', onSkipKeyDown, true);
        skipListenersAttached = true;
      });

      const step = (now: number) => {
        if (startTime === null) startTime = now;
        const elapsed = now - startTime;

        if (elapsed < PC_CAMERA_TO_COMBOS_MS) {
          const t = elapsed / PC_CAMERA_TO_COMBOS_MS;
          const y = startY + (combosY - startY) * easeInOutCubic(t);
          instantScrollToY(y);
          rafId = window.requestAnimationFrame(step);
          return;
        }

        if (elapsed < cameraHoldEndMs) {
          instantScrollToY(combosY);
          rafId = window.requestAnimationFrame(step);
          return;
        }

        const phase2Elapsed = elapsed - cameraHoldEndMs;
        if (phase2Elapsed < PC_CAMERA_TO_GOAL_MS) {
          const t = phase2Elapsed / PC_CAMERA_TO_GOAL_MS;
          const y = combosY + (goalY - combosY) * easeInOutCubic(t);
          instantScrollToY(y);
          rafId = window.requestAnimationFrame(step);
          return;
        }

        instantScrollToY(goalY);
        stopCameraSequence();
      };

      cameraCleanupRef.current = cleanup;
      rafId = window.requestAnimationFrame(step);
    }
  };

  const handleToggleRevulsivoSlot = (slotIdx: number) => {
    if (shotPhase !== 'idle' || !matchState.pendingChance) return;
    const rev = matchState.revulsivos[slotIdx];
    if (isRevulsivoBlockedByBoss(rev, opponent.bossModifier)) return;
    const isCurrentlySelected =
      matchState.pendingChance.revulsivoSlotIndex === slotIdx;
    onSelectRevulsivo(isCurrentlySelected ? null : slotIdx);
    if (!isCurrentlySelected) {
      playRevulsivoFx(soundEnabled);
      setRevulsivosOpen(false);
    }
  };

  const isGolImpact =
    shotPhase === 'impact' && impactRecord?.duel.outcome === 'GOL';
  const isGoldenGoalWin = isGolImpact && Boolean(impactRecord?.isExtraTime);
  const isPaloShudder =
    shotPhase === 'impact' &&
    impactRecord?.duel.outcome === 'PALO' &&
    !paloFreeze;
  const isParadaShudder =
    shotPhase === 'impact' && impactRecord?.duel.outcome === 'PARADA';

  const arenaShakeClass = isGolImpact
    ? 'animate-goal-shake-violent'
    : isPaloShudder || isParadaShudder
    ? 'animate-camera-shudder'
    : '';

  const goalStage =
    shotPhase === 'impact'
      ? 'impact'
      : shotPhase === 'idle' || shotPhase === 'prepare'
      ? 'idle'
      : 'buildup';

  const currentChanceDisplay =
    shotPhase !== 'idle' && shotSnapshot
      ? shotSnapshot.chanceNumber
      : Math.min(
          matchState.history.length + 1,
          matchState.status === 'EXTRA_TIME'
            ? matchState.chancesRegularTotal + 1
            : matchState.chancesRegularTotal
        );

  const mutatorDisabledCardSet = useMemo(() => {
    const filter = evaluateMutatorCardFilter(matchState);
    return new Set(filter?.disabledCardIds ?? []);
  }, [matchState]);

  const isClimaxAttack = currentChanceDisplay >= matchState.chancesRegularTotal;

  const mobilePlayCols =
    matchState.config.formation === '5-3-2' && availableCount >= 6 ? 6 : 5;

  const updateSquadScrollFade = useCallback(() => {
    const el = squadScrollRef.current;
    if (!el) return;
    const hasVOverflow = el.scrollHeight > el.clientHeight + 4;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 4;
    setShowSquadBottomFade(hasVOverflow && !atBottom);

    const hasHOverflow = el.scrollWidth > el.clientWidth + 4;
    const atRight = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    setShowSquadRightFade(hasHOverflow && !atRight);
  }, []);

  const updateSeqFade = useCallback(() => {
    const el = mobileSeqRef.current;
    if (!el) {
      setSeqFade((prev) =>
        prev.left || prev.right ? { left: false, right: false } : prev
      );
      return;
    }
    const hasOverflow = el.scrollWidth > el.clientWidth + 3;
    const left = hasOverflow && el.scrollLeft > 3;
    const right = hasOverflow && el.scrollLeft + el.clientWidth < el.scrollWidth - 3;
    setSeqFade((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right }
    );
  }, []);

  const displayCardsSig = displayCards.map((c) => c.id).join(',');

  useLayoutEffect(() => {
    updateSeqFade();
  }, [displayCardsSig, layoutMode, updateSeqFade]);

  useEffect(() => {
    let rafId = 0;
    const scheduleUpdate = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        updateSeqFade();
      });
    };

    const seqEl = mobileSeqRef.current;
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(scheduleUpdate)
        : null;
    if (ro && seqEl) ro.observe(seqEl);
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [updateSeqFade]);

  useEffect(() => {
    if (shotPhase !== 'cards' || highlightedCardIdx < 0) return;
    const seqEl = mobileSeqRef.current;
    if (!seqEl) return;
    const badge = seqEl.querySelector<HTMLElement>(
      `[data-seq-idx="${highlightedCardIdx}"]`
    );
    if (!badge) return;
    const targetLeft = Math.max(
      0,
      badge.offsetLeft - seqEl.clientWidth / 2 + badge.offsetWidth / 2
    );
    seqEl.scrollTo({
      left: targetLeft,
      behavior: prefersReducedMotionQuery() ? 'auto' : 'smooth',
    });
  }, [shotPhase, highlightedCardIdx]);

  const captureSquadRects = useCallback(() => {
    const nextMap = new Map<string, { rect: DOMRect; exhausted: boolean }>();
    orderedSquad.forEach((card) => {
      const el = squadCardRefs.current[card.id];
      if (el) {
        nextMap.set(card.id, {
          rect: el.getBoundingClientRect(),
          exhausted: displayedExhaustedSet.has(card.id),
        });
      }
    });
    prevSquadRectsRef.current = nextMap;
  }, [orderedSquad, displayedExhaustedSet]);

  const chanceResetKey = `${matchState.config.seed}:${matchState.history.length}:${matchState.status}`;

  const resetSquadScrollToStart = useCallback(() => {
    lastScrollRatioRef.current = 0;
    const el = squadScrollRef.current;
    if (el) {
      el.scrollLeft = 0;
      el.scrollTop = 0;
      if (typeof el.scrollTo === 'function') {
        el.scrollTo({ left: 0, top: 0, behavior: 'auto' });
      }
    }
    window.requestAnimationFrame(() => {
      const target = squadScrollRef.current;
      if (target) {
        target.scrollLeft = 0;
        target.scrollTop = 0;
        if (typeof target.scrollTo === 'function') {
          target.scrollTo({ left: 0, top: 0, behavior: 'auto' });
        }
      }
      updateSquadScrollFade();
    });
  }, [updateSquadScrollFade]);

  useLayoutEffect(() => {
    const seedChanged = prevMatchSeedRef.current !== matchState.config.seed;
    const sigChanged =
      prevExhaustedSigRef.current !== null &&
      prevExhaustedSigRef.current !== exhaustedSignature;
    const newChanceStarted =
      shotPhase === 'idle' &&
      prevChanceResetKeyRef.current !== null &&
      prevChanceResetKeyRef.current !== chanceResetKey;

    if (shotPhase === 'idle') {
      prevChanceResetKeyRef.current = chanceResetKey;
    }

    if (seedChanged || prevExhaustedSigRef.current === null) {
      prevMatchSeedRef.current = matchState.config.seed;
      prevExhaustedSigRef.current = exhaustedSignature;
      prevChanceResetKeyRef.current = chanceResetKey;
      resetSquadScrollToStart();
      updateSquadScrollFade();
      captureSquadRects();
      return;
    }

    if (newChanceStarted && !sigChanged) {
      resetSquadScrollToStart();
      updateSquadScrollFade();
      captureSquadRects();
      return;
    }

    if (!sigChanged) {
      captureSquadRects();
      return;
    }

    prevExhaustedSigRef.current = exhaustedSignature;

    // 1. Volver al inicio de la plantilla tras nueva ocasión (móvil/tablet/PC) o tras reordenar agotadas (tablet/PC)
    if (!isMobileVertical && !isMobileLandscape) {
      resetSquadScrollToStart();
    } else if (newChanceStarted) {
      resetSquadScrollToStart();
    }
    updateSquadScrollFade();

    // 2. Transición suave FLIP usando estrictamente transform y opacity
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!prefersReducedMotion && prevSquadRectsRef.current.size > 0) {
      for (const timerId of flipCleanupTimersRef.current) {
        window.clearTimeout(timerId);
      }
      flipCleanupTimersRef.current = [];

      const animatedEls: Array<{ el: HTMLButtonElement; targetOpacity: string }> = [];
      orderedSquad.forEach((card) => {
        const el = squadCardRefs.current[card.id];
        const prev = prevSquadRectsRef.current.get(card.id);
        if (!el || !prev) return;
        const nextRect = el.getBoundingClientRect();
        const dx = prev.rect.left - nextRect.left;
        const dy = prev.rect.top - nextRect.top;
        const origIdx = matchState.squad.findIndex((s) => s.id === card.id);
        const isNowExhausted = origIdx >= 0 && exhaustedSignature[origIdx] === '1';
        const exhaustedChanged = prev.exhausted !== isNowExhausted;

        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5 || exhaustedChanged) {
          el.style.transition = 'none';
          if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
            el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
          }
          if (exhaustedChanged) {
            el.style.opacity = prev.exhausted ? '0.45' : '1';
          }
          void el.getBoundingClientRect();
          animatedEls.push({
            el,
            targetOpacity: isNowExhausted ? '0.45' : '',
          });
        }
      });

      if (animatedEls.length > 0) {
        window.requestAnimationFrame(() => {
          animatedEls.forEach(({ el, targetOpacity }) => {
            el.style.transition =
              'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease-out';
            el.style.transform = '';
            el.style.opacity = targetOpacity;
          });
        });

        const cleanupTimer = window.setTimeout(() => {
          animatedEls.forEach(({ el }) => {
            el.style.transition = '';
            el.style.transform = '';
            el.style.opacity = '';
          });
          captureSquadRects();
        }, 350);
        flipCleanupTimersRef.current.push(cleanupTimer);
        return;
      }
    }

    captureSquadRects();
  }, [
    matchState.config.seed,
    matchState.squad,
    chanceResetKey,
    shotPhase,
    isMobileVertical,
    isMobileLandscape,
    exhaustedSignature,
    orderedSquad,
    resetSquadScrollToStart,
    updateSquadScrollFade,
    captureSquadRects,
  ]);

  useLayoutEffect(() => {
    const filterChanged = prevSquadFilterRef.current !== squadFilter;
    const modeChanged = prevLayoutModeRef.current !== layoutMode;
    if (!filterChanged && !modeChanged) return;

    prevSquadFilterRef.current = squadFilter;
    prevLayoutModeRef.current = layoutMode;

    const el = squadScrollRef.current;
    if (el) {
      if (filterChanged) {
        el.scrollLeft = 0;
        el.scrollTop = 0;
        lastScrollRatioRef.current = 0;
      } else if (modeChanged) {
        const ratio = lastScrollRatioRef.current;
        window.requestAnimationFrame(() => {
          const target = squadScrollRef.current;
          if (!target) return;
          if (layoutMode === 'vertical') {
            const maxX = Math.max(0, target.scrollWidth - target.clientWidth);
            target.scrollLeft = Math.round(ratio * maxX);
            target.scrollTop = 0;
          } else {
            const maxY = Math.max(0, target.scrollHeight - target.clientHeight);
            target.scrollTop = Math.round(ratio * maxY);
            target.scrollLeft = 0;
          }
          updateSquadScrollFade();
          captureSquadRects();
        });
      }
    }
    updateSquadScrollFade();
    captureSquadRects();
  }, [squadFilter, layoutMode, updateSquadScrollFade, captureSquadRects]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      updateSquadScrollFade();
      captureSquadRects();
    });
    const el = squadScrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      return () => window.cancelAnimationFrame(raf);
    }
    const ro = new ResizeObserver(() => {
      updateSquadScrollFade();
      captureSquadRects();
    });
    ro.observe(el);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [
    updateSquadScrollFade,
    captureSquadRects,
    matchState.config.seed,
    matchState.squad.length,
    displayedSquad.length,
    liveSelectedCards.length,
    liveCombos.length,
    revivingKind,
  ]);

  const getPcFocusClass = (zone: 'combos' | 'goal' | 'other') => {
    if (pcFocusTarget === 'none') return 'pc-focus-zone';
    if (zone !== 'other' && pcFocusTarget === zone) {
      return 'pc-focus-zone pc-focus-active';
    }
    return 'pc-focus-zone pc-focus-dim';
  };

  return (
    <div
      className={
        isMobileLandscape
          ? `gpu-layer relative h-full flex-1 min-h-0 grid grid-cols-[minmax(0,58fr)_minmax(0,42fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] gap-x-1.5 gap-y-[3px] overflow-hidden ${arenaShakeClass}`
          : `gpu-layer relative h-full flex-1 min-h-0 flex flex-col justify-start mobile-arena-stack pc-screen-lock pc:grid pc:grid-cols-12 pc:grid-rows-[auto_minmax(0,1fr)] pc:gap-x-[clamp(10px,1.2vw,16px)] pc:gap-y-[clamp(6px,1dvh,10px)] pc:overflow-visible ${arenaShakeClass}`
      }
    >
      {/* Aviso breve al descubrir un combo nuevo */}
      {newComboToast && newComboToast.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed top-14 sm:top-16 left-1/2 -translate-x-1/2 z-[80] px-3.5 py-2 rounded-2xl bg-gradient-to-r from-[#fef08a] via-[#facc15] to-[#eab308] text-slate-950 border-2 border-white shadow-[0_8px_24px_rgba(250,204,21,0.55)] flex items-center gap-2 font-display text-xs sm:text-sm font-black tracking-wide animate-goal-banner whitespace-nowrap"
        >
          <Sparkles className="w-4 h-4 text-amber-950 shrink-0" aria-hidden="true" />
          <span>{t('arena.newComboDiscovered')}</span>
          <span className="px-2 py-0.5 rounded-lg bg-slate-950/90 text-[#ffd700] font-mono-tabular text-[11px]">
            {newComboToast.join(' + ')}
          </span>
        </div>
      )}

      {/* Destello Blanco -> Esmeralda a Pantalla Completa en ¡¡GOLAZO!! (Portal fuera de .gpu-layer) */}
      {isGolImpact &&
        !isGoldenGoalWin &&
        (typeof document !== 'undefined'
          ? createPortal(
              <>
                <div
                  aria-hidden="true"
                  className="gpu-layer pointer-events-none fixed inset-0 z-[60] bg-gradient-to-b from-white/85 via-emerald-300/60 to-emerald-500/35 animate-goal-flash"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none fixed inset-0 z-[55] bg-[radial-gradient(circle_at_50%_35%,rgba(52,211,153,0.3),rgba(255,215,0,0.14)_45%,transparent_72%)]"
                />
              </>,
              document.body
            )
          : null)}

      {/* Celebración breve "¡GOL DE ORO!" (~1,5 s) con destello dorado antes del flujo normal de victoria */}
      {isGoldenGoalWin && (
        <GoldenGoalCelebration
          golesUsuario={matchState.golesUsuario}
          golesRival={matchState.golesRival}
          rivalName={opponent.rivalName}
          lang={activeLang}
        />
      )}

      {/* Sutil atmósfera de lluvia/barro en el campo contra el Jefe Barro F.C. */}
      {opponent.bossModifier === 'BARRO_FISICO_60' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-3xl opacity-55"
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_40%_at_50%_88%,rgba(92,58,28,0.28),transparent_70%)]" />
        </div>
      )}

      {/* CONTENEDOR SUPERIOR (en móvil permite scroll de seguridad si el viewport es diminuto sin mover la barra inferior; en móvil horizontal y PC es contents) */}
      <div
        className={
          isMobileLandscape
            ? 'contents'
            : 'mobile-arena-upper flex-1 min-h-0 flex flex-col overflow-y-auto [overflow-anchor:none] md:overflow-visible pc:contents no-scrollbar'
        }
      >
      {/* 1. PERKS RACK REORDENABLE + INSPECTOR/VENTA (en tablet y PC; en móvil < 768px y apaisado vive en cabecera) */}
      {!isMobileLandscape && (
        <div className={`mobile-landscape-hide-rack hidden md:block shrink-0 w-full min-w-0 pc:col-span-12 pc:row-start-1 ${getPcFocusClass('combos')}`}>
          <PerksMedalRack
            perks={perks}
            maxSlots={maxPerkSlots}
            activePerkIndex={highlightedPerkIdx}
            pulseActive={shotPhase === 'perks'}
            locked={shotPhase !== 'idle'}
            isHomeGame={isHomeGame}
            inyeccionUsed={Boolean(matchState.inyeccionUsedThisMatch)}
            sueroUsed={Boolean(matchState.sueroUsedThisMatch)}
            exhaustedCount={exhaustedSet.size}
            revivingKind={revivingKind}
            bossModifier={opponent.bossModifier}
            totalRunGoals={totalRunGoals}
            lang={activeLang}
            onTriggerInyeccion={handleToggleInyeccionMode}
            onTriggerSuero={handleToggleSueroMode}
            onReorderPerks={handleReorderPerks}
            onSellPerk={onSellPerk}
          />
        </div>
      )}

      {/* COLUMNA IZQUIERDA EN PC / MÓVIL HORIZONTAL */}
      <div
        className={
          isMobileLandscape
            ? 'contents'
            : 'contents pc:flex pc:flex-col pc:col-span-5 pc:row-start-2 pc:min-w-0 pc:min-h-0 pc:h-full pc:gap-[clamp(8px,1.25dvh,14px)] pc:overflow-visible'
        }
      >
      {isMobileLandscape && landscapeTopBar ? (
        <div className={`col-start-1 row-start-1 shrink-0 min-w-0 ${getPcFocusClass('other')}`}>
          {landscapeTopBar}
        </div>
      ) : null}

      {/* 2. PORTERÍA RIVAL Y BARRA DE DEFENSA */}
      <div
        className={
          isMobileLandscape
            ? `col-start-1 row-start-2 flex flex-col flex-1 min-h-0 min-w-0 w-full ${getPcFocusClass('goal')}`
            : `contents pc:flex pc:flex-col pc:flex-1 pc:min-h-0 pc:min-w-0 pc:w-full ${getPcFocusClass('goal')}`
        }
      >
        <OpponentGoal
          sectionRef={goalSectionRef}
          opponent={opponent}
          barraRivalBase={matchState.barraRivalBase}
          kickoffBarraOriginal={matchState.kickoffBarraOriginal}
          maletinApplied={Boolean(matchState.maletinApplied)}
          paloWearActive={Boolean(matchState.paloWearActive)}
          adjustedDefensePreview={
            livePreviewCalc?.adjustedBarraRival ??
            (() => {
              let pct = 0;
              if (matchState.paloWearActive) pct -= 0.1;
              if (
                opponent.bossModifier === 'GALACTICOS_LAST_CHANCE_25' &&
                (liveChanceNumber >= Math.max(1, matchState.chancesRegularTotal) ||
                  matchState.status === 'EXTRA_TIME')
              ) {
                pct += 0.25;
              }
              if (pct === 0) return null;
              const orig =
                matchState.kickoffBarraOriginal ?? matchState.barraRivalBase;
              return round2(
                Math.max(orig * 0.25, matchState.barraRivalBase * (1 + pct))
              );
            })()
          }
          effectiveBarPreview={
            impactRecord ? impactRecord.duel.barraEfectiva : null
          }
          shotPeligro={impactRecord ? impactRecord.duel.peligro : activePeligro}
          shotStage={goalStage}
          shotBeat={shotBeat}
          shotBeatValues={shotBeatValues}
          selectedCardsCount={liveSelectedCards.length}
          outcome={impactRecord?.duel.outcome ?? null}
          currentChanceNumber={currentChanceDisplay}
          chancesRegularTotal={matchState.chancesRegularTotal}
          dailyModifierId={matchState.config.dailyModifierId ?? null}
          activeMult={impactRecord ? impactRecord.calculation.finalMult : activeMult}
          isExtraTime={matchState.status === 'EXTRA_TIME'}
          rivalGoals={matchState.golesRival}
          compact
        />
      </div>

      {/* CIFRAS DE POTENCIA Y BOTONES EN COLUMNA IZQUIERDA (SOLO PC >= 1024px) */}
      <div className={`${isMobileLandscape ? 'hidden' : 'hidden pc:flex'} pc:flex-col pc:gap-[clamp(8px,1.2dvh,12px)] pc:shrink-0 w-full min-w-0 relative`}>
        {/* Marcador de potencia en PC: pre-disparo solo CAL base + Combo descubierto (sin spoiler de PELIGRO); al disparar muestra PEGADA × MULT = PELIGRO */}
        <div
          ref={powerBarRef}
          className={`dugout-shelf w-full min-w-0 rounded-2xl border-2 border-white/15 px-2 xl:px-3 py-[clamp(8px,1.4dvh,16px)] flex flex-nowrap items-center justify-center gap-1.5 xl:gap-2 ${getPcFocusClass('combos')}`}
        >
          {shotPhase === 'idle' ? (
            <>
              <div className="flex items-center gap-1.5 px-2.5 xl:px-3.5 py-[clamp(6px,1dvh,11px)] rounded-xl bg-[#042f38] border-2 border-[#00f0ff] shrink-0 min-w-0">
                <PegadaIcon className="w-4 h-4 text-[#00f0ff] shrink-0" />
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-[clamp(1.05rem,2.35dvh,1.75rem)] font-extrabold tabular-nums text-[#00f0ff] leading-none">
                    {baseCalSum}
                  </span>
                  <span className="font-display text-[10px] xl:text-xs font-extrabold uppercase tracking-wider text-[#00f0ff]/90 leading-none">
                    {t('arena.baseCalLabel')}
                  </span>
                </div>
              </div>

              <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5 px-2.5 xl:px-3.5 py-[clamp(6px,1dvh,11px)] rounded-xl bg-slate-950/75 border-2 border-[#ffd700]/50">
                <Trophy className="w-4 h-4 text-[#ffd700] shrink-0" aria-hidden="true" />
                <span className="font-display text-xs xl:text-sm font-extrabold tracking-wide text-white truncate">
                  {liveCombos.length > 0
                    ? liveCombos
                        .map((c) =>
                          discoveredComboSet.has(c.id)
                            ? localizeComboName(c, activeLang)
                            : '???'
                        )
                        .join(' + ')
                    : t('arena.noComboYet')}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1 xl:gap-1.5 px-2 xl:px-3 py-[clamp(6px,1dvh,11px)] rounded-xl bg-[#042f38] border-2 border-[#00f0ff] shrink-0 min-w-0">
                <PegadaIcon className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#00f0ff] shrink-0" />
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-[clamp(1.05rem,2.35dvh,1.8rem)] font-extrabold tabular-nums text-[#00f0ff] leading-none">
                    {activeFichas.toFixed(activeFichas % 1 === 0 ? 0 : 1)}
                  </span>
                  <span className="font-display text-[10px] xl:text-xs font-extrabold uppercase tracking-wider text-[#00f0ff]/90 leading-none">
                    {t('common.powerShort')}
                  </span>
                </div>
              </div>

              <span className="font-display text-base xl:text-lg font-bold text-white shrink-0">×</span>

              <div className="flex items-center gap-1 xl:gap-1.5 px-2 xl:px-3 py-[clamp(6px,1dvh,11px)] rounded-xl bg-[#3b0a0a] border-2 border-[#ff3838] shrink-0 min-w-0">
                <Flame className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#ff3838] shrink-0" aria-hidden="true" />
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-[clamp(1.05rem,2.35dvh,1.8rem)] font-extrabold tabular-nums text-[#ff6b6b] leading-none">
                    {activeMult.toFixed(2)}
                  </span>
                  <span className="font-display text-[10px] xl:text-xs font-extrabold uppercase tracking-wider text-rose-200/90 leading-none">
                    {t('common.mult')}
                  </span>
                </div>
              </div>

              <span className="font-display text-base xl:text-lg font-bold text-white shrink-0">=</span>

              <div className="flex items-center gap-1 xl:gap-1.5 px-2 xl:px-3.5 py-[clamp(6px,1dvh,11px)] rounded-xl bg-gradient-to-b from-[#422006] to-[#1e1003] border-2 border-[#ffd700] shrink-0 min-w-0">
                <Trophy className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#ffd700] shrink-0" aria-hidden="true" />
                <div className="flex items-baseline gap-1 min-w-0">
                  <span className="font-display text-[clamp(1.05rem,2.35dvh,1.8rem)] font-extrabold tabular-nums text-[#ffd700] leading-none">
                    {Math.round(activePeligro)}
                  </span>
                  <span className="font-display text-[10px] xl:text-xs font-extrabold uppercase tracking-wider text-amber-200/95 leading-none">
                    {t('common.dangerUpper')}
                  </span>
                  {livePreviewCalc?.softCapApplied && (
                    <span className="ml-0.5 px-1 py-0.5 rounded bg-[#00f0ff]/20 border border-[#00f0ff]/60 font-mono-tabular text-[9px] font-bold text-[#00f0ff]">
                      CAP
                    </span>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Bandeja flotante de Revulsivos en PC (sin expandir altura de página) */}
        {revulsivosOpen && shotPhase === 'idle' && (
          <div className="absolute bottom-full left-0 right-0 mb-2 z-40 max-h-[55dvh] overflow-y-auto p-3.5 rounded-2xl bg-slate-950/95 border-2 border-[#ffd700]/70 shadow-[0_14px_34px_rgba(0,0,0,0.88)]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="font-display text-lg font-bold text-[#ffd700]">
                {t('arena.benchTitle')}
              </span>
              <button
                type="button"
                onClick={() => setRevulsivosOpen(false)}
                className="tablet-touch-target px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer"
              >
                {t('common.close')}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {matchState.revulsivos.map((rev, idx) => {
                const isSelected =
                  matchState.pendingChance?.revulsivoSlotIndex === idx;
                const isBlocked = isRevulsivoBlockedByBoss(rev, opponent.bossModifier);
                const revText = localizeRevulsivo(rev, activeLang);
                return (
                  <button
                    key={rev.id}
                    type="button"
                    disabled={rev.used || isBlocked}
                    onClick={() => handleToggleRevulsivoSlot(idx)}
                    className={`tablet-touch-target p-2.5 rounded-xl border-2 text-left transition-colors cursor-pointer disabled:pointer-events-none ${
                      isBlocked && !rev.used
                        ? 'bg-rose-950/60 border-rose-400/50 opacity-80'
                        : rev.used
                        ? 'bg-slate-900/90 border-white/15 opacity-35'
                        : isSelected
                        ? 'bg-[#ffd700]/20 border-[#ffd700]'
                        : 'bg-slate-900/90 border-white/15 hover:border-[#00f0ff]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-white">
                        {revText.name}
                      </span>
                      <span
                        className={`text-[10px] font-mono-tabular font-bold ${
                          isBlocked && !rev.used ? 'text-rose-300' : 'text-[#ffd700]'
                        }`}
                      >
                        {rev.used
                          ? t('arena.revUsed')
                          : isBlocked
                          ? t('arena.revNullifiedBadge')
                          : isSelected
                          ? t('arena.revActive')
                          : t('arena.revActivate')}
                      </span>
                    </div>
                    <p
                      className={`text-xs mt-0.5 ${
                        isBlocked && !rev.used ? 'text-rose-200/90' : 'text-slate-300'
                      }`}
                    >
                      {isBlocked && !rev.used
                        ? t('arena.revNullifiedDesc', {
                            value: rev.value.toFixed(1),
                          })
                        : revText.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Botones de disparo y revulsivo en PC */}
        <div
          data-tutorial="match-shoot"
          className={`flex items-center gap-2 xl:gap-2.5 w-full min-w-0 ${getPcFocusClass('other')}`}
        >
          <button
            type="button"
            disabled={!canShoot}
            onClick={handleShoot}
            className={`tablet-touch-target flex-1 min-w-0 px-3 xl:px-4 py-[clamp(10px,1.65dvh,18px)] rounded-2xl font-display text-[clamp(1.1rem,2.35dvh,1.7rem)] font-bold tracking-wide inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:pointer-events-none ${
              canShoot
                ? 'arcade-btn-emerald ring-2 ring-[#34d399]'
                : 'arcade-btn-slate'
            }`}
          >
            <Target className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="leading-tight text-center">
              {shotPhase === 'cards'
                ? t('arena.shootChaining')
                : shotPhase === 'combo'
                ? t('arena.shootComboFull')
                : shotPhase === 'perks'
                ? t('arena.shootPerks')
                : shotPhase === 'impact'
                ? t('arena.shootImpact')
                : liveSelectedCards.length < minRequired
                ? minRequired < 2
                  ? t('arena.shootPickOne')
                  : minRequired === maxPossible
                  ? t('arena.shootPickExact', { count: minRequired })
                  : t('arena.shootPickRangeFull', { min: minRequired, max: maxPossible })
                : t('arena.shootCta')}
            </span>
          </button>

          <button
            type="button"
            disabled={!canShoot || availableRevulsivos === 0}
            onClick={() => setRevulsivosOpen((o) => !o)}
            className={`tablet-touch-target px-2.5 xl:px-3.5 py-[clamp(10px,1.65dvh,18px)] rounded-2xl font-display text-sm xl:text-base font-bold tracking-wide inline-flex items-center justify-center gap-1.5 disabled:opacity-45 disabled:pointer-events-none cursor-pointer shrink-0 whitespace-nowrap ${
              armedRevulsivo
                ? 'arcade-btn-gold'
                : 'arcade-btn-slate border-2 border-white/20'
            }`}
          >
            <Zap className="w-4 h-4 text-[#ffd700] shrink-0" aria-hidden="true" />
            <span>
              {armedRevulsivo
                ? localizeRevulsivo(armedRevulsivo, activeLang).name
                : t('arena.revBtn', { count: availableRevulsivos })}
            </span>
          </button>
        </div>
      </div>
      </div>

      {/* COLUMNA DERECHA EN PC: ZONA DE JUGADA (1-5/6) + TU PLANTILLA CON FILTROS Y SCROLL INTERNO */}
      <div
        className={
          isMobileLandscape
            ? 'contents'
            : 'contents pc:flex pc:flex-col pc:col-span-7 pc:row-start-2 pc:min-w-0 pc:min-h-0 pc:gap-[clamp(6px,1dvh,10px)] pc:overflow-visible'
        }
      >
      {/* 3. COMBO BADGE + ZONA DE JUGADA (2 A 5/6 CROMOS) */}
      <section
        data-tutorial="match-playzone"
        aria-label={t('arena.playZoneAria')}
        className={
          isMobileLandscape
            ? `col-start-1 row-start-3 relative shrink-0 rounded-xl border-2 border-white/20 bg-black/35 px-1.5 py-0.5 ${getPcFocusClass('combos')}`
            : `mobile-play-section mobile-play-section-flex relative shrink-0 md:flex-none rounded-2xl border-2 border-white/20 bg-black/30 px-1.5 py-1 min-[380px]:p-1.5 md:px-2 md:py-1.5 pc:px-3.5 pc:py-2.5 ${getPcFocusClass('combos')}`
        }
      >
        <div
          className={`mobile-play-header shrink-0 flex ${
            isMobileLandscape ? 'flex-nowrap items-center justify-between gap-1.5 mb-0.5' : 'flex-wrap items-center justify-between gap-1.5 md:gap-1 pc:gap-2 mb-1 md:mb-1 pc:mb-1.5'
          }`}
        >
          <div className="flex items-center gap-1 pc:gap-2 min-w-0">
            <span className="font-display text-[12.5px] min-[380px]:text-sm pc:text-xl font-bold text-white tracking-wide leading-tight break-words min-w-0">
              <span className={isMobileLandscape ? 'inline' : 'mobile-play-title-mobile md:hidden'}>
                {matchState.status === 'EXTRA_TIME'
                  ? `${t('arena.goldenGoalShort')} · ${formationText.label}`
                  : `${t('arena.chanceShort', { current: currentChanceDisplay, total: matchState.chancesRegularTotal })} · ${formationText.label}`}
              </span>
              <span className={isMobileLandscape ? 'hidden' : 'mobile-play-title-tablet hidden md:inline pc:hidden'}>
                {matchState.status === 'EXTRA_TIME'
                  ? t('arena.goldenGoalShort')
                  : t('arena.chanceShort', { current: currentChanceDisplay, total: matchState.chancesRegularTotal })}
              </span>
              <span className={isMobileLandscape ? 'hidden' : 'hidden pc:inline'}>
                {matchState.status === 'EXTRA_TIME'
                  ? t('arena.goldenGoalFull')
                  : isClimaxAttack && currentChanceDisplay === matchState.chancesRegularTotal
                  ? t('arena.chanceFinal', { current: currentChanceDisplay, total: matchState.chancesRegularTotal })
                  : t('arena.chancePlayZone', { current: currentChanceDisplay, total: matchState.chancesRegularTotal })}
              </span>
            </span>
            <span className={`${isMobileLandscape ? 'hidden' : 'hidden md:inline text-[10px] pc:text-xs font-mono-tabular text-emerald-200/90 shrink-0'}`}>
              ({liveSelectedCards.length}/{Math.min(maxSelectable, Math.max(liveSelectedCards.length, availableCount))} · {t('arena.minCards', { min: minRequired })})
            </span>
          </div>

          <div
            className={`flex flex-nowrap items-center gap-1 pc:gap-2 text-[11px] ${
              isMobileLandscape ? '' : 'md:text-[10px]'
            } pc:text-xs text-emerald-200/85 shrink-0`}
          >
            {liveSelectedCards.length > 0 && shotPhase === 'idle' && (
              <button
                type="button"
                onClick={() => {
                  playCardTapFx(false, soundEnabled);
                  onClearSelection();
                }}
                className={`${
                  isMobileLandscape ? 'min-h-[40px] px-2.5 py-1' : 'tablet-touch-target px-1.5 py-0.5 pc:px-2.5 pc:py-1'
                } inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-semibold cursor-pointer whitespace-nowrap`}
              >
                <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{t('arena.clearSelection')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPlaybookOpen(true)}
              className={`${
                isMobileLandscape ? 'min-h-[40px] px-2.5 py-1' : 'tablet-touch-target px-2 py-0.5 pc:px-2.5 pc:py-1'
              } inline-flex items-center gap-1 pc:gap-1.5 rounded-lg pc:rounded-xl bg-emerald-950/90 hover:bg-emerald-900 border border-[#ffd700]/75 hover:border-[#ffd700] text-[#ffd700] font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ffd700] whitespace-nowrap`}
            >
              <ClipboardList className="w-3 h-3 pc:w-3.5 pc:h-3.5 shrink-0" aria-hidden="true" />
              <span className={isMobileLandscape ? '' : 'pc:hidden'}>{t('arena.combosShort')}</span>
              <span className={isMobileLandscape ? 'hidden' : 'hidden pc:inline'}>{t('arena.combosFull')}</span>
            </button>
          </div>
        </div>

        {/* FORMACIÓN TÁCTICA ACTIVA SOBRE EL CÉSPED */}
        {!isMobileLandscape && (() => {
          const activeFormationBonusLabel = livePreviewCalc
            ? livePreviewCalc.formationChipsBonus > 0
              ? `+${livePreviewCalc.formationChipsBonus} ${t('common.powerShort')}`
              : livePreviewCalc.formationMultBonus > 0
              ? `+${livePreviewCalc.formationMultBonus.toFixed(2)} Mult`
              : null
            : null;
          return (
            <div
              className={`mobile-landscape-hide-formation-bar hidden md:flex shrink-0 mb-1 pc:mb-1.5 px-2 py-0.5 pc:px-2.5 pc:py-1 rounded-lg border text-[10px] pc:text-[11px] items-center justify-between gap-2 ${
                activeFormationBonusLabel
                  ? 'bg-emerald-950/75 border-[#34d399]/60 text-emerald-100'
                  : 'bg-black/35 border-white/10 text-slate-300'
              }`}
            >
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 pc:gap-x-2 min-w-0">
                <span className="px-1.5 py-0.2 rounded bg-slate-900 border border-[#00f0ff]/45 font-mono-tabular text-[9px] pc:text-[10.5px] font-extrabold text-[#00f0ff] shrink-0">
                  {matchState.config.formation}
                </span>
                <span className="font-semibold text-white leading-tight">
                  {formationText.label.replace(`${matchState.config.formation} `, '')}
                </span>
                <span className="hidden xl:inline text-slate-400">·</span>
                <span className="hidden xl:inline text-emerald-200/85 leading-tight">
                  {formationText.summary}
                </span>
              </div>
              {activeFormationBonusLabel && (
                <span className="font-mono-tabular text-[9px] pc:text-[11px] font-extrabold text-[#34d399] shrink-0">
                  {activeFormationBonusLabel}
                </span>
              )}
            </div>
          );
        })()}

        {/* BARRAS FIJAS EN MÓVIL Y TABLET (< pc) PARA EVITAR SALTOS DE DISEÑO AL COLOCAR/QUITAR CARTAS */}
        <div
          className={
            isMobileLandscape
              ? 'mobile-bars-strip shrink-0 grid grid-cols-2 gap-1 mb-0.5 items-center'
              : 'mobile-bars-strip pc:hidden shrink-0 flex flex-col gap-0.5 mb-1'
          }
        >
        <div
          className={`mobile-combo-bar shrink-0 ${
            isMobileLandscape ? 'min-h-[20px] justify-start' : 'min-h-[20px] md:min-h-[22px] justify-center'
          } flex items-center`}
        >
          {liveCombos.length > 0 ? (
            (() => {
              const totalComboPegada = liveCombos.reduce(
                (acc, c) => acc + c.chipsBonus,
                0
              );
              const rawComboMult = liveCombos.reduce((acc, c) => {
                if (
                  opponent.bossModifier === 'PETRODOLARES_MIN_X2' &&
                  c.multFactor > 1 &&
                  c.multFactor < 2.0
                ) {
                  return acc;
                }
                return acc * c.multFactor;
              }, 1);
              const totalComboMult =
                rawComboMult > 1 ? applyComboSoftCap(rawComboMult) : 1;
              const comboNames = liveCombos
                .map((c) =>
                  shotPhase !== 'idle' || discoveredComboSet.has(c.id)
                    ? localizeComboName(c, activeLang)
                    : '???'
                )
                .join(' + ');
              const bonusParts: string[] = [];
              if (shotPhase !== 'idle') {
                if (totalComboPegada > 0) bonusParts.push(`+${totalComboPegada} ${t('common.powerAbbr')}`);
                if (totalComboMult > 1) {
                  bonusParts.push(
                    `x${totalComboMult.toFixed(2).replace(/(\.\d)0$/, '$1')}`
                  );
                }
              }
              const combinedLabel = bonusParts.join(' · ');

              return (
                <div
                  className={`gpu-layer inline-flex flex-wrap max-w-full ${
                    isMobileLandscape ? 'min-h-[20px] px-1.5 py-0.5' : 'min-h-[22px] px-2 py-0.5'
                  } items-center justify-center gap-1 rounded-lg border font-display text-[11px] font-bold tracking-wide leading-tight transition-transform duration-200 animate-goal-banner ${
                    shotPhase === 'combo'
                      ? 'scale-105 bg-gradient-to-r from-[#fde047] via-[#facc15] to-[#f59e0b] text-slate-950 border-white'
                      : 'bg-gradient-to-r from-[#042f38] via-emerald-950 to-[#042f38] text-[#00f0ff] border-[#00f0ff]'
                  }`}
                >
                  <Trophy
                    className={`w-3 h-3 shrink-0 ${
                      shotPhase === 'combo' ? 'text-slate-950' : 'text-[#ffd700]'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`break-words text-center min-w-0 ${
                      shotPhase === 'combo' ? 'text-slate-950' : 'text-white'
                    }`}
                  >
                    {comboNames}
                  </span>
                  {combinedLabel && (
                    <span
                      className={`font-mono-tabular text-[10px] mland:text-[11px] font-extrabold px-1 rounded shrink-0 whitespace-nowrap ${
                        shotPhase === 'combo'
                          ? 'bg-slate-950/20 text-slate-950'
                          : 'bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/40'
                      }`}
                    >
                      {combinedLabel}
                    </span>
                  )}
                </div>
              );
            })()
          ) : (
            <div className="inline-flex items-center gap-1 text-[10.5px] mland:text-[11px] font-semibold text-emerald-200/65 leading-tight text-center">
              <Sparkles className="w-3 h-3 text-[#ffd700]/60 shrink-0" aria-hidden="true" />
              <span>
                {isMobileLandscape
                  ? t('arena.comboHintLandscape')
                  : t('arena.comboHintMobile')}
              </span>
            </div>
          )}
        </div>

        <div className="relative shrink-0 min-w-0 w-full">
          <div
            ref={mobileSeqRef}
            onScroll={updateSeqFade}
            className={`mobile-seq-bar shrink-0 w-full min-w-0 ${
              isMobileLandscape ? 'h-[20px]' : 'h-[19px] md:h-[22px]'
            } rounded-lg border border-white/15 bg-black/40 flex items-center overflow-x-auto no-scrollbar`}
          >
            <div className="flex flex-nowrap items-center justify-start gap-0.5 md:gap-1 w-max min-w-full px-2">
            {displayCards.length > 0 ? (
              tacticalSeq.cardRoles.map((node, idx) => {
                const posBanner = POSITION_BANNER[node.position];
                const isNodeLit =
                  shotPhase === 'cards' && highlightedCardIdx === idx;
                const wasNodeLit =
                  shotPhase === 'cards' && highlightedCardIdx > idx;
                const arrowLit =
                  shotPhase === 'cards' && highlightedCardIdx >= idx;
                const mobileRole = formatMobileTacticalRole(node.roleLabel, activeLang);
                const mobileBonus = formatMobileTacticalBonus(node.bonusLabel, activeLang);

                return (
                  <React.Fragment key={`${node.cardId}-mseq-${idx}`}>
                    {idx > 0 && (
                      <ArrowRight
                        aria-hidden="true"
                        className={`w-2 h-2 md:w-2.5 md:h-2.5 shrink-0 transition-transform duration-150 ${
                          node.paredWithPrevious
                            ? 'text-[#00f0ff]'
                            : arrowLit
                            ? 'text-[#ffd700] scale-110'
                            : 'text-[#ffd700]/75'
                        }`}
                      />
                    )}
                    <div
                      data-seq-idx={idx}
                      className={`gpu-layer inline-flex items-center gap-0.5 px-1 py-[1px] rounded-md border font-mono-tabular text-[9.5px] md:text-[10.5px] mland:text-[11px] font-bold transition-transform duration-150 shrink-0 whitespace-nowrap leading-none ${
                        isNodeLit
                          ? 'bg-[#ffd700] text-slate-950 border-white scale-105'
                          : wasNodeLit
                          ? 'bg-emerald-900/80 text-white border-[#34d399]'
                          : node.bonusActive
                          ? 'bg-emerald-950/90 text-white border-[#34d399]/70'
                          : 'bg-slate-900/85 text-slate-200 border-white/20'
                      }`}
                    >
                      <span
                        className={`px-1 py-[1px] rounded text-[9.5px] md:text-[10.5px] mland:text-[11px] font-extrabold leading-none ${posBanner.bg} ${posBanner.text}`}
                      >
                        {mobileRole}
                      </span>
                      {mobileBonus && (
                        <span
                          className={
                            isNodeLit
                              ? 'text-slate-950 font-black'
                              : node.bonusActive
                              ? 'text-[#00f0ff]'
                              : 'text-amber-300/85'
                          }
                        >
                          {mobileBonus}
                        </span>
                      )}
                    </div>
                  </React.Fragment>
                );
              })
            ) : (
              <span className="text-[10px] mland:text-[11px] font-mono-tabular text-slate-300/75 whitespace-nowrap">
                {t('arena.seqHint')}
              </span>
            )}
            </div>
          </div>
          {seqFade.left && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-[1px] top-[1px] bottom-[1px] w-4 rounded-l-lg bg-gradient-to-r from-slate-950/95 via-slate-950/65 to-transparent z-10"
            />
          )}
          {seqFade.right && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-[1px] top-[1px] bottom-[1px] w-5 rounded-r-lg bg-gradient-to-l from-slate-950/95 via-slate-950/65 to-transparent z-10"
            />
          )}
        </div>
        </div>

        {/* BADGE DE SINERGIA + SECUENCIA TÁCTICA EN PC (compacto, altura acotada incluso con 5 combos) */}
        <div className={isMobileLandscape ? 'hidden' : 'hidden pc:flex flex-col gap-1 shrink-0 min-w-0 w-full mb-1.5'}>
          <div
            ref={pcComboBadgeRef}
            className="min-h-[26px] flex items-center justify-center"
          >
            {liveCombos.length > 0 ? (
              (() => {
                const totalComboPegada = liveCombos.reduce(
                  (acc, c) => acc + c.chipsBonus,
                  0
                );
                const rawComboMult = liveCombos.reduce((acc, c) => {
                  if (
                    opponent.bossModifier === 'PETRODOLARES_MIN_X2' &&
                    c.multFactor > 1 &&
                    c.multFactor < 2.0
                  ) {
                    return acc;
                  }
                  return acc * c.multFactor;
                }, 1);
                const totalComboMult =
                  rawComboMult > 1 ? applyComboSoftCap(rawComboMult) : 1;
                const comboNames = liveCombos
                .map((c) =>
                  shotPhase !== 'idle' || discoveredComboSet.has(c.id)
                    ? localizeComboName(c, activeLang)
                    : '???'
                )
                .join(' + ');
                const bonusParts: string[] = [];
                if (shotPhase !== 'idle') {
                  if (totalComboPegada > 0) bonusParts.push(`+${totalComboPegada} ${t('common.powerShort')}`);
                  if (totalComboMult > 1) {
                    bonusParts.push(
                      `x${totalComboMult.toFixed(2).replace(/(\.\d)0$/, '$1')} Mult`
                    );
                  }
                }
                const combinedLabel = bonusParts.join(' · ');

                return (
                  <div
                    className={`gpu-layer inline-flex flex-wrap max-w-full items-center justify-center gap-x-2 gap-y-0.5 px-3 py-1 rounded-xl border-2 font-display text-sm font-bold tracking-wide leading-tight transition-transform duration-200 animate-goal-banner ${
                      shotPhase === 'combo'
                        ? 'scale-105 bg-gradient-to-r from-[#fde047] via-[#facc15] to-[#f59e0b] text-slate-950 border-white'
                        : 'bg-gradient-to-r from-[#042f38] via-emerald-950 to-[#042f38] text-[#00f0ff] border-[#00f0ff]'
                    }`}
                  >
                    <Trophy
                      className={`w-4 h-4 shrink-0 ${
                        shotPhase === 'combo' ? 'text-slate-950' : 'text-[#ffd700]'
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`break-words text-center min-w-0 ${
                        shotPhase === 'combo' ? 'text-slate-950' : 'text-white'
                      }`}
                    >
                      {comboNames}
                    </span>
                    {combinedLabel && (
                      <span
                        className={`font-mono-tabular text-[11px] font-extrabold px-2 py-0.5 rounded-md shrink-0 whitespace-nowrap ${
                          shotPhase === 'combo'
                            ? 'bg-slate-950/20 text-slate-950'
                            : 'bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/40'
                        }`}
                      >
                        {combinedLabel}
                      </span>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-200/60">
                <Sparkles className="w-3.5 h-3.5 text-[#ffd700]/65 shrink-0" aria-hidden="true" />
                <span>{t('arena.comboHintDesktop')}</span>
              </div>
            )}
          </div>

          <div
            ref={pcSequenceRef}
            className="min-h-[28px] w-full min-w-0 rounded-xl border border-white/15 bg-black/40 py-1 overflow-x-auto no-scrollbar"
          >
            <div className="flex flex-nowrap items-center justify-center gap-1.5 w-max min-w-full px-3">
            {displayCards.length > 0 ? (
              tacticalSeq.cardRoles.map((node, idx) => {
                const posBanner = POSITION_BANNER[node.position];
                const isNodeLit =
                  shotPhase === 'cards' && highlightedCardIdx === idx;
                const wasNodeLit =
                  shotPhase === 'cards' && highlightedCardIdx > idx;
                const arrowLit =
                  shotPhase === 'cards' && highlightedCardIdx >= idx;
                const desktopRole = formatDesktopTacticalRole(node.roleLabel, activeLang);
                const desktopBonus = formatDesktopTacticalBonus(node.bonusLabel, activeLang);

                return (
                  <React.Fragment key={`${node.cardId}-seq-${idx}`}>
                    {idx > 0 && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        {idx === firstParedIdx && (
                          <span className="text-[9px] font-mono-tabular font-extrabold text-[#00f0ff] bg-[#042f38] border border-[#00f0ff]/60 px-1 py-0.5 rounded whitespace-nowrap">
                            {t('arena.oneTwo')}
                          </span>
                        )}
                        <ArrowRight
                          aria-hidden="true"
                          className={`w-3.5 h-3.5 transition-transform duration-150 ${
                            idx === firstParedIdx
                              ? 'text-[#00f0ff]'
                              : arrowLit
                              ? 'text-[#ffd700] scale-110'
                              : 'text-[#ffd700]/75'
                          }`}
                        />
                      </div>
                    )}

                    <div
                      className={`gpu-layer inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg border font-mono-tabular text-[10.5px] font-bold transition-transform duration-150 shrink-0 whitespace-nowrap leading-none ${
                        isNodeLit
                          ? 'bg-[#ffd700] text-slate-950 border-white scale-105'
                          : wasNodeLit
                          ? 'bg-emerald-900/80 text-white border-[#34d399]'
                          : node.bonusActive
                          ? 'bg-emerald-950/90 text-white border-[#34d399]/70'
                          : 'bg-slate-900/85 text-slate-200 border-white/20'
                      }`}
                    >
                      <span
                        className={`px-1 py-0.5 rounded text-[9.5px] font-extrabold leading-none ${posBanner.bg} ${posBanner.text}`}
                      >
                        {desktopRole}
                      </span>
                      {desktopBonus && (
                        <span
                          className={
                            isNodeLit
                              ? 'text-slate-950 font-black'
                              : node.bonusActive
                              ? 'text-[#00f0ff]'
                              : 'text-amber-300/85'
                          }
                        >
                          {desktopBonus}
                        </span>
                      )}
                    </div>
                  </React.Fragment>
                );
              })
            ) : (
              <span className="text-[11px] font-mono-tabular text-slate-300/70 whitespace-nowrap">
                {t('arena.seqHint')}
              </span>
            )}
            </div>
          </div>
        </div>

        {/* CARTAS SELECCIONADAS EN ZONA DE JUGADA */}
        <div
          ref={playZoneRef}
          className={`mobile-play-zone-flex relative shrink-0 md:flex-none rounded-xl pc:rounded-2xl border-2 px-1.5 pc:px-3 py-1.5 pc:py-2.5 flex items-center justify-center transition-colors duration-150 ${
            isMobileLandscape
              ? ''
              : 'min-h-[144px] min-[380px]:min-h-[154px] md:min-h-[172px] pc:min-h-[clamp(248px,33.5dvh,336px)]'
          } ${
            dragSession?.hoverTarget?.zone === 'play'
              ? 'border-[#00f0ff] bg-emerald-900/55 ring-2 ring-[#00f0ff]/60'
              : 'border-white/12 bg-emerald-950/35'
          }`}
        >
          {shouldOfferLastBreath && displayCards.length === 0 ? (
            <div className="relative z-10 max-w-lg w-full rounded-2xl border-2 border-amber-400/60 bg-black/55 p-3 pc:p-6 text-center space-y-2 pc:space-y-3">
              <HeartPulse
                className="w-7 h-7 pc:w-9 pc:h-9 text-[#34d399] mx-auto"
                aria-hidden="true"
              />
              <h3 className="font-display text-xl pc:text-2xl font-bold text-white">
                {t('arena.allExhaustedTitle')}
              </h3>
              <p className="text-xs text-emerald-100/85">
                {canUseInyeccion
                  ? t('arena.allExhaustedInyeccion')
                  : canUseSuero
                  ? t('arena.allExhaustedSuero')
                  : t('arena.allExhaustedEmergency')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playRevulsivoFx(soundEnabled);
                    onEmergencyLastBreath();
                  }}
                  className="arcade-btn-gold inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                >
                  <HeartPulse className="w-4 h-4" aria-hidden="true" />
                  {t('arena.btnLastBreath')}
                </button>
                {canUseInyeccion && (
                  <button
                    type="button"
                    onClick={handleToggleInyeccionMode}
                    className="arcade-btn-emerald inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                  >
                    <Syringe className="w-4 h-4" aria-hidden="true" />
                    {t('arena.btnUseInyeccion')}
                  </button>
                )}
                {canUseSuero && (
                  <button
                    type="button"
                    onClick={handleToggleSueroMode}
                    className="arcade-btn-emerald inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                  >
                    <Droplets className="w-4 h-4" aria-hidden="true" />
                    {t('arena.btnUseSuero')}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* MÓVIL Y TABLET (< pc): CENTRADO 1-2 FILAS EN VERTICAL/TABLET, 1 FILA COMPACTA EN APAISADO */}
              <div
                className={`${
                  isMobileLandscape
                    ? 'relative z-10 flex items-center justify-center gap-1 w-full'
                    : 'pc:hidden relative z-10 flex flex-col items-center justify-center gap-1.5 md:gap-2 w-full'
                }`}
              >
                {displayCards.length === 0 ? (
                  <div
                    className={`flex items-center justify-center ${
                      isMobileLandscape ? 'gap-1 w-full' : 'gap-1.5 md:gap-2.5 w-full'
                    }`}
                  >
                    {Array.from({
                      length: isMobileLandscape ? mobilePlayCols : Math.max(minRequired, 2),
                    }).map((_, i) => {
                      const isRequiredSlot = i < minRequired;
                      const isFiveThreeTwoExtra = i === 5;
                      const isSquadDropNextSlot =
                        i === 0 &&
                        dragSession?.source === 'squad' &&
                        dragSession.hoverTarget?.zone === 'play';
                      const slotLabel = isFiveThreeTwoExtra
                        ? t('arena.slot6Def')
                        : i === 0
                        ? t('arena.slot1Build')
                        : i === 1
                        ? t('arena.slot2Finish')
                        : t('arena.slotOrdinal', { n: i + 1 });

                      return (
                        <div
                          key={`empty-mslot-${i}`}
                          ref={(el) => {
                            mobilePlaySlotRefs.current[i] = el;
                          }}
                          className={`gpu-layer ${
                            isMobileLandscape
                              ? mobilePlayCols === 6
                                ? 'w-[calc((100%-1.25rem)/6)]'
                                : 'w-[calc((100%-1rem)/5)]'
                              : 'w-[calc((100%-0.75rem)/3)] max-w-[116px] md:max-w-[126px]'
                          } mobile-slot-card mobile-slot-empty rounded-xl border-2 border-dashed flex flex-col items-center justify-center p-1 text-center transition-transform duration-150 ${
                            isSquadDropNextSlot
                              ? 'border-[#34d399] bg-emerald-900/55 ring-2 ring-[#34d399] text-white scale-[1.03]'
                              : isRequiredSlot
                              ? 'border-[#ffd700]/80 bg-black/35 text-emerald-100/95'
                              : isFiveThreeTwoExtra
                              ? 'border-[#00f0ff]/45 bg-sky-950/20 text-sky-200/80'
                              : 'border-white/20 bg-black/15 text-emerald-100/50'
                          }`}
                        >
                          <div className="mobile-slot-mini-view flex flex-row items-center justify-center gap-1 leading-none">
                            <Plus
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isSquadDropNextSlot
                                  ? 'text-[#34d399]'
                                  : isFiveThreeTwoExtra
                                  ? 'text-[#00f0ff]'
                                  : isRequiredSlot
                                  ? 'text-[#ffd700]'
                                  : 'text-white/40'
                              }`}
                              aria-hidden="true"
                            />
                            <span
                              className={`font-display text-xs font-bold leading-none ${
                                isSquadDropNextSlot
                                  ? 'text-[#34d399]'
                                  : isRequiredSlot
                                  ? 'text-[#ffd700]'
                                  : isFiveThreeTwoExtra
                                  ? 'text-sky-200'
                                  : 'text-white/55'
                              }`}
                            >
                              {isFiveThreeTwoExtra ? t('arena.slot6Def') : t('arena.slotOrdinal', { n: i + 1 })}
                            </span>
                          </div>

                          <div className="mobile-slot-tablet-view flex flex-col items-center justify-center">
                            <Sparkles
                              className={`w-3.5 h-3.5 mb-1 ${
                                isSquadDropNextSlot
                                  ? 'text-[#34d399]'
                                  : isFiveThreeTwoExtra
                                  ? 'text-[#00f0ff]'
                                  : isRequiredSlot
                                  ? 'text-[#ffd700]/85'
                                  : 'text-white/25'
                              }`}
                              aria-hidden="true"
                            />
                            <span
                              className={`font-display text-xs font-bold leading-none ${
                                isSquadDropNextSlot
                                  ? 'text-[#34d399]'
                                  : isRequiredSlot
                                  ? 'text-[#ffd700]'
                                  : isFiveThreeTwoExtra
                                  ? 'text-sky-200'
                                  : 'text-white/55'
                              }`}
                            >
                              {slotLabel}
                            </span>
                            <span className="text-[9.5px] mt-0.5 leading-none opacity-75">
                              {isRequiredSlot ? t('arena.slotRequired') : t('arena.slotOptional')}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  (isMobileLandscape
                    ? [displayCards]
                    : splitCardsIntoRows(displayCards)
                  ).map((rowCards, rowIdx, rowsArr) => {
                    const baseIndex =
                      rowIdx === 0 ? 0 : rowsArr[0].length;
                    return (
                      <div
                        key={`mobile-play-row-${rowIdx}`}
                        className={`flex items-center justify-center w-full ${
                          isMobileLandscape
                            ? 'gap-1'
                            : 'gap-1.5 md:gap-2.5'
                        }`}
                      >
                        {rowCards.map((placedCard, localIdx) => {
                          const i = baseIndex + localIdx;
                          const contrib = livePreviewCalc?.cardContributions[i];
                          const seqRole = tacticalSeq.cardRoles[i];
                          const isLit = shotPhase === 'cards' && highlightedCardIdx === i;
                          const wasLit = shotPhase === 'cards' && highlightedCardIdx > i;
                          const isChainFinisher = i === displayCards.length - 1;
                          const totalCardChips = contrib
                            ? contrib.baseCalidad +
                              contrib.finisherBonusChips +
                              contrib.editionChips
                            : placedCard.attributes.calidad;
                          const isStrikerFinisher =
                            Boolean(seqRole) &&
                            seqRole.role === 'REMATE' &&
                            seqRole.effectivePosition === 'DEL';
                          const isFalso9 = liveFalso9Id === placedCard.id;
                          const isBeingDragged =
                            dragSession?.source === 'play' &&
                            dragSession.card.id === placedCard.id;
                          const isSwapTarget =
                            dragSession?.source === 'play' &&
                            dragSession.hoverTarget?.zone === 'play' &&
                            dragSession.hoverTarget.slotIndex === i &&
                            dragSession.fromIndex !== i;
                          const isSquadInsertTarget =
                            dragSession?.source === 'squad' &&
                            dragSession.hoverTarget?.zone === 'play' &&
                            dragSession.hoverTarget.slotIndex === i;
                          const canDragReorder =
                            shotPhase === 'idle' &&
                            revivingKind === null &&
                            displayCards.length >= 2;

                          return (
                            <div
                              key={placedCard.id}
                              className={`relative flex items-stretch shrink-0 ${
                                isMobileLandscape
                                  ? mobilePlayCols === 6
                                    ? 'w-[calc((100%-1.25rem)/6)]'
                                    : 'w-[calc((100%-1rem)/5)]'
                                  : 'w-[calc((100%-0.75rem)/3)] max-w-[116px] md:max-w-[126px]'
                              } mobile-slot-card mobile-slot-occupied animate-elastic-drop`}
                            >
                              <button
                                ref={(el) => {
                                  mobilePlaySlotRefs.current[i] = el;
                                }}
                                type="button"
                                disabled={shotPhase !== 'idle'}
                                onPointerDown={(e) => handleStartPlaySlotDrag(e, placedCard, i)}
                                onContextMenu={(e) => {
                                  if (isMobileVerticalViewport() || isMobileLandscapeViewport()) e.preventDefault();
                                }}
                                onClick={() => handleCardTap(placedCard)}
                                title={
                                  shotPhase === 'idle'
                                    ? canDragReorder
                                      ? t('arena.slotTooltipDrag', { name: placedCard.name })
                                      : t('arena.slotTooltipRemove', { name: placedCard.name })
                                    : undefined
                                }
                                className={`gpu-layer relative text-left w-full h-full mobile-slot-card mobile-slot-occupied select-none flex flex-col items-stretch transition-[transform,opacity,filter] duration-200 ease-out disabled:cursor-default ${
                                  canDragReorder
                                    ? 'touch-none cursor-grab active:cursor-grabbing'
                                    : 'cursor-pointer'
                                } ${
                                  isBeingDragged
                                    ? 'opacity-35 scale-95'
                                    : isSwapTarget || isSquadInsertTarget
                                    ? 'z-20 scale-[1.04]'
                                    : isLit
                                    ? 'z-20 -translate-y-2 scale-105'
                                    : wasLit
                                    ? 'z-10 -translate-y-1'
                                    : isChainFinisher && !isMobileLandscape
                                    ? 'z-10 -translate-y-1 drop-shadow-[0_0_10px_rgba(255,215,0,0.35)]'
                                    : ''
                                }`}
                              >
                                {(isSwapTarget || isSquadInsertTarget) && (
                                  <div
                                    className={`pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-30 whitespace-nowrap px-1.5 py-0.5 rounded-full text-slate-950 text-[9px] mland:text-[11px] font-mono-tabular font-black ${
                                      isSquadInsertTarget ? 'bg-[#34d399]' : 'bg-[#00f0ff]'
                                    }`}
                                  >
                                    {isSquadInsertTarget ? '↓' : '⇄'}
                                  </div>
                                )}

                                {(isLit ||
                                  (shotPhase === 'impact' &&
                                    !contrib?.blockedByBossModifier)) && (
                                  <div className="gpu-layer pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-30 whitespace-nowrap px-1.5 py-0.5 rounded-md bg-slate-950 border border-[#ffd700] text-[9px] mland:text-[11px] font-mono-tabular font-extrabold text-[#00f0ff] animate-goal-banner">
                                    {contrib?.blockedByBossModifier
                                      ? t('arena.blockedShort')
                                      : `+${Math.round(totalCardChips)}${
                                          contrib && contrib.editionMultFactor > 1
                                            ? ` · x${contrib.editionMultFactor}`
                                            : ''
                                        }`}
                                  </div>
                                )}

                                <div
                                  className={`h-full w-full rounded-xl flex flex-col flex-1 ${
                                    isSquadInsertTarget
                                      ? 'ring-2 ring-[#34d399]'
                                      : isSwapTarget
                                      ? 'ring-2 ring-[#00f0ff]'
                                      : isLit
                                      ? 'ring-2 ring-[#ffd700]'
                                      : isFalso9
                                      ? 'ring-2 ring-rose-400'
                                      : isChainFinisher
                                      ? 'ring-2 ring-[#ffd700]'
                                      : seqRole?.bonusActive
                                      ? 'ring-2 ring-[#34d399]'
                                      : 'ring-2 ring-[#ffd700]/75'
                                  }`}
                                >
                                  <PitchCollectibleCard
                                    card={placedCard}
                                    orderNumber={i + 1}
                                    isFinisher={isStrikerFinisher}
                                    finisherBadgeText={`${cardTexts.finisherShort} +50%`}
                                    isFalso9={isFalso9}
                                    finisherBonusChips={contrib?.finisherBonusChips ?? 0}
                                    blockedByBossModifier={
                                      opponent.bossModifier === 'BARRO_FISICO_60' &&
                                      placedCard.attributes.fisico < 60
                                    }
                                    compact
                                    compactLayout="slot"
                                    showSlotChips={isMobileVertical}
                                    reserveInfoCorner={isMobileVertical}
                                    inHand
                                    showFis={isBossBarro}
                                    lang={activeLang}
                                  />
                                </div>
                              </button>

                              {isMobileVertical && (
                                <button
                                  type="button"
                                  aria-label={`${cardTexts.inspectAriaPrefix} ${placedCard.name}`}
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setInspectedCard(placedCard);
                                  }}
                                  className="mobile-landscape-hide-info md:hidden absolute top-0 right-0 z-20 w-[22px] h-[20px] flex items-center justify-center rounded-tr-lg rounded-bl-md bg-black/55 hover:bg-black/75 text-white border-l border-b border-white/25 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ffd700]"
                                >
                                  <Info className="w-3 h-3" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })
                )}
              </div>

              {/* ESCRITORIO (pc >= 1024px): DISTRIBUCIÓN CENTRADA Y EQUILIBRADA (1-3: 1 FILA, 4: 2+2, 5: 3+2) */}
              <div
                className={`${
                  isMobileLandscape ? 'hidden' : 'hidden pc:flex'
                } relative z-10 flex-col items-center justify-center pc:gap-2.5 w-full`}
              >
                {displayCards.length === 0 ? (
                  <div className="flex items-center justify-center pc:gap-3 w-full">
                    {Array.from({ length: Math.max(minRequired, 2) }).map((_, idx) => {
                      const isRequiredSlot = idx < minRequired;
                      const isSquadDropNextSlot =
                        idx === 0 &&
                        dragSession?.source === 'squad' &&
                        dragSession.hoverTarget?.zone === 'play';

                      return (
                        <div
                          key={`pc-empty-${idx}`}
                          ref={(el) => {
                            pcPlaySlotRefs.current[idx] = el;
                          }}
                          className={`gpu-layer pc:w-[min(152px,calc((100%-1.5rem)/3))] pc:h-[clamp(114px,15.5dvh,156px)] shrink-0 rounded-xl border-2 border-dashed flex flex-col items-center justify-center p-2 text-center transition-transform duration-150 ${
                            isSquadDropNextSlot
                              ? 'border-[#34d399] bg-emerald-900/55 ring-2 ring-[#34d399] text-white scale-[1.03]'
                              : isRequiredSlot
                              ? 'border-[#ffd700]/75 bg-black/35 text-emerald-100/90'
                              : 'border-white/20 bg-black/15 text-emerald-100/50'
                          }`}
                        >
                          <Sparkles
                            className={`w-4 h-4 mb-1.5 ${
                              isRequiredSlot ? 'text-[#ffd700]/80' : 'text-white/30'
                            }`}
                            aria-hidden="true"
                          />
                          <span
                            className={`font-display text-sm font-bold leading-tight ${
                              isRequiredSlot ? 'text-white/95' : 'text-white/65'
                            }`}
                          >
                            {idx === 0
                              ? t('arena.slot1Build')
                              : idx === 1 && minRequired >= 2
                              ? t('arena.slot2Finish')
                              : t('arena.slotOptionalOrdinal', { n: idx + 1 })}
                          </span>
                          <span className="text-[10.5px] mt-1 leading-snug">
                            {idx === 0
                              ? t('arena.slotHintBuild')
                              : idx === 1 && minRequired >= 2
                              ? t('arena.slotHintFinish')
                              : matchState.config.formation === '5-3-2'
                              ? t('arena.slotHintMax6')
                              : t('arena.slotHintMax5')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  splitCardsIntoRows(displayCards).map((rowCards, rowIdx, rowsArr) => {
                    const baseIndex = rowIdx === 0 ? 0 : rowsArr[0].length;
                    return (
                      <div
                        key={`pc-play-row-${rowIdx}`}
                        className="flex items-center justify-center pc:gap-3 w-full"
                      >
                        {rowCards.map((card, localIdx) => {
                          const idx = baseIndex + localIdx;
                          const contrib = livePreviewCalc?.cardContributions[idx];
                          const seqRole = tacticalSeq.cardRoles[idx];
                          const isLit = shotPhase === 'cards' && highlightedCardIdx === idx;
                          const wasLit = shotPhase === 'cards' && highlightedCardIdx > idx;
                          const isChainFinisher = idx === displayCards.length - 1;
                          const totalCardChips = contrib
                            ? contrib.baseCalidad +
                              contrib.finisherBonusChips +
                              contrib.editionChips
                            : card.attributes.calidad;
                          const isStrikerFinisher =
                            Boolean(seqRole) &&
                            seqRole.role === 'REMATE' &&
                            seqRole.effectivePosition === 'DEL';
                          const isFalso9 = liveFalso9Id === card.id;
                          const isBeingDragged =
                            dragSession?.source === 'play' &&
                            dragSession.card.id === card.id;
                          const isSwapTarget =
                            dragSession?.source === 'play' &&
                            dragSession.hoverTarget?.zone === 'play' &&
                            dragSession.hoverTarget.slotIndex === idx &&
                            dragSession.fromIndex !== idx;
                          const isSquadInsertTarget =
                            dragSession?.source === 'squad' &&
                            dragSession.hoverTarget?.zone === 'play' &&
                            dragSession.hoverTarget.slotIndex === idx;
                          const canDragReorder =
                            shotPhase === 'idle' &&
                            revivingKind === null &&
                            displayCards.length >= 2;

                          return (
                            <div
                              key={card.id}
                              className="relative flex items-stretch pc:w-[min(152px,calc((100%-1.5rem)/3))] pc:h-[clamp(114px,15.5dvh,156px)] shrink-0 animate-elastic-drop"
                            >
                              <button
                                ref={(el) => {
                                  pcPlaySlotRefs.current[idx] = el;
                                }}
                                type="button"
                                disabled={shotPhase !== 'idle'}
                                onPointerDown={(e) => handleStartPlaySlotDrag(e, card, idx)}
                                onContextMenu={(e) => {
                                  if (isCoarsePointer()) e.preventDefault();
                                }}
                                onClick={() => handleCardTap(card)}
                                title={
                                  shotPhase === 'idle'
                                    ? canDragReorder
                                      ? t('arena.slotTooltipDrag', { name: card.name })
                                      : t('arena.slotTooltipRemove', { name: card.name })
                                    : undefined
                                }
                                className={`gpu-layer relative text-left w-full h-full select-none transition-[transform,opacity,filter] duration-200 ease-out disabled:cursor-default ${
                                  canDragReorder
                                    ? 'touch-none cursor-grab active:cursor-grabbing'
                                    : 'cursor-pointer'
                                } ${
                                  isBeingDragged
                                    ? 'opacity-35 scale-95'
                                    : isSwapTarget || isSquadInsertTarget
                                    ? 'z-20 scale-[1.04]'
                                    : isLit
                                    ? 'z-20 -translate-y-3 scale-105'
                                    : wasLit
                                    ? 'z-10 -translate-y-1'
                                    : isChainFinisher
                                    ? 'z-10 -translate-y-1.5 drop-shadow-[0_0_14px_rgba(255,215,0,0.4)] pc:hover:-translate-y-2.5'
                                    : 'pc:hover:-translate-y-1'
                                }`}
                              >
                                {idx === firstParedIdx && (
                                  <div className="pointer-events-none absolute -top-2 left-1.5 z-30 px-1.5 py-0.5 rounded bg-[#042f38] border border-[#00f0ff] text-[8.5px] font-mono-tabular font-extrabold text-[#00f0ff] whitespace-nowrap">
                                    {t('arena.oneTwoUpper')}
                                  </div>
                                )}

                                {(isSwapTarget || isSquadInsertTarget) && (
                                  <div
                                    className={`pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-30 whitespace-nowrap px-2 py-0.5 rounded-full text-slate-950 text-[9px] font-mono-tabular font-black ${
                                      isSquadInsertTarget ? 'bg-[#34d399]' : 'bg-[#00f0ff]'
                                    }`}
                                  >
                                    {t('arena.swapLabel')}
                                  </div>
                                )}

                                {(isLit ||
                                  (shotPhase === 'impact' &&
                                    !contrib?.blockedByBossModifier)) && (
                                  <div className="gpu-layer pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 z-30 whitespace-nowrap px-2 py-0.5 rounded-lg bg-slate-950 border border-[#ffd700] text-[11px] font-mono-tabular font-extrabold text-[#00f0ff] animate-goal-banner">
                                    {contrib?.blockedByBossModifier
                                      ? t('arena.blockedShort')
                                      : `+${Math.round(totalCardChips)}${
                                          contrib && contrib.editionMultFactor > 1
                                            ? ` · x${contrib.editionMultFactor}`
                                            : ''
                                        }`}
                                  </div>
                                )}

                                <div
                                  className={`h-full w-full rounded-xl ${
                                    isSquadInsertTarget
                                      ? 'ring-3 ring-[#34d399]'
                                      : isSwapTarget
                                      ? 'ring-3 ring-[#00f0ff]'
                                      : isLit
                                      ? 'ring-3 ring-[#ffd700]'
                                      : isFalso9
                                      ? 'ring-2 ring-rose-400'
                                      : isChainFinisher
                                      ? 'ring-2 ring-[#ffd700]'
                                      : seqRole?.bonusActive
                                      ? 'ring-2 ring-[#34d399]'
                                      : 'ring-2 ring-[#ffd700]/75'
                                  }`}
                                >
                                  <PitchCollectibleCard
                                    card={card}
                                    orderNumber={idx + 1}
                                    isFinisher={isStrikerFinisher}
                                    finisherBadgeText={`${cardTexts.finisherShort} +50%`}
                                    isFalso9={isFalso9}
                                    finisherBonusChips={contrib?.finisherBonusChips ?? 0}
                                    blockedByBossModifier={
                                      opponent.bossModifier === 'BARRO_FISICO_60' &&
                                      card.attributes.fisico < 60
                                    }
                                    compact
                                    compactLayout="slot"
                                    inHand
                                    showFis={isBossBarro}
                                    lang={activeLang}
                                  />
                                </div>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>

        {/* MARCADOR DE POTENCIA EN < pc: pre-disparo solo CAL base + Combo descubierto; al disparar muestra PEGADA × MULT = PELIGRO */}
        <div
          className={`mobile-power-bar ${isMobileLandscape ? 'mt-0.5' : 'pc:hidden mt-1 md:mt-1'} shrink-0 flex flex-nowrap items-center justify-center gap-1.5`}
        >
          {shotPhase === 'idle' ? (
            <>
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#042f38] border-2 border-[#00f0ff] shrink-0">
                <PegadaIcon className="w-3 h-3 text-[#00f0ff] shrink-0" />
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-sm font-extrabold tabular-nums text-[#00f0ff] leading-none">
                    {baseCalSum}
                  </span>
                  <span className="font-display text-[10.5px] font-extrabold uppercase tracking-wide text-[#00f0ff]/90 leading-none">
                    {t('arena.baseCalLabel')}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-950/75 border border-[#ffd700]/55 min-w-0 max-w-[60%]">
                <Trophy className="w-3 h-3 text-[#ffd700] shrink-0" aria-hidden="true" />
                <span className="font-display text-[11px] font-extrabold text-white truncate leading-none">
                  {liveCombos.length > 0
                    ? liveCombos
                        .map((c) =>
                          discoveredComboSet.has(c.id)
                            ? localizeComboName(c, activeLang)
                            : '???'
                        )
                        .join(' + ')
                    : t('arena.noComboYet')}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1 pc:gap-2 px-1.5 pc:px-4 py-0.5 pc:py-2 rounded-lg pc:rounded-xl bg-[#042f38] border-2 border-[#00f0ff] shrink-0">
                <PegadaIcon className="w-3 h-3 pc:w-6 pc:h-6 text-[#00f0ff] shrink-0" />
                <div className="flex items-baseline gap-0.5 pc:gap-1.5">
                  <span className="font-display text-sm pc:text-3xl font-extrabold tabular-nums text-[#00f0ff] leading-none">
                    {activeFichas.toFixed(activeFichas % 1 === 0 ? 0 : 1)}
                  </span>
                  <span
                    className={`font-display text-[11px] ${
                      isMobileLandscape ? '' : 'md:text-[9px]'
                    } pc:text-base font-extrabold uppercase tracking-wide pc:tracking-wider text-[#00f0ff]/90 leading-none`}
                  >
                    {t('common.powerShort')}
                  </span>
                </div>
              </div>

              <span className="font-display text-sm pc:text-2xl font-bold text-white shrink-0">×</span>

              <div className="flex items-center gap-1 pc:gap-2 px-1.5 pc:px-4 py-0.5 pc:py-2 rounded-lg pc:rounded-xl bg-[#3b0a0a] border-2 border-[#ff3838] shrink-0">
                <Flame className="w-3 h-3 pc:w-5 pc:h-5 text-[#ff3838] shrink-0" aria-hidden="true" />
                <div className="flex items-baseline gap-0.5 pc:gap-1.5">
                  <span className="font-display text-sm pc:text-3xl font-extrabold tabular-nums text-[#ff6b6b] leading-none">
                    {activeMult.toFixed(2)}
                  </span>
                  <span
                    className={`font-display text-[11px] ${
                      isMobileLandscape ? '' : 'md:text-[9px]'
                    } pc:text-base font-extrabold uppercase tracking-wide pc:tracking-wider text-rose-200/90 leading-none`}
                  >
                    {t('common.mult')}
                  </span>
                </div>
              </div>

              <span className="font-display text-sm pc:text-2xl font-bold text-white shrink-0">=</span>

              <div className="flex items-center gap-1 pc:gap-2 px-1.5 pc:px-5 py-0.5 pc:py-2 rounded-lg pc:rounded-xl bg-gradient-to-b from-[#422006] to-[#1e1003] border-2 border-[#ffd700] shrink-0">
                <Trophy className="w-3 h-3 pc:w-5 pc:h-5 text-[#ffd700] shrink-0" aria-hidden="true" />
                <div className="flex items-baseline gap-0.5 pc:gap-1.5">
                  <span className="font-display text-sm pc:text-3xl font-extrabold tabular-nums text-[#ffd700] leading-none">
                    {Math.round(activePeligro)}
                  </span>
                  <span
                    className={`font-display text-[11px] ${
                      isMobileLandscape ? '' : 'md:text-[9px]'
                    } pc:text-base font-extrabold uppercase tracking-wide pc:tracking-wider text-amber-200/95 leading-none`}
                  >
                    {t('common.dangerUpper')}
                  </span>
                  {livePreviewCalc?.softCapApplied && (
                    <span
                      className={`ml-0.5 pc:ml-1 px-1 py-0.5 pc:px-1.5 rounded bg-[#00f0ff]/20 border border-[#00f0ff]/60 font-mono-tabular ${
                        isMobileLandscape ? 'text-[11px]' : 'text-[10px] md:text-[8px]'
                      } pc:text-[10px] font-bold text-[#00f0ff]`}
                    >
                      CAP
                    </span>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* BANDEJA DE REVULSIVOS EN < pc (flotante sobre el fondo para no causar scroll) */}
        {revulsivosOpen && shotPhase === 'idle' && (
          <div
            className={`${
              isMobileLandscape
                ? 'fixed left-2 w-[min(56vw,440px)] bottom-[52px] max-h-[calc(100dvh-64px)]'
                : 'pc:hidden fixed inset-x-2 bottom-[58px] max-h-[55dvh] md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[420px]'
            } z-40 overflow-y-auto p-3 rounded-2xl bg-slate-950/95 border-2 border-[#ffd700]/75 shadow-[0_12px_30px_rgba(0,0,0,0.85)]`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="font-display text-base font-bold text-[#ffd700]">
                {t('arena.benchTitle')}
              </span>
              <button
                type="button"
                onClick={() => setRevulsivosOpen(false)}
                className="min-h-[40px] min-w-[40px] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer rounded-lg bg-white/10 inline-flex items-center justify-center shrink-0"
              >
                {t('common.close')}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {matchState.revulsivos.map((rev, idx) => {
                const isSelected =
                  matchState.pendingChance?.revulsivoSlotIndex === idx;
                const isBlocked = isRevulsivoBlockedByBoss(rev, opponent.bossModifier);
                const revText = localizeRevulsivo(rev, activeLang);
                return (
                  <button
                    key={rev.id}
                    type="button"
                    disabled={rev.used || isBlocked}
                    onClick={() => handleToggleRevulsivoSlot(idx)}
                    className={`min-h-[44px] p-2.5 rounded-xl border-2 text-left transition-colors cursor-pointer disabled:pointer-events-none ${
                      isBlocked && !rev.used
                        ? 'bg-rose-950/60 border-rose-400/50 opacity-80'
                        : rev.used
                        ? 'bg-slate-900/90 border-white/15 opacity-35'
                        : isSelected
                        ? 'bg-[#ffd700]/20 border-[#ffd700]'
                        : 'bg-slate-900/90 border-white/15 hover:border-[#00f0ff]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-white">
                        {revText.name}
                      </span>
                      <span
                        className={`text-[11px] font-mono-tabular font-bold ${
                          isBlocked && !rev.used ? 'text-rose-300' : 'text-[#ffd700]'
                        }`}
                      >
                        {rev.used
                          ? t('arena.revUsed')
                          : isBlocked
                          ? t('arena.revNullifiedBadge')
                          : isSelected
                          ? t('arena.revActive')
                          : t('arena.revActivate')}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        isBlocked && !rev.used ? 'text-rose-200/90' : 'text-slate-300'
                      }`}
                    >
                      {isBlocked && !rev.used
                        ? t('arena.revNullifiedDesc', {
                            value: rev.value.toFixed(1),
                          })
                        : revText.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Overlay Persistente Aislado (React.memo + Portal) de Impacto tras completar secuencia */}
        {shotPhase === 'impact' &&
          impactRecord &&
          !impactRecord.isExtraTime &&
          impactOverlayReady &&
          !paloFreeze && (
            <ShotImpactOverlay
              impactRecord={impactRecord}
              scorerCard={
                shotSnapshot?.chain[shotSnapshot.chain.length - 1] ??
                impactRecord.chain[impactRecord.chain.length - 1]
              }
              golesUsuario={matchState.golesUsuario}
              onDismiss={finishImpactCycle}
            />
          )}
      </section>

      {/* 5. ZONA DEL PULGAR: PLANTILLA HORIZONTAL CON SNAP (< 768px) / CUADRÍCULA CON SCROLL INTERNO (MÓVIL HORIZONTAL 2-COL / TABLET / PC) */}
      <section
        data-tutorial="match-squad"
        aria-label={t('arena.squadAria')}
        className={
          isMobileLandscape
            ? `col-start-2 row-start-1 row-span-4 h-full min-h-0 flex flex-col dugout-shelf border-2 border-white/15 rounded-xl px-1.5 py-1 transition-colors duration-150 overflow-hidden ${getPcFocusClass('other')}`
            : `mobile-squad-section flex-none md:flex-1 md:min-h-0 flex flex-col pc:flex-1 pc:min-h-0 dugout-shelf border-2 border-white/15 rounded-2xl px-1.5 py-1 min-[380px]:p-1.5 md:p-2 pc:px-3.5 pc:py-2.5 transition-colors duration-150 overflow-hidden ${getPcFocusClass('other')}`
        }
      >
        <div className="mobile-squad-header shrink-0 flex flex-wrap items-center justify-between gap-1 pc:gap-2 mb-1 pc:mb-2">
          <div className="min-w-0 flex flex-wrap items-center gap-2">
            <h2 className="font-display text-[13px] min-[380px]:text-sm pc:text-lg font-bold text-white leading-none">
              <span className={isMobileLandscape ? '' : 'pc:hidden'}>{cardTexts.squadTitleShort}</span>
              <span className={isMobileLandscape ? 'hidden' : 'hidden pc:inline'}>{t('arena.squadTitle')}</span>
            </h2>
            <span
              className={`inline-flex items-center gap-1 font-mono-tabular text-[11px] pc:text-xs font-extrabold ${
                availableCount <= 3 ? 'text-amber-300' : 'text-[#34d399]'
              }`}
            >
              <Users className="w-3 h-3 pc:w-3.5 pc:h-3.5" aria-hidden="true" />
              {availableCount}/{matchState.squad.length}
              <span className={isMobileLandscape ? 'hidden' : 'hidden pc:inline'}>{t('arena.availShort')}</span>
            </span>

            {/* Filtros por posición en PC (>= 1024px) */}
            {!isMobileLandscape && (
              <div
                role="group"
                aria-label={t('arena.filterAria')}
                className="hidden pc:flex items-center gap-1 ml-1"
              >
                {(
                  [
                    { key: 'ALL', label: cardTexts.filterAll },
                    { key: 'POR', label: POSITION_LABELS_I18N[activeLang].POR.label },
                    { key: 'DEF', label: POSITION_LABELS_I18N[activeLang].DEF.label },
                    { key: 'MED', label: POSITION_LABELS_I18N[activeLang].MED.label },
                    { key: 'DEL', label: POSITION_LABELS_I18N[activeLang].DEL.label },
                  ] as const
                ).map((f) => {
                  const active = squadFilter === f.key;
                  return (
                    <button
                      key={`pc-filter-${f.key}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSquadFilter(f.key)}
                      className={`tablet-touch-target px-2.5 py-1 rounded-lg border font-display text-xs font-extrabold tracking-wide whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ffd700] ${
                        active
                          ? 'bg-[#ffd700] text-slate-950 border-[#ffd700] shadow-sm'
                          : 'bg-black/40 text-slate-200 border-white/15 hover:border-white/35'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 pc:gap-2">
            {canUseInyeccion && (
              <button
                type="button"
                onClick={handleToggleInyeccionMode}
                className={`${
                  isMobileLandscape ? 'min-h-[40px] px-2.5 py-1' : 'tablet-touch-target px-2 py-0.5 pc:px-2.5 pc:py-1'
                } inline-flex items-center gap-1 rounded-lg text-[11px] pc:text-xs font-bold cursor-pointer ${
                  revivingKind === 'inyeccion' ? 'arcade-btn-slate' : 'arcade-btn-emerald'
                }`}
              >
                <Syringe className="w-3 h-3 pc:w-3.5 pc:h-3.5" aria-hidden="true" />
                <span className={isMobileLandscape ? '' : 'pc:hidden'}>
                  {revivingKind === 'inyeccion' ? t('common.cancel') : t('arena.inyeccionShort')}
                </span>
                <span className={isMobileLandscape ? 'hidden' : 'hidden pc:inline'}>
                  {revivingKind === 'inyeccion'
                    ? t('arena.inyeccionCancel')
                    : t('arena.inyeccionFull')}
                </span>
              </button>
            )}

            {canUseSuero && (
              <button
                type="button"
                onClick={handleToggleSueroMode}
                className={`${
                  isMobileLandscape ? 'min-h-[40px] px-2.5 py-1' : 'tablet-touch-target px-2 py-0.5 pc:px-2.5 pc:py-1'
                } inline-flex items-center gap-1 rounded-lg text-[11px] pc:text-xs font-bold cursor-pointer ${
                  revivingKind === 'suero' ? 'arcade-btn-slate' : 'arcade-btn-emerald'
                }`}
              >
                <Droplets className="w-3 h-3 pc:w-3.5 pc:h-3.5" aria-hidden="true" />
                <span className={isMobileLandscape ? '' : 'pc:hidden'}>
                  {revivingKind === 'suero' ? t('common.cancel') : t('arena.sueroShort')}
                </span>
                <span className={isMobileLandscape ? 'hidden' : 'hidden pc:inline'}>
                  {revivingKind === 'suero'
                    ? t('arena.sueroCancel')
                    : t('arena.sueroFull')}
                </span>
              </button>
            )}

            {displayedExhaustedSet.size > 0 && (
              <div className="inline-flex items-center gap-1 text-[11px] pc:text-xs font-semibold text-amber-300">
                <Droplets className="w-3 h-3 pc:w-3.5 pc:h-3.5 text-sky-300" aria-hidden="true" />
                <span>{t('arena.exhaustedCount', { count: displayedExhaustedSet.size })}</span>
              </div>
            )}
          </div>
        </div>

        {revivingKind !== null && (
          <p className="text-[11px] pc:text-xs text-emerald-200/90 mb-1 shrink-0">
            {revivingKind === 'inyeccion'
              ? t('arena.inyeccionPrompt', {
                  max: Math.min(2, exhaustedSet.size),
                  picked: revivePicks.length,
                })
              : t('arena.sueroPrompt')}
          </p>
        )}

        {/* Filtros por posición en móvil vertical y móvil horizontal */}
        <div
          role="group"
          aria-label={cardTexts.squadTitleShort}
          className={
            isMobileLandscape
              ? 'shrink-0 grid grid-cols-5 gap-1 mb-1'
              : 'mobile-landscape-hide-squad-filters md:hidden shrink-0 grid grid-cols-5 gap-1 mb-1.5'
          }
        >
          {(
            [
              { key: 'ALL', label: cardTexts.filterAll },
              { key: 'POR', label: POSITION_LABELS_I18N[activeLang].POR.label },
              { key: 'DEF', label: POSITION_LABELS_I18N[activeLang].DEF.label },
              { key: 'MED', label: POSITION_LABELS_I18N[activeLang].MED.label },
              { key: 'DEL', label: POSITION_LABELS_I18N[activeLang].DEL.label },
            ] as const
          ).map((f) => {
            const active = squadFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                aria-pressed={active}
                onClick={() => setSquadFilter(f.key)}
                className={`h-[40px] min-h-[40px] min-[380px]:h-[42px] px-1 rounded-xl border font-display text-xs font-extrabold tracking-wide whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ffd700] ${
                  active
                    ? 'bg-[#ffd700] text-slate-950 border-[#ffd700] shadow-sm'
                    : 'bg-black/40 text-slate-200 border-white/15 hover:border-white/35'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* Fila horizontal con snap en móvil vertical; cuadrícula con scroll interno en móvil horizontal (2-col), tablet y PC */}
        <div className={`relative ${isMobileLandscape ? 'flex-1 min-h-0' : 'flex-none md:flex-1 md:min-h-0'} flex flex-col`}>
          <div
            ref={squadScrollRef}
            onScroll={(e) => {
              const target = e.currentTarget;
              if (isMobileVertical) {
                const maxX = target.scrollWidth - target.clientWidth;
                lastScrollRatioRef.current = maxX > 0 ? target.scrollLeft / maxX : 0;
              } else {
                const maxY = target.scrollHeight - target.clientHeight;
                lastScrollRatioRef.current = maxY > 0 ? target.scrollTop / maxY : 0;
              }
              const ig = inspectGestureRef.current;
              if (ig && !ig.longPressTriggered) {
                ig.moved = true;
                if (ig.timerId !== null) {
                  window.clearTimeout(ig.timerId);
                  ig.timerId = null;
                }
                suppressClickRef.current = true;
              }
              updateSquadScrollFade();
              captureSquadRects();
            }}
            className={
              isMobileLandscape
                ? `no-scrollbar flex-1 min-h-0 overflow-x-hidden overscroll-contain [overflow-anchor:none] grid grid-cols-2 content-start gap-1.5 pt-0.5 pb-2 pr-0.5 ${
                    dragSession?.source === 'squad'
                      ? 'overflow-y-hidden touch-none'
                      : 'overflow-y-auto touch-pan-y'
                  }`
                : `mobile-squad-grid pc-scroll-pane-fallback no-scrollbar [overflow-anchor:none] flex flex-row items-stretch gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x snap-x snap-proximity pb-0.5 pr-4 md:flex-1 md:min-h-0 md:overflow-x-hidden md:overscroll-contain md:grid md:grid-cols-3 md:content-start md:gap-1.5 md:pt-1 md:pb-2 md:pr-0.5 md:snap-none pc:grid-cols-4 xl:grid-cols-5 pc:gap-2 pc:pt-1 pc:pb-1 pc:pr-1 ${
                    dragSession?.source === 'squad'
                      ? 'md:overflow-y-hidden md:touch-none'
                      : 'md:overflow-y-auto md:touch-pan-y pc:touch-auto'
                  }`
            }
          >
            {displayedSquad.length === 0 ? (
              <div className="min-h-[126px] w-full pc:col-span-full flex flex-col items-center justify-center gap-2 text-center px-4">
                <p className="text-xs font-semibold text-emerald-100/75">
                  {cardTexts.filterEmpty}
                </p>
                <button
                  type="button"
                  onClick={() => setSquadFilter('ALL')}
                  className="tablet-touch-target px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-[#ffd700] cursor-pointer"
                >
                  {cardTexts.showAllBtn}
                </button>
              </div>
            ) : (
              displayedSquad.map((card) => {
                const isSelected = selectedIdSet.has(card.id);
                const isExhausted = displayedExhaustedSet.has(card.id);
                const isMutatorDisabled = mutatorDisabledCardSet.has(card.id);
                const isReviveCandidate = revivingKind !== null && isExhausted;
                const isRevivePicked = revivePicks.includes(card.id);
                const blockedByBarro =
                  opponent.bossModifier === 'BARRO_FISICO_60' &&
                  card.attributes.fisico < 60;
                const pos = POSITION_BANNER[card.position];
                const posLabels = POSITION_LABELS_I18N[activeLang][card.position];
                const isMaldito = card.edition === 'MALDITO';
                const isFoil = card.edition === 'FOIL';
                const isHolo = card.edition === 'HOLOGRAFICO';
                const isCanterano = card.edition === 'CANTERANO';
                const { editionLabel, filteredTags } = getCardDisplayMeta(card, activeLang);
                const limitForCard = getMaxCardsAllowedForAttack(matchState, card.id);
                const selectionOrder = selectedIds.indexOf(card.id) + 1;
                const isBeingDraggedFromSquad =
                  dragSession?.source === 'squad' && dragSession.card.id === card.id;
                const isMobileChainFinisher =
                  isSelected &&
                  selectedIds.length >= 2 &&
                  selectionOrder === selectedIds.length &&
                  (card.position === 'DEL' || liveFalso9Id === card.id);
                const mobileStatusBadge = isReviveCandidate
                  ? {
                      text: isRevivePicked
                        ? cardTexts.revivePickShort
                        : cardTexts.reviveShort,
                      tone: 'emerald' as const,
                    }
                  : isExhausted
                  ? { text: cardTexts.exhaustedShort, tone: 'sky' as const }
                  : isSelected
                  ? {
                      text: isMobileChainFinisher
                        ? `✓ ${formatOrdinal(selectionOrder, activeLang)} ${cardTexts.finisherShort}`
                        : `✓ ${formatOrdinal(selectionOrder, activeLang)}`,
                      tone: 'gold' as const,
                    }
                  : undefined;

                return (
                  <div
                    key={card.id}
                    className={
                      isMobileLandscape
                        ? 'relative flex w-full h-full'
                        : 'mobile-squad-card-wrap relative shrink-0 snap-start w-[128px] min-[380px]:w-[140px] flex md:contents pc:block pc:relative pc:w-auto pc:h-full'
                    }
                  >
                    <button
                      ref={(el) => {
                        squadCardRefs.current[card.id] = el;
                      }}
                      type="button"
                      disabled={
                        shotPhase !== 'idle' ||
                        (revivingKind !== null
                          ? !isExhausted
                          : isExhausted ||
                            isMutatorDisabled ||
                            (!isSelected && selectedIds.length >= limitForCard))
                      }
                      onMouseDown={(e) => {
                        e.preventDefault();
                      }}
                      onPointerDown={(e) => {
                        startInspectLongPress(e, card);
                        handleStartSquadLongPressDrag(e, card);
                      }}
                      onContextMenu={(e) => {
                        if (
                          (typeof window !== 'undefined' && window.innerWidth < 768) ||
                          isMobileLandscapeViewport() ||
                          isCoarsePointer()
                        ) {
                          e.preventDefault();
                        }
                      }}
                      onClick={() => handleCardTap(card)}
                      className={`gpu-layer w-full h-full mobile-squad-card pc:w-full pc:h-full relative rounded-xl overflow-hidden text-left select-none transition-[transform,opacity] duration-150 flex flex-col justify-between border-2 ${
                        isBeingDraggedFromSquad
                          ? 'opacity-35 scale-95 border-[#34d399]'
                          : isRevivePicked
                          ? 'bg-emerald-900/80 border-[#34d399] ring-2 ring-[#34d399] pc:-translate-y-0.5 cursor-pointer'
                          : isReviveCandidate
                          ? 'bg-slate-800/90 border-[#34d399] pc:hover:-translate-y-0.5 cursor-pointer'
                          : isExhausted
                          ? 'bg-slate-800/80 border-slate-600/60 opacity-45 cursor-not-allowed'
                          : isSelected
                          ? 'bg-emerald-950/80 border-[#ffd700] opacity-65 md:opacity-100 pc:-translate-y-0.5 cursor-pointer'
                          : isMaldito
                          ? 'edition-maldito border-purple-500/80 pc:hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                          : isHolo
                          ? 'card-stock border-fuchsia-400 ring-1 ring-[#00f0ff] pc:hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                          : isFoil
                          ? 'edition-foil border-[#00f0ff] pc:hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                          : isCanterano
                          ? 'card-stock edition-canterano pc:hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                          : 'card-stock border-white/60 pc:hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                      }`}
                    >
                      {/* Móvil vertical (compact), Móvil horizontal (carta completa 2-col) y Tablet (< pc) */}
                      <div className={`${isMobileLandscape ? '' : 'pc:hidden'} relative w-full h-full flex flex-col flex-1`}>
                        <PitchCollectibleCard
                          card={card}
                          orderNumber={isSelected ? selectionOrder : 0}
                          isFinisher={isMobileChainFinisher}
                          isFalso9={liveFalso9Id === card.id}
                          blockedByBossModifier={blockedByBarro}
                          compact={!isMobileLandscape}
                          compactLayout="squad"
                          compactStatusBadge={mobileStatusBadge}
                          reserveInfoCorner={isMobileVertical || isMobileLandscape}
                          inHand
                          showFis={isBossBarro}
                          lang={activeLang}
                        />
                      </div>

                      {/* Escritorio (pc >= 1024px): Carta limpia en mano con 3 datos clave (Pos+Nombre, CAL destacada, Edición+Sinergia) */}
                      <div className={`${isMobileLandscape ? 'hidden' : 'hidden pc:flex'} pc:flex-col pc:justify-between pc:h-full pc:w-full min-w-0`}>
                        <div
                          title={`${posLabels.label} (${posLabels.fullName})`}
                          className={`${pos.bg} ${pos.text} px-2 py-1 pr-6 flex items-center justify-between gap-1 border-b ${pos.border} min-w-0`}
                        >
                          <span className="font-display text-xs font-extrabold tracking-wider leading-none shrink-0">
                            {posLabels.label}
                          </span>
                          {isReviveCandidate ? (
                            <span className="inline-flex items-center gap-0.5 font-mono-tabular text-[9px] font-extrabold bg-emerald-950 text-[#34d399] px-1 py-0.5 rounded shrink-0">
                              <Syringe className="w-2.5 h-2.5" aria-hidden="true" />
                              {isRevivePicked
                                ? cardTexts.revivePickFull
                                : cardTexts.reviveFull}
                            </span>
                          ) : isExhausted ? (
                            <span className="inline-flex items-center gap-0.5 font-mono-tabular text-[9px] font-extrabold bg-slate-950/90 text-sky-200 px-1 py-0.5 rounded shrink-0">
                              <Droplets className="w-2.5 h-2.5" aria-hidden="true" />
                              {cardTexts.exhaustedFull}
                            </span>
                          ) : isSelected ? (
                            <span className="font-mono-tabular text-[9px] font-extrabold bg-slate-950 text-[#ffd700] px-1 py-0.5 rounded whitespace-nowrap shrink-0">
                              {selectionOrder === 1
                                ? `${formatOrdinal(1, activeLang)} ${cardTexts.leadOutFull}`
                                : selectedIds.length >= 2 &&
                                  selectionOrder === selectedIds.length
                                ? `${formatOrdinal(selectionOrder, activeLang)} ${cardTexts.finisherFull}`
                                : `${formatOrdinal(selectionOrder, activeLang)} ${cardTexts.passFull}`}
                            </span>
                          ) : null}
                        </div>

                        <div className="p-2 space-y-1.5 min-w-0 flex-1 flex flex-col justify-between">
                          <div className="min-w-0 space-y-1">
                            <div
                              className={`font-display text-sm font-bold leading-tight break-words ${
                                isExhausted || isSelected
                                  ? 'text-white'
                                  : isMaldito
                                  ? 'text-purple-50'
                                  : 'text-slate-900'
                              }`}
                            >
                              {card.name}
                            </div>

                            {isExhausted ? (
                              <div className="text-[10px] font-semibold text-sky-200 leading-tight">
                                {isReviveCandidate
                                  ? cardTexts.tapToRevive
                                  : cardTexts.noEnergyMatch}
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-1 min-w-0">
                                {editionLabel && (
                                  <span
                                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-extrabold whitespace-nowrap ${
                                      isMaldito
                                        ? 'bg-purple-900/90 text-purple-100 border border-purple-300/60'
                                        : isHolo
                                        ? 'bg-fuchsia-950/90 text-fuchsia-200 border border-fuchsia-400/70'
                                        : isFoil
                                        ? 'bg-cyan-950/90 text-[#00f0ff] border border-[#00f0ff]/60'
                                        : 'bg-emerald-950/90 text-emerald-200 border border-emerald-400/60'
                                    }`}
                                  >
                                    {(isFoil || isHolo) && (
                                      <Sparkles className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                                    )}
                                    {isCanterano && (
                                      <Sprout className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                                    )}
                                    {isMaldito && (
                                      <Flame className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                                    )}
                                    <span>{editionLabel}</span>
                                  </span>
                                )}
                                <CardMetaLine
                                  tags={filteredTags}
                                  lang={activeLang}
                                  isMaldito={isMaldito}
                                  isDarkSurface={isSelected}
                                  blockedByBossModifier={blockedByBarro}
                                />
                              </div>
                            )}
                          </div>

                          <div
                            className={`flex items-baseline ${
                              isBossBarro ? 'justify-between' : 'justify-start'
                            } gap-2 pt-1 border-t border-current/15 font-mono-tabular`}
                          >
                            <span
                              className={`inline-flex items-baseline gap-1 ${
                                blockedByBarro
                                  ? isMaldito || isSelected
                                    ? 'line-through text-rose-400 font-bold'
                                    : 'line-through text-rose-600 font-bold'
                                  : isExhausted
                                  ? 'text-slate-300 font-bold'
                                  : isSelected || isMaldito
                                  ? 'text-[#00f0ff] font-black'
                                  : 'text-sky-800 font-black'
                              }`}
                            >
                              <span className="text-[10px] font-bold opacity-80">
                                {t('common.quaShort')}
                              </span>
                              <span className="text-base leading-none">
                                {card.attributes.calidad}
                              </span>
                            </span>
                            {isBossBarro && (
                              <span
                                className={`inline-flex items-baseline gap-0.5 text-xs font-bold ${
                                  blockedByBarro
                                    ? isMaldito || isSelected
                                      ? 'text-rose-400'
                                      : 'text-rose-600'
                                    : isExhausted || isSelected || isMaldito
                                    ? 'text-slate-200'
                                    : 'text-slate-700'
                                }`}
                              >
                                <span className="text-[10px] opacity-80">
                                  {t('common.phyShort')}
                                </span>
                                <span>{card.attributes.fisico}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>

                    {/* Botón rápido de ficha completa en móvil vertical, móvil horizontal y PC */}
                    <button
                      type="button"
                      aria-label={`${cardTexts.inspectAriaPrefix} ${card.name}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectedCard(card);
                      }}
                      className={
                        isMobileLandscape
                          ? 'flex absolute top-0 right-0 z-20 w-10 h-10 items-start justify-end p-0 bg-transparent cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ffd700]'
                          : isMobileVertical
                          ? 'mobile-landscape-hide-info flex md:hidden pc:flex absolute top-0 right-0 z-20 w-10 h-10 pc:w-[22px] pc:h-[22px] items-start justify-end pc:items-center pc:justify-center p-0 bg-transparent pc:rounded-tr-xl pc:rounded-bl-lg pc:bg-black/55 pc:hover:bg-black/80 text-white pc:border-l pc:border-b pc:border-white/25 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ffd700]'
                          : 'hidden pc:flex absolute top-0 right-0 z-20 w-[22px] h-[22px] items-center justify-center rounded-tr-xl rounded-bl-lg bg-black/55 hover:bg-black/80 text-white border-l border-b border-white/25 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ffd700]'
                      }
                    >
                      {isMobileLandscape || isMobileVertical ? (
                        <span className="w-6 h-6 pc:w-auto pc:h-auto flex items-center justify-center rounded-tr-xl rounded-bl-lg pc:rounded-none bg-black/60 hover:bg-black/85 pc:bg-transparent text-white border-l border-b border-white/25 pc:border-0">
                          <Info className="w-3.5 h-3.5 pc:w-3 pc:h-3" aria-hidden="true" />
                        </span>
                      ) : (
                        <Info className="w-3 h-3" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Degradado derecho + indicador sutil de scroll en móvil vertical (< 768px) */}
          {!isMobileLandscape && (
            <div
              aria-hidden="true"
              className={`mobile-landscape-hide-right-fade md:hidden pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#0b141a] via-[#0b141a]/80 to-transparent transition-opacity duration-200 z-10 rounded-r-lg flex items-center justify-end pr-1 ${
                showSquadRightFade ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-slate-950/85 border border-[#ffd700]/60 text-[#ffd700] flex items-center justify-center shadow-md">
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          )}

          {/* Degradado suave inferior en móvil horizontal, tablet y PC indicando scroll vertical interno */}
          <div
            aria-hidden="true"
            className={`${
              isMobileLandscape ? 'block' : 'hidden md:block'
            } pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-[#0b141a]/90 via-[#0b141a]/60 to-transparent transition-opacity duration-200 z-10 rounded-b-lg ${
              showSquadBottomFade ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      </section>
      </div>
      </div>

      {/* ZONA DEL PULGAR EN MÓVIL Y TABLET (< pc): ¡DISPARAR A PUERTA! + REVULSIVO */}
      <div
        data-tutorial="match-shoot"
        className={
          isMobileLandscape
            ? `col-start-1 row-start-4 shrink-0 z-30 rounded-xl bg-slate-950/95 border border-white/20 p-0.5 shadow-[0_6px_16px_rgba(0,0,0,0.65)] flex items-center gap-1.5 ${getPcFocusClass('other')}`
            : 'mobile-shoot-bar pc:hidden shrink-0 z-30 rounded-xl bg-slate-950/95 border border-white/20 p-1 shadow-[0_6px_16px_rgba(0,0,0,0.65)] flex items-center gap-1.5'
        }
      >
        <button
          type="button"
          disabled={!canShoot}
          onClick={handleShoot}
          className={`mobile-shoot-btn flex-1 ${
            isMobileLandscape ? 'min-h-[40px] py-1.5' : 'py-[clamp(6px,1.1dvh,10px)] md:py-2'
          } px-2.5 rounded-lg font-display text-base font-bold tracking-wide inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:pointer-events-none ${
            canShoot
              ? 'arcade-btn-emerald ring-2 ring-[#34d399]'
              : 'arcade-btn-slate'
          }`}
        >
          <Target className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {shotPhase === 'cards'
              ? t('arena.shootChaining')
              : shotPhase === 'combo'
              ? t('arena.shootComboShort')
              : shotPhase === 'perks'
              ? t('arena.shootPerks')
              : shotPhase === 'impact'
              ? t('arena.shootImpact')
              : liveSelectedCards.length < minRequired
              ? minRequired < 2
                ? t('arena.shootPickOne')
                : minRequired === maxPossible
                ? t('arena.shootPickExact', { count: minRequired })
                : t('arena.shootPickRangeShort', { min: minRequired, max: maxPossible })
              : t('arena.shootCta')}
          </span>
        </button>

        <button
          type="button"
          disabled={!canShoot || availableRevulsivos === 0}
          onClick={() => setRevulsivosOpen((o) => !o)}
          aria-label={
            armedRevulsivo
              ? t('arena.revBtnAriaActive', {
                  name: localizeRevulsivo(armedRevulsivo, activeLang).name,
                })
              : t('arena.revBtnAriaIdle', { count: availableRevulsivos })
          }
          className={`px-2.5 ${
            isMobileLandscape ? 'min-h-[40px] min-w-[44px] py-1.5' : 'py-[clamp(6px,1.1dvh,10px)] md:py-2'
          } rounded-lg font-display text-sm font-bold inline-flex items-center justify-center gap-1 disabled:opacity-45 disabled:pointer-events-none cursor-pointer shrink-0 ${
            armedRevulsivo
              ? 'arcade-btn-gold'
              : 'arcade-btn-slate border border-white/20'
          }`}
        >
          <Zap className="w-4 h-4 text-[#ffd700] shrink-0" aria-hidden="true" />
          <span>{availableRevulsivos}</span>
        </button>
      </div>

      {/* CROMO FLOTANTE GPU-ACELERADO DURANTE REORDENAMIENTO O ARRASTRE DESDE PLANTILLA */}
      {dragSession && (
        <div
          ref={dragGhostRef}
          aria-hidden="true"
          className={`gpu-layer pointer-events-none fixed left-0 top-0 z-50 w-[104px] h-auto pc:w-[168px] pc:h-auto ${
            dragSession.source === 'squad' ? 'min-h-[80px]' : ''
          }`}
        >
          <div className="h-full rounded-xl pc:rounded-2xl ring-4 ring-[#ffd700] shadow-[0_14px_28px_rgba(0,0,0,0.75)] overflow-hidden">
            <PitchCollectibleCard
              card={dragSession.card}
              orderNumber={
                dragSession.source === 'squad'
                  ? (dragSession.hoverTarget?.slotIndex ?? liveSelectedCards.length) + 1
                  : dragSession.fromIndex + 1
              }
              isFinisher={false}
              compact
              compactLayout={dragSession.source === 'play' ? 'slot' : 'squad'}
              inHand
              showFis={isBossBarro}
              lang={activeLang}
            />
          </div>
        </div>
      )}

      <ComboPlaybookModal
        open={playbookOpen}
        lang={activeLang}
        discoveredCombos={discoveredCombos}
        onClose={handleClosePlaybook}
      />

      {(() => {
        const idx = inspectedCard ? selectedIds.indexOf(inspectedCard.id) : -1;
        const isSelected = idx >= 0;
        const contrib = isSelected ? livePreviewCalc?.cardContributions[idx] : undefined;
        const seqRole = isSelected ? tacticalSeq.cardRoles[idx] : undefined;
        const isFinisher =
          isSelected &&
          Boolean(seqRole) &&
          seqRole?.role === 'REMATE' &&
          seqRole?.effectivePosition === 'DEL';

        return (
          <CardDetailSheet
            card={inspectedCard}
            lang={activeLang}
            isSelected={isSelected}
            selectionOrder={isSelected ? idx + 1 : 0}
            isExhausted={
              inspectedCard ? displayedExhaustedSet.has(inspectedCard.id) : false
            }
            isFinisher={isFinisher}
            isFalso9={inspectedCard ? liveFalso9Id === inspectedCard.id : false}
            blockedByBossModifier={
              inspectedCard
                ? opponent.bossModifier === 'BARRO_FISICO_60' &&
                  inspectedCard.attributes.fisico < 60
                : false
            }
            finisherBonusChips={contrib?.finisherBonusChips ?? 0}
            canRemove={shotPhase === 'idle' && isSelected}
            onRemove={() => {
              if (inspectedCard && shotPhase === 'idle' && selectedIdSet.has(inspectedCard.id)) {
                playCardTapFx(false, soundEnabled);
                onToggleCard(inspectedCard.id);
              }
            }}
            onClose={() => setInspectedCard(null)}
          />
        );
      })()}
    </div>
  );
};
