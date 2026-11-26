import { useEffect, useState } from 'react';

/**
 * Devuelve true si el dispositivo principal usa puntero táctil grueso (pointer: coarse).
 */
export function isCoarsePointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(pointer: coarse)').matches;
}

/**
 * Detección de tablet: lado corto >= 600 px CSS y puntero táctil (pointer: coarse).
 * Los móviles (lado corto < 600 px) quedan excluidos y mantienen su flujo vertical.
 */
export function isTabletViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const shortSide = Math.min(window.innerWidth, window.innerHeight);
  return shortSide >= 600 && isCoarsePointer();
}

/**
 * Devuelve true cuando una tablet está en orientación vertical (alto > ancho).
 */
export function isTabletPortraitViewport(): boolean {
  if (!isTabletViewport()) return false;
  return window.innerHeight > window.innerWidth;
}

function isFullscreenOrInstalled(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const isFullscreen = Boolean(document.fullscreenElement);
  const isStandaloneMedia =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const isIosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isFullscreen || isStandaloneMedia || isIosStandalone;
}

/**
 * Intenta bloquear la orientación en horizontal cuando la tablet está en pantalla
 * completa o instalada como PWA. Ignora silenciosamente errores en navegadores sin soporte.
 */
export function tryLockTabletLandscape(): void {
  if (!isTabletViewport() || !isFullscreenOrInstalled()) return;
  try {
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (mode: string) => Promise<void> })
      | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      const maybePromise = orientation.lock('landscape');
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Algunos navegadores rechazan orientation.lock fuera de contextos soportados.
        });
      }
    }
  } catch {
    // Silencioso por compatibilidad entre navegadores.
  }
}

export interface TabletOrientationState {
  isTablet: boolean;
  isTabletPortrait: boolean;
}

/**
 * Suscribe al estado de tablet y orientación vertical, y gestiona el intento
 * de bloqueo a horizontal cuando está en fullscreen o PWA instalada.
 */
export function useTabletOrientation(): TabletOrientationState {
  const [state, setState] = useState<TabletOrientationState>(() => ({
    isTablet: isTabletViewport(),
    isTabletPortrait: isTabletPortraitViewport(),
  }));

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const sync = () => {
      const nextIsTablet = isTabletViewport();
      const nextIsPortrait = isTabletPortraitViewport();
      setState((prev) =>
        prev.isTablet === nextIsTablet && prev.isTabletPortrait === nextIsPortrait
          ? prev
          : { isTablet: nextIsTablet, isTabletPortrait: nextIsPortrait }
      );
      tryLockTabletLandscape();
    };

    sync();

    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    document.addEventListener('fullscreenchange', sync);

    const coarseMq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    const portraitMq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(orientation: portrait)')
        : null;

    coarseMq?.addEventListener?.('change', sync);
    portraitMq?.addEventListener?.('change', sync);

    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      document.removeEventListener('fullscreenchange', sync);
      coarseMq?.removeEventListener?.('change', sync);
      portraitMq?.removeEventListener?.('change', sync);
    };
  }, []);

  return state;
}
