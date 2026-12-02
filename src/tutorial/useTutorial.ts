import { useCallback, useEffect, useRef, useState } from 'react';
import type { TutorialStep } from './steps';

export interface UseTutorialOptions {
  /** Lista ordenada de pasos del tutorial */
  steps: readonly TutorialStep[];
  /** Clave opcional en localStorage para recordar si ya se completó o saltó */
  storageKey?: string;
  /** Permite pausar/desactivar el tutorial cuando la pantalla no está visible o hay un modal encima */
  enabled?: boolean;
  /** Si es true, arranca automáticamente al entrar en la pantalla si aún no se completó */
  autoStart?: boolean;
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

function escapeAttrValue(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, '\\$&');
}

/**
 * Busca el primer elemento del DOM con data-tutorial="<target>" que exista y sea visible
 * en el viewport actual (evita nodos ocultos por clases responsivas como md:hidden / hidden).
 */
export function findVisibleTutorialTarget(target: string): HTMLElement | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return null;
  }

  const selector = `[data-tutorial="${escapeAttrValue(target)}"]`;
  const candidates = document.querySelectorAll<HTMLElement>(selector);
  if (candidates.length === 0) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  for (let i = 0; i < candidates.length; i += 1) {
    const el = candidates[i];
    if (!el.isConnected) continue;

    const style = window.getComputedStyle(el);
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      parseFloat(style.opacity || '1') <= 0
    ) {
      continue;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) continue;

    const intersectsViewport =
      rect.bottom > 0 && rect.top < vh && rect.right > 0 && rect.left < vw;
    if (!intersectsViewport) continue;

    return el;
  }

  return null;
}

function findNextVisibleIndex(
  steps: readonly TutorialStep[],
  fromIndex: number,
  direction: 1 | -1
): number {
  for (let i = fromIndex; i >= 0 && i < steps.length; i += direction) {
    if (findVisibleTutorialTarget(steps[i].target)) {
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

export function useTutorial({
  steps,
  storageKey,
  enabled = true,
  autoStart = false,
}: UseTutorialOptions): UseTutorialReturn {
  const [isCompleted, setIsCompleted] = useState<boolean>(() =>
    readCompletedFlag(storageKey)
  );
  const [isActive, setIsActive] = useState<boolean>(false);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);

  const directionRef = useRef<1 | -1>(1);

  const markDone = useCallback(() => {
    setIsActive(false);
    setIsCompleted(true);
    writeCompletedFlag(storageKey, true);
  }, [storageKey]);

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
      markDone();
      return;
    }
    directionRef.current = 1;
    const nextIdx = findNextVisibleIndex(steps, currentStepIndex + 1, 1);
    if (nextIdx === -1) {
      markDone();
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
    markDone();
  }, [markDone]);

  const complete = useCallback(() => {
    markDone();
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
