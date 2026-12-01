import { MusicThemeParams, MusicWaveform } from '../core/rivalThemes';
import { getSharedAudioContext } from './audio';

const SCHEDULER_INTERVAL_MS = 75;
const SCHEDULE_AHEAD_SEC = 0.16;
const MAX_MUSIC_GAIN = 0.24;
const FADE_OUT_MS = 220;
const FADE_IN_SEC = 0.32;
const TAB_HIDE_FADE_SEC = 0.08;
const TAB_SHOW_FADE_SEC = 0.25;

const DUCK_GAIN_LEVEL = 0.27;
const DUCK_FILTER_HZ = 440;
const DUCK_RAMP_SEC = 0.17;

let initialized = false;
let unlocked = false;
let musicEnabled = true;
let musicVolume = 0.65;
let isDucked = false;
let isTabHidden =
  typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false;

let desiredTheme: MusicThemeParams | null = null;
let activeTheme: MusicThemeParams | null = null;

let schedulerId: number | null = null;
let fadeTimeoutId: number | null = null;
let transitionToken = 0;
let stepIndex = 0;
let barIndex = 0;
let nextNoteTime = 0;

let boundCtx: AudioContext | null = null;
let themeFilter: BiquadFilterNode | null = null;
let themeFadeGain: GainNode | null = null;
let duckGain: GainNode | null = null;
let musicMasterGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0.65;
  return Math.max(0, Math.min(1, volume));
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function degreeToMidi(
  rootMidi: number,
  scaleIntervals: readonly number[],
  degree: number
): number {
  const len = scaleIntervals.length;
  if (len === 0) return rootMidi;
  const octaveOffset = Math.floor(degree / len);
  const scaleIdx = ((degree % len) + len) % len;
  return rootMidi + octaveOffset * 12 + scaleIntervals[scaleIdx];
}

function stepHash(cycleIndex: number, bar: number, step: number): number {
  let h = 0x811c9dc5;
  h = Math.imul(h ^ (cycleIndex + 1), 0x01000193) >>> 0;
  h = Math.imul(h ^ (bar + 1), 0x01000193) >>> 0;
  h = Math.imul(h ^ (step + 1), 0x01000193) >>> 0;
  return h >>> 0;
}

function getTargetFilterHz(theme: MusicThemeParams | null, bar: number): number {
  const baseHz = theme?.filterCutoffHz ?? 1100;
  const posInCycle = bar % 8;
  // Apertura suave en sección B (compases 4-7) y recogimiento cálido en A (0-3)
  const breathFactor = posInCycle >= 4 ? 1.1 : 0.92 + (posInCycle % 4) * 0.03;
  return Math.max(500, Math.min(1800, baseHz * breathFactor));
}

function getTargetMasterGain(): number {
  return musicEnabled ? musicVolume * MAX_MUSIC_GAIN : 0;
}

function ensureAudioNodes(): AudioContext | null {
  if (!unlocked) return null;
  const ctx = getSharedAudioContext();
  if (!ctx) return null;

  if (
    boundCtx !== ctx ||
    !themeFilter ||
    !themeFadeGain ||
    !duckGain ||
    !musicMasterGain
  ) {
    boundCtx = ctx;

    themeFilter = ctx.createBiquadFilter();
    themeFilter.type = 'lowpass';
    themeFilter.frequency.setValueAtTime(
      isDucked
        ? DUCK_FILTER_HZ
        : getTargetFilterHz(activeTheme ?? desiredTheme, barIndex),
      ctx.currentTime
    );
    themeFilter.Q.setValueAtTime(0.7, ctx.currentTime);

    themeFadeGain = ctx.createGain();
    themeFadeGain.gain.setValueAtTime(0, ctx.currentTime);

    duckGain = ctx.createGain();
    duckGain.gain.setValueAtTime(isDucked ? DUCK_GAIN_LEVEL : 1, ctx.currentTime);

    musicMasterGain = ctx.createGain();
    musicMasterGain.gain.setValueAtTime(getTargetMasterGain(), ctx.currentTime);

    themeFilter.connect(themeFadeGain);
    themeFadeGain.connect(duckGain);
    duckGain.connect(musicMasterGain);
    musicMasterGain.connect(ctx.destination);

    // Único buffer de ruido determinista LCG por AudioContext (shaker / rimshot suave)
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.06));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 0x6d2b79f5;
    for (let i = 0; i < length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff) * 2 - 1;
    }
    noiseBuffer = buffer;
  }

  return ctx;
}

