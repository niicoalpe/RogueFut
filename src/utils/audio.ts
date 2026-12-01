import { DuelOutcome } from '../core/types';

let audioCtx: AudioContext | null = null;
let sfxVolume = 0.8;
let sfxMasterGain: GainNode | null = null;
let sfxMasterCtx: AudioContext | null = null;

export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
    sfxMasterGain = null;
    sfxMasterCtx = null;
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function getContext(): AudioContext | null {
  return getSharedAudioContext();
}

function getSfxOutput(ctx: AudioContext): GainNode {
  if (!sfxMasterGain || sfxMasterCtx !== ctx) {
    sfxMasterGain = ctx.createGain();
    sfxMasterGain.gain.setValueAtTime(sfxVolume, ctx.currentTime);
    sfxMasterGain.connect(ctx.destination);
    sfxMasterCtx = ctx;
  }
  return sfxMasterGain;
}

export function setSfxVolume(volume: number): void {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.8));
  sfxVolume = clamped;
  if (sfxMasterGain && audioCtx && sfxMasterCtx === audioCtx) {
    sfxMasterGain.gain.setTargetAtTime(sfxVolume, audioCtx.currentTime, 0.02);
  }
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'triangle',
  gainPeak = 0.06,
  delaySec = 0,
  endFreq?: number
): void {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFreq),
      now + durationSec
    );
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(getSfxOutput(ctx));

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

function playCrowdRoar(durationSec = 1.15, delaySec = 0.05): void {
  const ctx = getContext();
  if (!ctx) return;

  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  // Deterministic LCG noise for pure crowd texture without Math.random
  let seed = 0x9e3779b9;
  let lastOut = 0;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    lastOut = (lastOut + 0.04 * white) / 1.04;
    data[i] = lastOut * 2.5;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  const start = ctx.currentTime + delaySec;
  filter.frequency.setValueAtTime(420, start);
  filter.frequency.exponentialRampToValueAtTime(980, start + 0.35);
  filter.frequency.exponentialRampToValueAtTime(520, start + durationSec);
  filter.Q.setValueAtTime(1.1, start);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.11, start + 0.14);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(getSfxOutput(ctx));

  noise.start(start);
  noise.stop(start + durationSec + 0.02);
}

export function playCardTapFx(selecting: boolean, enabled: boolean): void {
  if (!enabled) return;
  if (selecting) {
    playTone(523.25, 0.08, 'triangle', 0.05, 0, 659.25);
  } else {
    playTone(392.0, 0.07, 'triangle', 0.04, 0, 311.13);
  }
}

export function playComboFlashFx(enabled: boolean): void {
  if (!enabled) return;
  playTone(659.25, 0.1, 'triangle', 0.06, 0);
  playTone(880.0, 0.16, 'triangle', 0.065, 0.07);
}

export function playPerkShiftFx(enabled: boolean): void {
  if (!enabled) return;
  playTone(493.88, 0.07, 'sine', 0.045, 0, 587.33);
}

export function playChanceDrawFx(enabled: boolean): void {
  if (!enabled) return;
  playTone(330, 0.09, 'triangle', 0.045, 0);
  playTone(440, 0.11, 'triangle', 0.045, 0.06);
}

const CARD_STEP_SCALE = [440, 523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51];

export function playCardStepFx(stepIndex: number, enabled: boolean): void {
  if (!enabled) return;
  const freq = CARD_STEP_SCALE[Math.min(stepIndex, CARD_STEP_SCALE.length - 1)];
  playTone(freq, 0.13, 'triangle', 0.065, 0, freq * 1.12);
}

export function playShotKickFx(enabled: boolean): void {
  if (!enabled) return;
  playTone(165, 0.14, 'sine', 0.09, 0, 52);
  playTone(260, 0.08, 'triangle', 0.045, 0.01, 110);
}

export function playRevulsivoFx(enabled: boolean): void {
  if (!enabled) return;
  playTone(392, 0.1, 'triangle', 0.055, 0, 587.33);
  playTone(587.33, 0.16, 'triangle', 0.065, 0.07, 783.99);
}

export function playShopCoinFx(enabled: boolean): void {
  if (!enabled) return;
  playTone(987.77, 0.08, 'sine', 0.055, 0);
  playTone(1318.51, 0.16, 'sine', 0.06, 0.06);
}

function playGlassShatterNoise(durationSec = 0.24, delaySec = 0.015): void {
  const ctx = getContext();
  if (!ctx) return;

  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  // Deterministic LCG white noise for crisp crystal/glass crack
  let seed = 0x517cc1b7;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    const env = Math.pow(1 - i / length, 2.4);
    data[i] = white * env;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  const start = ctx.currentTime + delaySec;
  filter.frequency.setValueAtTime(2200, start);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.085, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(getSfxOutput(ctx));

  src.start(start);
  src.stop(start + durationSec + 0.02);
}

