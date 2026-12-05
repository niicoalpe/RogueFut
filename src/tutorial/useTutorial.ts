import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_TUTORIAL_SECTIONS,
  LEGACY_TUTORIAL_STORAGE_KEY,
  PRE_MATCH_TUTORIAL_STORAGE_KEY,
  TUTORIAL_STEPS_BY_SECTION,
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_STORAGE_VERSION,
  type TutorialPhase,
  type TutorialSectionId,
  type TutorialStep,
} from './steps';

export interface UseTutorialOptions {
  /** Lista ordenada de pasos del tutorial */
  steps: readonly TutorialStep[];
  /** Clave opcional en localStorage para recordar si ya se completó o saltó */
  storageKey?: string;
  /** Permite pausar/desactivar el tutorial cuando la pantalla no está visible o hay un modal encima */
  enabled?: boolean;
  /** Si es true, arranca automáticamente al entrar en la pantalla si aún no se completó */
  autoStart?: boolean;
  /** Retardo suave (ms) antes del autoarranque para evitar flashes bruscos tras cerrar un modal */
  autoStartDelayMs?: number;
  /** Callback al completar el último paso */
  onComplete?: () => void;
  /** Callback al pulsar "Saltar tutorial" */
  onSkip?: () => void;
}

export interface UseTutorialReturn {
  isActive: boolean;
  isCompleted: boolean;
  steps: readonly TutorialStep[];
  currentStepIndex: number;
  currentStep: TutorialStep | null;
  totalSteps: number;
  canGoBack: boolean;
  isLastStep: boolean;
  start: (fromIndex?: number) => void;
  next: () => void;
  back: () => void;
  skip: () => void;
  complete: () => void;
  reset: () => void;
  goToStep: (index: number) => void;
  handleStepUnavailable: () => void;
}

export type TutorialWelcomeStatus = 'unseen' | 'accepted' | 'skipped';

export interface TutorialProgressState {
  version: number;
  welcomeStatus: TutorialWelcomeStatus;
  seenSections: Record<TutorialSectionId, boolean>;
}

function createEmptySeenSections(value = false): Record<TutorialSectionId, boolean> {
  return {
    menu: value,
    prematch: value,
    match: value,
    shop: value,
    talents: value,
    album: value,
    rankings: value,
    daily: value,
    settings: value,
  };
}

const DEFAULT_PROGRESS: TutorialProgressState = {
  version: TUTORIAL_STORAGE_VERSION,
  welcomeStatus: 'unseen',
  seenSections: createEmptySeenSections(false),
};

const EMPTY_STEPS: readonly TutorialStep[] = [];

function escapeAttrValue(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, '\\$&');
}

function isElementRendered(el: HTMLElement): DOMRect | null {
  if (!el.isConnected) return null;
  const style = window.getComputedStyle(el);
  if (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    parseFloat(style.opacity || '1') <= 0
  ) {
    return null;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return null;
  return rect;
}

function rectIntersectsViewport(rect: DOMRect, vw: number, vh: number): boolean {
  return rect.bottom > 0 && rect.top < vh && rect.right > 0 && rect.left < vw;
}

/**
 * Busca el primer elemento del DOM con data-tutorial="<target>" que exista y sea visible
 * en el viewport actual (evita nodos ocultos por clases responsivas como md:hidden / hidden).
 * Si existe dentro de un contenedor con scroll pero fuera del viewport, lo desplaza suavemente.
 */
export function findVisibleTutorialTarget(
  target: string,
  allowScrollIntoView = true
): HTMLElement | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return null;
  }

  const selector = `[data-tutorial="${escapeAttrValue(target)}"]`;
  const candidates = document.querySelectorAll<HTMLElement>(selector);
  if (candidates.length === 0) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let offscreenCandidate: HTMLElement | null = null;

  for (let i = 0; i < candidates.length; i += 1) {
    const el = candidates[i];
    const rect = isElementRendered(el);
    if (!rect) continue;

    if (rectIntersectsViewport(rect, vw, vh)) {
      return el;
    }
    if (!offscreenCandidate) {
      offscreenCandidate = el;
    }
  }

  if (allowScrollIntoView && offscreenCandidate) {
    try {
      offscreenCandidate.scrollIntoView({
        block: 'center',
        inline: 'nearest',
        behavior: 'instant' as ScrollBehavior,
      });
    } catch {
      offscreenCandidate.scrollIntoView({ block: 'center', inline: 'nearest' });
    }
    const rectAfterScroll = isElementRendered(offscreenCandidate);
    if (rectAfterScroll && rectIntersectsViewport(rectAfterScroll, vw, vh)) {
      return offscreenCandidate;
    }
  }

  return null;
}