function clearFadeTimeout(): void {
  if (fadeTimeoutId !== null && typeof window !== 'undefined') {
    window.clearTimeout(fadeTimeoutId);
    fadeTimeoutId = null;
  }
}

function stopScheduler(): void {
  if (schedulerId !== null && typeof window !== 'undefined') {
    window.clearInterval(schedulerId);
    schedulerId = null;
  }
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  durationSec: number,
  wave: MusicWaveform,
  peakGain: number,
  attackSec: number
): void {
  if (!themeFilter) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  // Atenuar armónicos brillantes si la onda es sawtooth o square
  const waveScale = wave === 'sawtooth' || wave === 'square' ? 0.55 : 1;
  const effectivePeak = Math.max(0.0002, peakGain * waveScale);

  osc.type = wave;
  osc.frequency.setValueAtTime(Math.max(25, freq), startTime);

  const safeAttack = Math.min(attackSec, durationSec * 0.35);
  const sustainPoint = startTime + safeAttack + (durationSec - safeAttack) * 0.35;

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(effectivePeak, startTime + safeAttack);
  gain.gain.exponentialRampToValueAtTime(
    Math.max(0.0001, effectivePeak * 0.52),
    sustainPoint
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  osc.connect(gain);
  gain.connect(themeFilter);

  osc.start(startTime);
  osc.stop(startTime + durationSec + 0.03);
}

function scheduleKick(ctx: AudioContext, startTime: number, gainLevel: number): void {
  if (!themeFadeGain) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(96, startTime);
  osc.frequency.exponentialRampToValueAtTime(44, startTime + 0.14);

  const peak = Math.max(0.0002, 0.28 * gainLevel);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(peak, startTime + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.14);

  osc.connect(gain);
  gain.connect(themeFadeGain);

  osc.start(startTime);
  osc.stop(startTime + 0.16);
}

function scheduleNoisePerc(
  ctx: AudioContext,
  startTime: number,
  kind: 'hat' | 'rim',
  gainLevel: number
): void {
  if (!themeFadeGain || !noiseBuffer) return;

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  if (kind === 'hat') {
    filter.frequency.setValueAtTime(4600, startTime);
    filter.Q.setValueAtTime(1.2, startTime);
  } else {
    filter.frequency.setValueAtTime(1350, startTime);
    filter.Q.setValueAtTime(1.8, startTime);
  }

  const attack = kind === 'hat' ? 0.008 : 0.005;
  const duration = kind === 'hat' ? 0.045 : 0.05;
  const peak = Math.max(0.0002, (kind === 'hat' ? 0.07 : 0.11) * gainLevel);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(peak, startTime + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(themeFadeGain);

  src.start(startTime);
  src.stop(startTime + duration + 0.01);
}

function scheduleStep(
  ctx: AudioContext,
  theme: MusicThemeParams,
  bar: number,
  step: number,
  time: number
): void {
  const stepDur = 60 / theme.tempoBpm / 4;
  const swingOffset =
    theme.swing && step % 2 === 1 ? stepDur * Math.min(0.12, theme.swing) : 0;
  const scheduledTime = time + swingOffset;

  // Respiración sutil del filtro al cambiar de compás (respetando el ducking)
  if (step === 0 && themeFilter && !isDucked) {
    themeFilter.frequency.setTargetAtTime(
      getTargetFilterHz(theme, bar),
      scheduledTime,
      0.18
    );
  }

  const chordDegree = theme.chordProgression[bar % 4] ?? 0;
  const isSectionB = Math.floor(bar / 4) % 2 === 1;
  const cycleIndex = Math.floor(bar / 8);
  const variationHash = stepHash(cycleIndex, bar, step);

  if (theme.scaleIntervals.length > 0) {
    const bassOffset = theme.bassPattern[step % theme.bassPattern.length] ?? -1;
    if (bassOffset >= 0) {
      const bassMidi = degreeToMidi(
        theme.rootMidi,
        theme.scaleIntervals,
        chordDegree + bassOffset
      );
      scheduleTone(
        ctx,
        midiToFreq(bassMidi),
        scheduledTime,
        stepDur * 1.85,
        theme.bassWave,
        0.26,
        0.022
      );
    }

    const activeArpPattern = isSectionB ? theme.arpPatternB : theme.arpPattern;
    const arpOffset = activeArpPattern[step % activeArpPattern.length] ?? -1;
    const shouldRest = step !== 0 && cycleIndex > 0 && variationHash % 100 < 15;
    if (arpOffset >= 0 && !shouldRest) {
      const octaveLift =
        isSectionB && cycleIndex % 2 === 1 && variationHash % 11 === 0 ? 12 : 0;
      const arpMidi =
        degreeToMidi(
          theme.rootMidi + 12 + octaveLift,
          theme.scaleIntervals,
          chordDegree + arpOffset
        );
      scheduleTone(
        ctx,
        midiToFreq(arpMidi),
        scheduledTime,
        stepDur * 1.45,
        theme.arpWave,
        0.13,
        0.025
      );
    }

    if (isSectionB) {
      const leadOffset = theme.leadPatternB[step % theme.leadPatternB.length] ?? -1;
      if (leadOffset >= 0) {
        const leadMidi = degreeToMidi(
          theme.rootMidi + 24,
          theme.scaleIntervals,
          chordDegree + leadOffset
        );
        scheduleTone(
          ctx,
          midiToFreq(leadMidi),
          scheduledTime,
          stepDur * 2.2,
          theme.leadWave ?? 'sine',
          0.095,
          0.04
        );
      }
    }
  }

  const percCode = theme.percPattern[step % theme.percPattern.length] ?? 0;
  if (percCode > 0 && theme.percGain > 0) {
    if (percCode === 1 || percCode === 3) {
      scheduleKick(ctx, scheduledTime, theme.percGain);
    }
    if (percCode === 2 || percCode === 3) {
      scheduleNoisePerc(ctx, scheduledTime, 'hat', theme.percGain);
    }
    if (percCode === 4) {
      scheduleNoisePerc(ctx, scheduledTime, 'rim', theme.percGain);
    }
  }
}

function runSchedulerTick(): void {
  if (!unlocked || !musicEnabled || isTabHidden || !activeTheme) {
    return;
  }
  const ctx = ensureAudioNodes();
  if (!ctx || ctx.state !== 'running') {
    return;
  }

  const stepDur = 60 / activeTheme.tempoBpm / 4;
  if (nextNoteTime < ctx.currentTime - 0.1) {
    nextNoteTime = ctx.currentTime + 0.04;
  }

  while (nextNoteTime < ctx.currentTime + SCHEDULE_AHEAD_SEC) {
    scheduleStep(ctx, activeTheme, barIndex, stepIndex, nextNoteTime);
    stepIndex = (stepIndex + 1) % 16;
    if (stepIndex === 0) {
      barIndex++;
    }
    nextNoteTime += stepDur;
  }
}

function startSchedulerAndFadeIn(theme: MusicThemeParams, fadeSec = FADE_IN_SEC): void {
  const ctx = ensureAudioNodes();
  if (!ctx || !themeFilter || !themeFadeGain || !duckGain || !musicMasterGain) return;

  if (ctx.state === 'suspended') {
    void ctx.resume();
  }

  activeTheme = theme;
  stepIndex = 0;
  barIndex = 0;
  nextNoteTime = ctx.currentTime + 0.05;

  themeFilter.frequency.setTargetAtTime(
    isDucked ? DUCK_FILTER_HZ : getTargetFilterHz(theme, 0),
    ctx.currentTime,
    0.04
  );
  duckGain.gain.setTargetAtTime(
    isDucked ? DUCK_GAIN_LEVEL : 1,
    ctx.currentTime,
    0.04
  );
  musicMasterGain.gain.setTargetAtTime(getTargetMasterGain(), ctx.currentTime, 0.02);

  themeFadeGain.gain.cancelScheduledValues(ctx.currentTime);
  themeFadeGain.gain.setValueAtTime(themeFadeGain.gain.value, ctx.currentTime);
  themeFadeGain.gain.linearRampToValueAtTime(1, ctx.currentTime + fadeSec);

  stopScheduler();
  if (typeof window !== 'undefined') {
    schedulerId = window.setInterval(runSchedulerTick, SCHEDULER_INTERVAL_MS);
  }
  runSchedulerTick();
}

function fadeOutAndStop(fadeSec: number, onStopped?: () => void): void {
  clearFadeTimeout();
  const ctx = boundCtx;
  if (!ctx || !themeFadeGain) {
    stopScheduler();
    activeTheme = null;
    onStopped?.();
    return;
  }

  const now = ctx.currentTime;
  themeFadeGain.gain.cancelScheduledValues(now);
  themeFadeGain.gain.setValueAtTime(themeFadeGain.gain.value, now);
  themeFadeGain.gain.linearRampToValueAtTime(0, now + fadeSec);

  const token = ++transitionToken;
  if (typeof window !== 'undefined') {
    fadeTimeoutId = window.setTimeout(() => {
      fadeTimeoutId = null;
      if (token !== transitionToken) return;
      stopScheduler();
      activeTheme = null;
      onStopped?.();
    }, Math.ceil(fadeSec * 1000) + 20);
  } else {
    stopScheduler();
    activeTheme = null;
    onStopped?.();
  }
}

function applyPlaybackState(): void {
  if (!unlocked) return;

  if (!musicEnabled || isTabHidden || !desiredTheme) {
    if (schedulerId !== null || activeTheme !== null) {
      fadeOutAndStop(isTabHidden ? TAB_HIDE_FADE_SEC : FADE_OUT_MS / 1000);
    }
    return;
  }

  if (activeTheme && activeTheme.id === desiredTheme.id && schedulerId !== null) {
    const ctx = ensureAudioNodes();
    if (ctx && musicMasterGain) {
      musicMasterGain.gain.setTargetAtTime(getTargetMasterGain(), ctx.currentTime, 0.02);
    }
    return;
  }

  if (activeTheme && schedulerId !== null) {
    const targetTheme = desiredTheme;
    const token = ++transitionToken;
    clearFadeTimeout();

    const ctx = boundCtx;
    if (ctx && themeFadeGain) {
      const now = ctx.currentTime;
      themeFadeGain.gain.cancelScheduledValues(now);
      themeFadeGain.gain.setValueAtTime(themeFadeGain.gain.value, now);
      themeFadeGain.gain.linearRampToValueAtTime(0, now + FADE_OUT_MS / 1000);
    }

    if (typeof window !== 'undefined') {
      fadeTimeoutId = window.setTimeout(() => {
        fadeTimeoutId = null;
        if (token !== transitionToken) return;
        stopScheduler();
        if (!unlocked || !musicEnabled || isTabHidden || desiredTheme?.id !== targetTheme.id) {
          return;
        }
        startSchedulerAndFadeIn(targetTheme, FADE_IN_SEC);
      }, FADE_OUT_MS);
    }
    return;
  }

  transitionToken++;
  clearFadeTimeout();
  startSchedulerAndFadeIn(desiredTheme, isTabHidden ? TAB_SHOW_FADE_SEC : FADE_IN_SEC);
}

/**
 * Inicializa los listeners de primera interacción móvil y visibilidad de pestaña.
 * Devuelve la función de limpieza para desmontar el controlador.
 */
export function initMusicController(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  if (initialized) {
    return () => {};
  }
  initialized = true;
  isTabHidden = document.visibilityState === 'hidden';

  const unlockEvents: Array<keyof WindowEventMap> = [
    'pointerdown',
    'keydown',
    'touchstart',
  ];

  const handleFirstInteraction = () => {
    if (unlocked) return;
    unlocked = true;
    for (const evt of unlockEvents) {
      window.removeEventListener(evt, handleFirstInteraction);
    }
    applyPlaybackState();
  };

  const handleVisibilityChange = () => {
    const nextHidden = document.visibilityState === 'hidden';
    if (nextHidden === isTabHidden) return;
    isTabHidden = nextHidden;

    if (!unlocked) return;
    if (isTabHidden) {
      fadeOutAndStop(TAB_HIDE_FADE_SEC);
    } else if (musicEnabled && desiredTheme) {
      transitionToken++;
      clearFadeTimeout();
      startSchedulerAndFadeIn(desiredTheme, TAB_SHOW_FADE_SEC);
    }
  };

  for (const evt of unlockEvents) {
    window.addEventListener(evt, handleFirstInteraction, { passive: true });
  }
  document.addEventListener('visibilitychange', handleVisibilityChange);

  return () => {
    for (const evt of unlockEvents) {
      window.removeEventListener(evt, handleFirstInteraction);
    }
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    stopMusic();
    initialized = false;
  };
}

/**
 * Cambia con fundido la melodía generativa activa según la pantalla o rival.
 */
export function setMusicTheme(theme: MusicThemeParams | null): void {
  if (theme?.id === desiredTheme?.id) return;
  desiredTheme = theme;
  applyPlaybackState();
}

/**
 * Activa o desactiva la música de fondo generativa.
 */
export function setMusicEnabled(enabled: boolean): void {
  if (musicEnabled === enabled) return;
  musicEnabled = enabled;
  if (unlocked && boundCtx && musicMasterGain) {
    musicMasterGain.gain.setTargetAtTime(getTargetMasterGain(), boundCtx.currentTime, 0.03);
  }
  applyPlaybackState();
}

/**
 * Ajusta el volumen relativo de la música (0..1).
 */
export function setMusicVolume(volume: number): void {
  const clamped = clampVolume(volume);
  musicVolume = clamped;
  if (unlocked && boundCtx && musicMasterGain) {
    musicMasterGain.gain.setTargetAtTime(getTargetMasterGain(), boundCtx.currentTime, 0.03);
  }
}

/**
 * Atenúa suavemente la música y cierra el filtro paso bajo durante animaciones
 * de combinación/disparo para dar protagonismo a los efectos de sonido.
 */
export function setMusicDucking(active: boolean): void {
  if (isDucked === active) return;
  isDucked = active;

  if (!boundCtx || !duckGain || !themeFilter) return;

  const now = boundCtx.currentTime;
  const targetGain = active ? DUCK_GAIN_LEVEL : 1;
  const targetFreq = active
    ? DUCK_FILTER_HZ
    : getTargetFilterHz(activeTheme ?? desiredTheme, barIndex);

  duckGain.gain.cancelScheduledValues(now);
  duckGain.gain.setValueAtTime(duckGain.gain.value, now);
  duckGain.gain.linearRampToValueAtTime(targetGain, now + DUCK_RAMP_SEC);

  themeFilter.frequency.cancelScheduledValues(now);
  themeFilter.frequency.setValueAtTime(themeFilter.frequency.value, now);
  themeFilter.frequency.linearRampToValueAtTime(targetFreq, now + DUCK_RAMP_SEC);
}

/**
 * Detiene inmediatamente el scheduler de música y silencia el canal maestro.
 */
export function stopMusic(): void {
  transitionToken++;
  clearFadeTimeout();
  stopScheduler();
  activeTheme = null;
  if (boundCtx && themeFadeGain) {
    themeFadeGain.gain.cancelScheduledValues(boundCtx.currentTime);
    themeFadeGain.gain.setValueAtTime(0, boundCtx.currentTime);
  }
}
