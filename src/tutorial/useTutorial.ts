import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PRE_MATCH_TUTORIAL_STORAGE_KEY,
  TUTORIAL_STEPS_BY_PHASE,
  TUTORIAL_STORAGE_KEY,
  type TutorialPhase,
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

export type TutorialLifecycleStatus = 'unseen' | 'active' | 'completed' | 'skipped';

export interface TutorialProgressState {
  status: TutorialLifecycleStatus;
  completedPhases: Record<TutorialPhase, boolean>;
}

const DEFAULT_PROGRESS: TutorialProgressState = {
  status: 'unseen',
  completedPhases: {
    prematch: false,
    match: false,
    shop: false,
  },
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
    offscreenCandidate.scrollIntoView({ block: 'center', inline: 'nearest' });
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
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<TutorialProgressState> | null;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_PROGRESS;

    const status: TutorialLifecycleStatus =
      parsed.status === 'active' ||
      parsed.status === 'completed' ||
      parsed.status === 'skipped' ||
      parsed.status === 'unseen'
        ? parsed.status
        : 'unseen';

    const phases = parsed.completedPhases;
    return {
      status,
      completedPhases: {
        prematch: Boolean(phases?.prematch),
        match: Boolean(phases?.match),
        shop: Boolean(phases?.shop),
      },
    };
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

  // Reinicia el cursor cuando cambia la lista de pasos (cambio de fase)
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
    // Ningún paso es visible ahora mismo: cerramos sin romper el flujo
    setIsActive(false);
  }, [isActive, steps, currentStepIndex]);

  // Cierra el overlay si se deshabilita el contexto (cambio de pantalla o modal abierto)
  useEffect(() => {
    if (!enabled && isActive) {
      setIsActive(false);
    }
  }, [enabled, isActive]);

  // Auto-arranque tras el primer frame de pintura cuando la pantalla está lista
  useEffect(() => {
    if (!enabled || !autoStart || isCompleted || isActive || steps.length === 0) {
      return;
    }
    const frameId = window.requestAnimationFrame(() => {
      const firstVisible = findNextVisibleIndex(steps, 0, 1);
      if (firstVisible !== -1) {
        directionRef.current = 1;
        setCurrentStepIndex(firstVisible);
        setIsActive(true);
      }
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [enabled, autoStart, isCompleted, isActive, steps]);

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
  /** Fase actual de tutorial elegible ('prematch' | 'match' | 'shop' | null) */
  activePhase: TutorialPhase | null;
  /** Si el overlay puede mostrarse ahora (carrera normal, sin modales encima, sin bloqueo tablet) */
  enabled: boolean;
  /** Si el modal de bienvenida puede mostrarse (en menú, sin run guardada, sin otros modales) */
  canShowWelcome: boolean;
}

export interface UseGuidedTutorialReturn extends UseTutorialReturn {
  progress: TutorialProgressState;
  shouldShowWelcome: boolean;
  acceptWelcome: () => void;
  dismissWelcome: () => void;
  replayTutorial: () => void;
  resetToUnseen: () => void;
}

export function useGuidedTutorial({
  activePhase,
  enabled,
  canShowWelcome,
}: UseGuidedTutorialOptions): UseGuidedTutorialReturn {
  const [progress, setProgress] = useState<TutorialProgressState>(() =>
    loadTutorialProgress()
  );

  const steps = useMemo(
    () => (activePhase ? TUTORIAL_STEPS_BY_PHASE[activePhase] : EMPTY_STEPS),
    [activePhase]
  );

  const phasePending =
    activePhase !== null &&
    progress.status === 'active' &&
    !progress.completedPhases[activePhase];

  const handlePhaseComplete = useCallback(() => {
    if (!activePhase) return;
    setProgress((prev) => {
      const nextPhases: Record<TutorialPhase, boolean> = {
        ...prev.completedPhases,
        [activePhase]: true,
      };
      const allDone = nextPhases.prematch && nextPhases.match && nextPhases.shop;
      const nextState: TutorialProgressState = {
        status: allDone ? 'completed' : prev.status,
        completedPhases: nextPhases,
      };
      saveTutorialProgress(nextState);
      return nextState;
    });
  }, [activePhase]);

  const handleSkipAll = useCallback(() => {
    setProgress((prev) => {
      const nextState: TutorialProgressState = {
        ...prev,
        status: 'skipped',
      };
      saveTutorialProgress(nextState);
      return nextState;
    });
  }, []);

  const tutorial = useTutorial({
    steps,
    enabled: enabled && phasePending,
    autoStart: true,
    onComplete: handlePhaseComplete,
    onSkip: handleSkipAll,
  });

  const acceptWelcome = useCallback(() => {
    const nextState: TutorialProgressState = {
      status: 'active',
      completedPhases: {
        prematch: false,
        match: false,
        shop: false,
      },
    };
    saveTutorialProgress(nextState);
    setProgress(nextState);
    tutorial.reset();
  }, [tutorial]);

  const dismissWelcome = useCallback(() => {
    const nextState: TutorialProgressState = {
      status: 'skipped',
      completedPhases: {
        prematch: false,
        match: false,
        shop: false,
      },
    };
    saveTutorialProgress(nextState);
    setProgress(nextState);
    tutorial.reset();
  }, [tutorial]);

  const replayTutorial = useCallback(() => {
    const nextState: TutorialProgressState = {
      status: 'active',
      completedPhases: {
        prematch: false,
        match: false,
        shop: false,
      },
    };
    saveTutorialProgress(nextState);
    setProgress(nextState);
    tutorial.reset();
  }, [tutorial]);

  const resetToUnseen = useCallback(() => {
    clearTutorialProgressStorage();
    setProgress(DEFAULT_PROGRESS);
    tutorial.reset();
  }, [tutorial]);

  const shouldShowWelcome = progress.status === 'unseen' && canShowWelcome;

  return {
    ...tutorial,
    progress,
    shouldShowWelcome,
    acceptWelcome,
    dismissWelcome,
    replayTutorial,
    resetToUnseen,
  };
}
