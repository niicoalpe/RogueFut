import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

type Listener = () => void;

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
let installedFlag = false;
let initialized = false;
const listeners = new Set<Listener>();

function notifyListeners(): void {
  listeners.forEach((listener) => listener());
}

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const navStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  return mediaStandalone || navStandalone;
}

export function isIosSafariBrowser(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  const isIosDevice =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIosDevice) return false;
  const isSafari =
    /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
  return isSafari;
}

function initPwaInstallListeners(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  installedFlag = isRunningStandalone();

  window.addEventListener('beforeinstallprompt', (event: Event) => {
    event.preventDefault();
    deferredInstallPrompt = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    installedFlag = true;
    notifyListeners();
  });

  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(display-mode: standalone)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        installedFlag = true;
        deferredInstallPrompt = null;
        notifyListeners();
      }
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
    }
  }
}

// Register immediately at module load so an early beforeinstallprompt is never missed.
initPwaInstallListeners();

export interface PwaInstallState {
  canInstall: boolean;
  isIosSafari: boolean;
  isInstalled: boolean;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

export function usePwaInstall(): PwaInstallState {
  const [, setTick] = useState(0);

  useEffect(() => {
    initPwaInstallListeners();
    const onUpdate = () => setTick((n) => n + 1);
    listeners.add(onUpdate);
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredInstallPrompt) return 'unavailable' as const;
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    notifyListeners();
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        installedFlag = true;
        notifyListeners();
      }
      return outcome;
    } catch {
      return 'dismissed' as const;
    }
  }, []);

  const isInstalled = installedFlag || isRunningStandalone();
  const canInstall = !isInstalled && deferredInstallPrompt !== null;
  const isIosSafari = !isInstalled && !canInstall && isIosSafariBrowser();

  return {
    canInstall,
    isIosSafari,
    isInstalled,
    promptInstall,
  };
}