function findNextVisibleIndex(
  steps: readonly TutorialStep[],
  fromIndex: number,
  direction: 1 | -1
): number {
  for (let i = fromIndex; i >= 0 && i < steps.length; i += direction) {
    if (findVisibleTutorialTarget(steps[i].target, true)) {
      return i;
    }
  }
  return -1;
}

function readCompletedFlag(storageKey?: string): boolean {
  if (!storageKey || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(storageKey) === '1';
  } catch {
    return false;
  }
}

function writeCompletedFlag(storageKey: string | undefined, completed: boolean): void {
  if (!storageKey || typeof window === 'undefined') return;
  try {
    if (completed) {
      window.localStorage.setItem(storageKey, '1');
    } else {
      window.localStorage.removeItem(storageKey);
    }
  } catch {
    // Ignorar errores de almacenamiento (modo privado / cuota)
  }
}

export function loadTutorialProgress(): TutorialProgressState {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(TUTORIAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TutorialProgressState> | null;
      if (parsed && typeof parsed === 'object' && parsed.version === TUTORIAL_STORAGE_VERSION) {
        const welcomeStatus: TutorialWelcomeStatus =
          parsed.welcomeStatus === 'accepted' ||
          parsed.welcomeStatus === 'skipped' ||
          parsed.welcomeStatus === 'unseen'
            ? parsed.welcomeStatus
            : 'unseen';

        const seen = createEmptySeenSections(false);
        if (parsed.seenSections && typeof parsed.seenSections === 'object') {
          for (const key of ALL_TUTORIAL_SECTIONS) {
            seen[key] = Boolean(parsed.seenSections[key]);
          }
        }
        return {
          version: TUTORIAL_STORAGE_VERSION,
          welcomeStatus,
          seenSections: seen,
        };
      }
    }

    // Migración suave desde v1 si existía
    const legacyRaw = window.localStorage.getItem(LEGACY_TUTORIAL_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as {
        status?: string;
        completedPhases?: Partial<Record<TutorialPhase, boolean>>;
      } | null;
      if (legacy && typeof legacy === 'object') {
        const seen = createEmptySeenSections(false);
        if (legacy.status === 'skipped') {
          seen.prematch = true;
          seen.match = true;
          seen.shop = true;
        } else if (legacy.completedPhases) {
          seen.prematch = Boolean(legacy.completedPhases.prematch);
          seen.match = Boolean(legacy.completedPhases.match);
          seen.shop = Boolean(legacy.completedPhases.shop);
        }
        const welcomeStatus: TutorialWelcomeStatus =
          legacy.status === 'skipped'
            ? 'skipped'
            : legacy.status === 'active' || legacy.status === 'completed'
              ? 'accepted'
              : 'unseen';
        return {
          version: TUTORIAL_STORAGE_VERSION,
          welcomeStatus,
          seenSections: seen,
        };
      }
    }

    return DEFAULT_PROGRESS;
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveTutorialProgress(state: TutorialProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignorar errores de almacenamiento
  }
}

export function clearTutorialProgressStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TUTORIAL_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_TUTORIAL_STORAGE_KEY);
    window.localStorage.removeItem(PRE_MATCH_TUTORIAL_STORAGE_KEY);
  } catch {
    // Ignorar errores de almacenamiento
  }
}