export function playHeartCrackFx(enabled: boolean): void {
  if (!enabled) return;
  // Sub-bass heartbeat thud + glass crack burst + crystal shards + descending heartbreak tone
  playTone(92, 0.24, 'sine', 0.12, 0, 40);
  playGlassShatterNoise(0.24, 0.015);
  playTone(2340, 0.07, 'triangle', 0.045, 0.015, 1120);
  playTone(1760, 0.09, 'sine', 0.04, 0.045, 860);
  playTone(1320, 0.1, 'sine', 0.035, 0.08, 620);
  playTone(293.66, 0.18, 'sawtooth', 0.045, 0.09, 196);
  playTone(196.0, 0.36, 'sawtooth', 0.055, 0.2, 105);
}

export function playDuelOutcomeFx(outcome: DuelOutcome, enabled: boolean): void {
  if (!enabled) return;
  if (outcome === 'GOL') {
    playCrowdRoar(1.35, 0.03);
    playTone(110, 0.2, 'sine', 0.1, 0, 55);
    playTone(523.25, 0.14, 'triangle', 0.08, 0);
    playTone(659.25, 0.14, 'triangle', 0.08, 0.08);
    playTone(783.99, 0.16, 'triangle', 0.085, 0.16);
    playTone(1046.5, 0.45, 'triangle', 0.095, 0.25);
    // Cascada de monedas del jackpot
    playTone(1318.51, 0.14, 'sine', 0.05, 0.36);
    playTone(1567.98, 0.16, 'sine', 0.055, 0.44);
    playTone(1975.53, 0.22, 'sine', 0.05, 0.52);
  } else if (outcome === 'PALO') {
    // Impacto seco + resonancia metálica del larguero (tras pausa de impacto)
    playTone(640, 0.36, 'triangle', 0.075, 0.02, 605);
    playTone(985, 0.32, 'sine', 0.055, 0.02, 930);
    playTone(1540, 0.22, 'sine', 0.04, 0.03);
    playTone(240, 0.26, 'sawtooth', 0.03, 0.16, 155);
  } else {
    // ¡PARADÓN! Impacto blindado + pulso deflector de energía
    playTone(145, 0.16, 'sine', 0.095, 0, 62);
    playTone(420, 0.14, 'sawtooth', 0.04, 0.01, 180);
    playTone(280, 0.16, 'triangle', 0.05, 0.06, 150);
    playTone(164.81, 0.24, 'sine', 0.055, 0.14, 98);
  }
}

export function playVictoryCelebrationFx(enabled: boolean): void {
  if (!enabled) return;
  playCrowdRoar(1.4, 0.02);
  playTone(523.25, 0.15, 'triangle', 0.075, 0.02);
  playTone(659.25, 0.15, 'triangle', 0.075, 0.12);
  playTone(783.99, 0.16, 'triangle', 0.08, 0.22);
  playTone(1046.5, 0.42, 'triangle', 0.09, 0.34);
  playTone(1318.51, 0.28, 'sine', 0.05, 0.44);
}

export function playSlotTickFx(stepIndex: number, enabled: boolean): void {
  if (!enabled) return;
  const freq = 720 + (stepIndex % 4) * 65;
  playTone(freq, 0.032, 'square', 0.024, 0, freq * 0.85);
}

export function playSlotLockFx(reelIndex: number, enabled: boolean): void {
  if (!enabled) return;
  const lockNotes = [587.33, 783.99, 1046.5];
  const base = lockNotes[Math.min(reelIndex, lockNotes.length - 1)];
  playTone(base, 0.12, 'triangle', 0.07, 0, base * 1.06);
  playTone(base * 1.5, 0.16, 'sine', 0.05, 0.04);
}

export function playGoldenGoalIntroFx(enabled: boolean): void {
  if (!enabled) return;
  // Golpe grave inicial + latido corto de tensión
  playTone(110, 0.34, 'sine', 0.14, 0, 42);
  playTone(165, 0.22, 'triangle', 0.075, 0, 68);
  playTone(76, 0.12, 'sine', 0.11, 0.38, 48);
  playTone(64, 0.16, 'sine', 0.085, 0.52, 40);
}

export function playGameOverSummaryFx(enabled: boolean, isNewRecord = false): void {
  if (!enabled) return;
  if (isNewRecord) {
    // Breve acorde ascendente dorado al superar récord
    playTone(523.25, 0.11, 'triangle', 0.06, 0);
    playTone(659.25, 0.12, 'triangle', 0.065, 0.08);
    playTone(783.99, 0.14, 'triangle', 0.07, 0.16);
    playTone(1046.5, 0.28, 'sine', 0.075, 0.24);
  } else {
    // Motivo corto y sobrio de resumen final (~320 ms)
    playTone(392.0, 0.1, 'triangle', 0.05, 0);
    playTone(493.88, 0.11, 'triangle', 0.05, 0.08);
    playTone(587.33, 0.22, 'sine', 0.055, 0.16);
  }
}
