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
 * Los móviles (lado corto < 600 px) quedan excluidos y nunca activan la regla de tablet.
 */
export function isTabletViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const shortSide = Math.min(window.innerWidth, window.innerHeight);
  return shortSide >= 600 && isCoarsePointer();
}

/**
 * Devuelve true cuando un teléfono (lado corto < 600 px, ancho <= 1023 px) está en orientación horizontal.
 * Coincide con la variante @custom-variant mland de index.css.
 * No requiere pointer: coarse para que los viewports estrechos/emulados se comporten igual.
 */
export function isMobileLandscapeViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const shortSide = Math.min(window.innerWidth, window.innerHeight);
  return (
    shortSide < 600 &&
    window.innerWidth > window.innerHeight &&
    window.innerWidth <= 1023
  );
}

/**
 * Devuelve true cuando la vista corresponde a móvil vertical (ancho < 768 px y no horizontal).
 */
export function isMobileVerticalViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth < 768 &&
    window.innerHeight > 520 &&
    !isMobileLandscapeViewport()
  );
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

/**
 * Suscribe al estado de teléfono en horizontal (lado corto < 600 px y ancho > alto)
 * sin forzar orientación ni resetear estado al rotar.
 */
export function useMobileLandscape(): boolean {
  const [isMland, setIsMland] = useState<boolean>(() => isMobileLandscapeViewport());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const sync = () => {
      const next = isMobileLandscapeViewport();
      setIsMland((prev) => (prev === next ? prev : next));
    };

    sync();

    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);

    const landscapeMq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(orientation: landscape)')
        : null;
    landscapeMq?.addEventListener?.('change', sync);

    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      landscapeMq?.removeEventListener?.('change', sync);
    };
  }, []);

  return isMland;
}