export function useTutorial({
  steps,
  storageKey,
  enabled = true,
  autoStart = false,
  autoStartDelayMs = 240,
  onComplete,
  onSkip,
}: UseTutorialOptions): UseTutorialReturn {
  const [isCompleted, setIsCompleted] = useState<boolean>(() =>
    readCompletedFlag(storageKey)
  );
  const [isActive, setIsActive] = useState<boolean>(false);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);

  const directionRef = useRef<1 | -1>(1);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onSkipRef = useRef(onSkip);
  onSkipRef.current = onSkip;

  // Reinicia el cursor cuando cambia la lista de pasos (cambio de sección)
  useEffect(() => {
    setIsActive(false);
    setCurrentStepIndex(0);
    setIsCompleted(readCompletedFlag(storageKey));
    directionRef.current = 1;
  }, [steps, storageKey]);

  const markDone = useCallback(
    (reason: 'complete' | 'skip') => {
      setIsActive(false);
      setIsCompleted(true);
      writeCompletedFlag(storageKey, true);
      if (reason === 'skip') {
        onSkipRef.current?.();
      } else {
        onCompleteRef.current?.();
      }
    },
    [storageKey]
  );

  const start = useCallback(
    (fromIndex = 0) => {
      if (steps.length === 0) return;
      directionRef.current = 1;
      const safeStart = Math.max(0, Math.min(fromIndex, steps.length - 1));
      const visibleIdx = findNextVisibleIndex(steps, safeStart, 1);
      if (visibleIdx === -1) {
        return;
      }
      setCurrentStepIndex(visibleIdx);
      setIsActive(true);
    },
    [steps]
  );

  const next = useCallback(() => {
    if (steps.length === 0) {
      markDone('complete');
      return;
    }
    directionRef.current = 1;
    const nextIdx = findNextVisibleIndex(steps, currentStepIndex + 1, 1);
    if (nextIdx === -1) {
      markDone('complete');
      return;
    }
    setCurrentStepIndex(nextIdx);
  }, [steps, currentStepIndex, markDone]);

  const back = useCallback(() => {
    if (steps.length === 0) return;
    directionRef.current = -1;
    const prevIdx = findNextVisibleIndex(steps, currentStepIndex - 1, -1);
    if (prevIdx !== -1) {
      setCurrentStepIndex(prevIdx);
    }
  }, [steps, currentStepIndex]);

  const skip = useCallback(() => {
    markDone('skip');
  }, [markDone]);

  const complete = useCallback(() => {
    markDone('complete');
  }, [markDone]);

  const reset = useCallback(() => {
    writeCompletedFlag(storageKey, false);
    setIsCompleted(false);
    setIsActive(false);
    setCurrentStepIndex(0);
    directionRef.current = 1;
  }, [storageKey]);

  const goToStep = useCallback(
    (index: number) => {
      if (steps.length === 0) return;
      const clamped = Math.max(0, Math.min(index, steps.length - 1));
      const dir: 1 | -1 = clamped < currentStepIndex ? -1 : 1;
      directionRef.current = dir;
      const visibleIdx = findNextVisibleIndex(steps, clamped, dir);
      if (visibleIdx !== -1) {
        setCurrentStepIndex(visibleIdx);
        setIsActive(true);
      }
    },
    [steps, currentStepIndex]
  );

  const handleStepUnavailable = useCallback(() => {
    if (!isActive || steps.length === 0) return;
    const dir = directionRef.current;
    const primary = findNextVisibleIndex(steps, currentStepIndex + dir, dir);
    if (primary !== -1) {
      setCurrentStepIndex(primary);
      return;
    }
    const opposite: 1 | -1 = dir === 1 ? -1 : 1;
    const fallback = findNextVisibleIndex(steps, currentStepIndex + opposite, opposite);
    if (fallback !== -1) {
      directionRef.current = opposite;
      setCurrentStepIndex(fallback);
      return;
    }
    setIsActive(false);
  }, [isActive, steps, currentStepIndex]);

  useEffect(() => {
    if (!enabled && isActive) {
      setIsActive(false);
    }
  }, [enabled, isActive]);

  useEffect(() => {
    if (!enabled || !autoStart || isCompleted || isActive || steps.length === 0) {
      return;
    }
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const delayMs = prefersReducedMotion ? 0 : Math.max(0, autoStartDelayMs);
    let frameId: number | null = null;
    const triggerStart = () => {
      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        const firstVisible = findNextVisibleIndex(steps, 0, 1);
        if (firstVisible !== -1) {
          directionRef.current = 1;
          setCurrentStepIndex(firstVisible);
          setIsActive(true);
        }
      });
    };
    const timerId =
      delayMs > 0 ? window.setTimeout(triggerStart, delayMs) : null;
    if (delayMs === 0) {
      triggerStart();
    }
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      if (frameId !== null) window.cancelAnimationFrame(frameId);
    };
  }, [enabled, autoStart, autoStartDelayMs, isCompleted, isActive, steps]);

  const currentStep =
    isActive && currentStepIndex >= 0 && currentStepIndex < steps.length
      ? steps[currentStepIndex]
      : null;

  const canGoBack = currentStepIndex > 0;
  const isLastStep = currentStepIndex >= steps.length - 1;

  return {
    isActive: isActive && enabled && currentStep !== null,
    isCompleted,
    steps,
    currentStepIndex,
    currentStep,
    totalSteps: steps.length,
    canGoBack,
    isLastStep,
    start,
    next,
    back,
    skip,
    complete,
    reset,
    goToStep,
    handleStepUnavailable,
  };
}

export interface UseGuidedTutorialOptions {
  /** Lista ordenada de secciones visibles actualmente (se elegirá la primera pendiente) */
  visibleSections: readonly TutorialSectionId[];
  /** Bloqueo global (ej. TabletPortraitOverlay) */
  globalBlocked: boolean;
  /** Si el modal de bienvenida puede mostrarse (en menú, sin run guardada, sin otros modales) */
  canShowWelcome: boolean;
}

export interface UseGuidedTutorialReturn extends UseTutorialReturn {
  progress: TutorialProgressState;
  activeSection: TutorialSectionId | null;
  shouldShowWelcome: boolean;
  acceptWelcome: () => void;
  dismissWelcome: () => void;
  replayTutorial: (section?: TutorialSectionId) => void;
  resetToUnseen: () => void;
}

export function useGuidedTutorial({
  visibleSections,
  globalBlocked,
  canShowWelcome,
}: UseGuidedTutorialOptions): UseGuidedTutorialReturn {
  const [progress, setProgress] = useState<TutorialProgressState>(() =>
    loadTutorialProgress()
  );
  const [forcedSection, setForcedSection] = useState<TutorialSectionId | null>(null);
  // Limita a 1 sección automática por visita de pantalla (evita encadenar prematch + talents = 6 pasos seguidos)
  const primaryScreenSection = visibleSections[0] ?? null;
  const [completedScreenSection, setCompletedScreenSection] =
    useState<TutorialSectionId | null>(null);

  useEffect(() => {
    setCompletedScreenSection(null);
  }, [primaryScreenSection]);

  const isSectionEligible = useCallback(
    (section: TutorialSectionId): boolean => {
      if (forcedSection === section) return true;
      if (progress.welcomeStatus !== 'accepted') return false;
      return !progress.seenSections[section];
    },
    [forcedSection, progress.seenSections, progress.welcomeStatus]
  );

  const activeSection = useMemo<TutorialSectionId | null>(() => {
    if (globalBlocked) return null;
    if (forcedSection && visibleSections.includes(forcedSection)) {
      return forcedSection;
    }
    if (
      completedScreenSection !== null &&
      completedScreenSection === primaryScreenSection
    ) {
      return null;
    }
    for (const section of visibleSections) {
      if (isSectionEligible(section)) {
        return section;
      }
    }
    return null;
  }, [
    globalBlocked,
    forcedSection,
    visibleSections,
    completedScreenSection,
    primaryScreenSection,
    isSectionEligible,
  ]);

  const steps = useMemo(
    () => (activeSection ? TUTORIAL_STEPS_BY_SECTION[activeSection] : EMPTY_STEPS),
    [activeSection]
  );

  const handleSectionComplete = useCallback(() => {
    if (!activeSection) return;
    const wasForced = forcedSection === activeSection;
    if (wasForced) {
      setForcedSection(null);
    } else if (primaryScreenSection) {
      setCompletedScreenSection(primaryScreenSection);
    }
    setProgress((prev) => {
      const nextState: TutorialProgressState = {
        ...prev,
        seenSections: {
          ...prev.seenSections,
          [activeSection]: true,
        },
      };
      saveTutorialProgress(nextState);
      return nextState;
    });
  }, [activeSection, forcedSection, primaryScreenSection]);

  const handleSectionSkip = useCallback(() => {
    if (!activeSection) return;
    if (forcedSection === activeSection) {
      setForcedSection(null);
    }
    setCompletedScreenSection(null);
    setProgress((prev) => {
      const nextState: TutorialProgressState = {
        ...prev,
        version: TUTORIAL_STORAGE_VERSION,
        welcomeStatus: 'skipped',
        seenSections: createEmptySeenSections(true),
      };
      saveTutorialProgress(nextState);
      return nextState;
    });
  }, [activeSection, forcedSection]);

  const tutorial = useTutorial({
    steps,
    enabled: activeSection !== null && !globalBlocked,
    autoStart: true,
    autoStartDelayMs: forcedSection ? 0 : 240,
    onComplete: handleSectionComplete,
    onSkip: handleSectionSkip,
  });

  const acceptWelcome = useCallback(() => {
    setForcedSection(null);
    setCompletedScreenSection(null);
    setProgress((prev) => {
      const nextState: TutorialProgressState = {
        ...prev,
        version: TUTORIAL_STORAGE_VERSION,
        welcomeStatus: 'accepted',
        seenSections: {
          ...prev.seenSections,
          prematch: false,
          match: false,
          shop: false,
        },
      };
      saveTutorialProgress(nextState);
      return nextState;
    });
    tutorial.reset();
  }, [tutorial]);

  const dismissWelcome = useCallback(() => {
    setForcedSection(null);
    setCompletedScreenSection(null);
    setProgress((prev) => {
      const nextState: TutorialProgressState = {
        ...prev,
        version: TUTORIAL_STORAGE_VERSION,
        welcomeStatus: 'skipped',
        seenSections: createEmptySeenSections(true),
      };
      saveTutorialProgress(nextState);
      return nextState;
    });
    tutorial.reset();
  }, [tutorial]);

  const replayTutorial = useCallback(
    (section?: TutorialSectionId) => {
      setCompletedScreenSection(null);
      if (!section) {
        setForcedSection(null);
        const nextState: TutorialProgressState = {
          version: TUTORIAL_STORAGE_VERSION,
          welcomeStatus: 'accepted',
          seenSections: createEmptySeenSections(false),
        };
        saveTutorialProgress(nextState);
        setProgress(nextState);
        tutorial.reset();
        return;
      }

      setForcedSection(section);
      setProgress((prev) => {
        const nextState: TutorialProgressState = {
          ...prev,
          version: TUTORIAL_STORAGE_VERSION,
          seenSections: {
            ...prev.seenSections,
            [section]: false,
          },
        };
        saveTutorialProgress(nextState);
        return nextState;
      });
      tutorial.reset();
    },
    [tutorial]
  );

  const resetToUnseen = useCallback(() => {
    clearTutorialProgressStorage();
    setForcedSection(null);
    setCompletedScreenSection(null);
    setProgress(DEFAULT_PROGRESS);
    tutorial.reset();
  }, [tutorial]);

  const shouldShowWelcome = progress.welcomeStatus === 'unseen' && canShowWelcome;

  return {
    ...tutorial,
    progress,
    activeSection,
    shouldShowWelcome,
    acceptWelcome,
    dismissWelcome,
    replayTutorial,
    resetToUnseen,
  };
}
