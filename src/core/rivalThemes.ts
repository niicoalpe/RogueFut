import { MatchOpponentMeta } from './types';

export type RivalElementalArchetype =
  | 'LIGHTNING'
  | 'FIRE'
  | 'MUD'
  | 'GOLD'
  | 'OCEAN'
  | 'WALL';

export type JerseyPattern = 'stripes' | 'sash' | 'halves' | 'hoops' | 'armored';

export type MusicWaveform = 'sine' | 'triangle' | 'sawtooth' | 'square';

export interface MusicThemeParams {
  id: string;
  rootMidi: number;
  scaleIntervals: readonly number[];
  tempoBpm: number;
  bassWave: MusicWaveform;
  arpWave: MusicWaveform;
  leadWave?: MusicWaveform;
  filterCutoffHz: number;
  chordProgression: readonly [number, number, number, number]; // 4 acordes por ciclo
  bassPattern: readonly number[]; // 16 pasos (desplazamiento diatónico desde acorde o -1)
  arpPattern: readonly number[];  // 16 pasos sección A (desplazamiento diatónico o -1)
  arpPatternB: readonly number[]; // 16 pasos sección B (desplazamiento diatónico o -1)
  leadPatternB: readonly number[]; // Frase melódica espaciada en sección B (-1 silencio)
  percPattern: readonly number[]; // 16 pasos: 0=silencio, 1=kick, 2=shaker, 3=kick+shaker, 4=rim
  percGain: number;               // 0..1
  swing?: number;                 // 0..0.12
}

export const MAIN_MENU_MUSIC_THEME: MusicThemeParams = {
  id: 'menu',
  rootMidi: 48, // C3
  scaleIntervals: [0, 2, 4, 7, 9, 11],
  tempoBpm: 78,
  bassWave: 'sine',
  arpWave: 'triangle',
  leadWave: 'sine',
  filterCutoffHz: 950,
  chordProgression: [0, 4, 2, 3],
  bassPattern: [0, -1, -1, -1, -1, -1, 2, -1, 0, -1, -1, -1, -1, -1, -1, -1],
  arpPattern: [0, -1, 2, -1, -1, 4, -1, -1, 2, -1, -1, 3, -1, 4, -1, -1],
  arpPatternB: [0, -1, -1, 4, -1, 2, -1, 5, -1, -1, 4, -1, 2, -1, -1, -1],
  leadPatternB: [4, -1, -1, -1, -1, 5, -1, 4, -1, -1, 2, -1, -1, -1, -1, -1],
  percPattern: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
  percGain: 0.08,
  swing: 0.08,
};

export interface RivalTheme {
  archetype: RivalElementalArchetype;
  elementLabel: string;
  initials: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  glowColor: string;
  netColor: string;
  netSecondaryColor: string;
  postStopTop: string;
  postStopMid: string;
  postStopBottom: string;
  postStroke: string;
  gaugeTrackGradient: string;
  arenaBgGradient: string;
  spotlightColor: string;
  jerseyPattern: JerseyPattern;
  shortsColor: string;
  socksPrimary: string;
  socksStripe: string;
  musicTheme: MusicThemeParams;
}

const THEMES_BY_ARCHETYPE: Record<
  RivalElementalArchetype,
  Omit<RivalTheme, 'initials'>
> = {
  FIRE: {
    archetype: 'FIRE',
    elementLabel: 'Fuego Volcánico',
    primaryColor: '#ef4444',
    secondaryColor: '#f97316',
    accentColor: '#fde047',
    glowColor: 'rgba(239, 68, 68, 0.55)',
    netColor: '#ef4444',
    netSecondaryColor: '#fb923c',
    postStopTop: '#fecaca',
    postStopMid: '#ef4444',
    postStopBottom: '#7f1d1d',
    postStroke: '#fb923c',
    gaugeTrackGradient: 'linear-gradient(90deg, #991b1b 0%, #ef4444 55%, #f97316 100%)',
    arenaBgGradient: 'linear-gradient(180deg, #240909 0%, #1b1712 52%, #072916 100%)',
    spotlightColor: 'rgba(239, 68, 68, 0.22)',
    jerseyPattern: 'stripes',
    shortsColor: '#450a0a',
    socksPrimary: '#dc2626',
    socksStripe: '#fb923c',
    musicTheme: {
      id: 'archetype:FIRE',
      rootMidi: 40, // E2
      scaleIntervals: [0, 1, 4, 5, 7, 8, 10], // Frigia dominante
      tempoBpm: 104,
      bassWave: 'triangle',
      arpWave: 'triangle',
      leadWave: 'sine',
      filterCutoffHz: 1350,
      chordProgression: [0, 1, 0, 4],
      bassPattern: [0, -1, -1, -1, 0, -1, 4, -1, 0, -1, -1, -1, 3, -1, -1, -1],
      arpPattern: [0, -1, 2, -1, 4, -1, -1, 2, 0, -1, 4, -1, -1, 5, 4, -1],
      arpPatternB: [2, -1, 4, -1, -1, 5, 4, -1, 2, -1, 1, -1, 4, -1, -1, -1],
      leadPatternB: [4, -1, -1, -1, 5, -1, 4, -1, -1, -1, 2, -1, 1, -1, -1, -1],
      percPattern: [1, 0, 2, 0, 4, 0, 0, 2, 1, 0, 2, 0, 4, 0, 2, 0],
      percGain: 0.42,
      swing: 0.06,
    },
  },
  LIGHTNING: {
    archetype: 'LIGHTNING',
    elementLabel: 'Rayo Eléctrico',
    primaryColor: '#facc15',
    secondaryColor: '#00f0ff',
    accentColor: '#fef9c3',
    glowColor: 'rgba(250, 204, 21, 0.55)',
    netColor: '#facc15',
    netSecondaryColor: '#00f0ff',
    postStopTop: '#fef9c3',
    postStopMid: '#facc15',
    postStopBottom: '#0369a1',
    postStroke: '#00f0ff',
    gaugeTrackGradient: 'linear-gradient(90deg, #ca8a04 0%, #facc15 55%, #00f0ff 100%)',
    arenaBgGradient: 'linear-gradient(180deg, #071929 0%, #122126 52%, #062616 100%)',
    spotlightColor: 'rgba(250, 204, 21, 0.2)',
    jerseyPattern: 'sash',
    shortsColor: '#0c4a6e',
    socksPrimary: '#eab308',
    socksStripe: '#00f0ff',
    musicTheme: {
      id: 'archetype:LIGHTNING',
      rootMidi: 45, // A2
      scaleIntervals: [0, 2, 3, 5, 7, 9, 10], // Dórica
      tempoBpm: 108,
      bassWave: 'triangle',
      arpWave: 'sine',
      leadWave: 'triangle',
      filterCutoffHz: 1600,
      chordProgression: [0, 3, 5, 4],
      bassPattern: [0, -1, -1, 0, -1, -1, 4, -1, 0, -1, -1, -1, 2, -1, -1, -1],
      arpPattern: [0, -1, 2, 4, -1, 6, -1, 4, 2, -1, 4, -1, 5, -1, -1, -1],
      arpPatternB: [4, -1, 2, -1, 6, -1, 4, 5, -1, 2, -1, 4, 3, -1, -1, -1],
      leadPatternB: [6, -1, -1, -1, 4, -1, -1, 5, -1, -1, 4, -1, 2, -1, -1, -1],
      percPattern: [1, 0, 2, 0, 4, 0, 2, 0, 1, 0, 2, 0, 4, 0, 2, 0],
      percGain: 0.4,
      swing: 0.09,
    },
  },
  MUD: {
    archetype: 'MUD',
    elementLabel: 'Barrizal Extremo',
    primaryColor: '#d97706',
    secondaryColor: '#78350f',
    accentColor: '#a3e635',
    glowColor: 'rgba(217, 119, 6, 0.5)',
    netColor: '#d97706',
    netSecondaryColor: '#84cc16',
    postStopTop: '#a16207',
    postStopMid: '#78350f',
    postStopBottom: '#451a03',
    postStroke: '#d97706',
    gaugeTrackGradient: 'linear-gradient(90deg, #451a03 0%, #b45309 55%, #84cc16 100%)',
    arenaBgGradient: 'linear-gradient(180deg, #1d1208 0%, #1e1911 55%, #082414 100%)',
    spotlightColor: 'rgba(217, 119, 6, 0.2)',
    jerseyPattern: 'hoops',
    shortsColor: '#292524',
    socksPrimary: '#78350f',
    socksStripe: '#a3e635',
    musicTheme: {
      id: 'archetype:MUD',
      rootMidi: 38, // D2
      scaleIntervals: [0, 2, 3, 5, 7, 8, 10], // Menor oscura
      tempoBpm: 92,
      bassWave: 'sine',
      arpWave: 'triangle',
      leadWave: 'sine',
      filterCutoffHz: 850,
      chordProgression: [0, 5, 3, 2],
      bassPattern: [0, -1, -1, -1, -1, -1, 4, -1, 0, -1, -1, -1, 2, -1, -1, -1],
      arpPattern: [0, -1, -1, 2, 4, -1, -1, -1, 2, -1, 4, -1, -1, 3, -1, -1],
      arpPatternB: [0, -1, 4, -1, -1, 2, -1, 5, -1, -1, 4, -1, 2, -1, -1, -1],
      leadPatternB: [4, -1, -1, -1, -1, 3, -1, -1, 2, -1, -1, -1, 0, -1, -1, -1],
      percPattern: [1, 0, 0, 2, 4, 0, 0, 0, 1, 0, 2, 0, 4, 0, 0, 0],
      percGain: 0.38,
      swing: 0.11,
    },
  },
  GOLD: {
    archetype: 'GOLD',
    elementLabel: 'Oro Imperial',
    primaryColor: '#fde047',
    secondaryColor: '#7e22ce',
    accentColor: '#ffffff',
    glowColor: 'rgba(253, 224, 71, 0.6)',
    netColor: '#fde047',
    netSecondaryColor: '#c084fc',
    postStopTop: '#ffffff',
    postStopMid: '#facc15',
    postStopBottom: '#854d0e',
    postStroke: '#fef08a',
    gaugeTrackGradient: 'linear-gradient(90deg, #7e22ce 0%, #eab308 55%, #fef08a 100%)',
    arenaBgGradient: 'linear-gradient(180deg, #1e0b2e 0%, #1f190b 52%, #072616 100%)',
    spotlightColor: 'rgba(253, 224, 71, 0.22)',
    jerseyPattern: 'sash',
    shortsColor: '#3b0764',
    socksPrimary: '#eab308',
    socksStripe: '#a855f7',
    musicTheme: {
      id: 'archetype:GOLD',
      rootMidi: 43, // G2
      scaleIntervals: [0, 2, 3, 5, 7, 8, 11], // Menor armónica
      tempoBpm: 98,
      bassWave: 'triangle',
      arpWave: 'triangle',
      leadWave: 'sine',
      filterCutoffHz: 1450,
      chordProgression: [0, 5, 3, 4],
      bassPattern: [0, -1, -1, -1, 4, -1, -1, -1, 0, -1, -1, 2, -1, -1, -1, -1],
      arpPattern: [0, -1, 2, -1, 4, -1, 6, -1, -1, 4, 2, -1, 5, -1, -1, -1],
      arpPatternB: [2, -1, 4, -1, 6, -1, -1, 4, 5, -1, 4, -1, 2, -1, -1, -1],
      leadPatternB: [6, -1, -1, -1, -1, 4, -1, 5, -1, -1, -1, 4, 2, -1, -1, -1],
      percPattern: [1, 0, 2, 0, 4, 0, 0, 2, 1, 0, 2, 0, 4, 0, 2, 0],
      percGain: 0.36,
      swing: 0.1,
    },
  },
  OCEAN: {
    archetype: 'OCEAN',
    elementLabel: 'Marea Azul',
    primaryColor: '#0ea5e9',
    secondaryColor: '#00f0ff',
    accentColor: '#e0f2fe',
    glowColor: 'rgba(14, 165, 233, 0.55)',
    netColor: '#00f0ff',
    netSecondaryColor: '#3b82f6',
    postStopTop: '#e0f2fe',
    postStopMid: '#0ea5e9',
    postStopBottom: '#1e3a8a',
    postStroke: '#00f0ff',
    gaugeTrackGradient: 'linear-gradient(90deg, #1d4ed8 0%, #0ea5e9 55%, #00f0ff 100%)',
    arenaBgGradient: 'linear-gradient(180deg, #071936 0%, #072433 52%, #062819 100%)',
    spotlightColor: 'rgba(0, 240, 255, 0.2)',
    jerseyPattern: 'halves',
    shortsColor: '#172554',
    socksPrimary: '#0284c7',
    socksStripe: '#00f0ff',
    musicTheme: {
      id: 'archetype:OCEAN',
      rootMidi: 41, // F2
      scaleIntervals: [0, 2, 3, 5, 7, 8, 10], // Menor natural
      tempoBpm: 96,
      bassWave: 'sine',
      arpWave: 'sine',
      leadWave: 'triangle',
      filterCutoffHz: 1100,
      chordProgression: [0, 2, 5, 4],
      bassPattern: [0, -1, -1, -1, -1, -1, 4, -1, 0, -1, -1, -1, -1, -1, 2, -1],
      arpPattern: [0, -1, 2, -1, 4, -1, -1, 5, -1, 4, -1, 2, -1, 4, -1, -1],
      arpPatternB: [2, -1, 4, -1, 5, -1, -1, 4, 2, -1, -1, 4, 5, -1, -1, -1],
      leadPatternB: [4, -1, -1, 5, -1, -1, 4, -1, -1, -1, 2, -1, 4, -1, -1, -1],
      percPattern: [1, 0, 0, 2, 0, 0, 2, 0, 1, 0, 0, 2, 4, 0, 0, 0],
      percGain: 0.3,
      swing: 0.08,
    },
  },
  WALL: {
    archetype: 'WALL',
    elementLabel: 'Muralla de Acero',
    primaryColor: '#94a3b8',
    secondaryColor: '#34d399',
    accentColor: '#f8fafc',
    glowColor: 'rgba(52, 211, 153, 0.45)',
    netColor: '#94a3b8',
    netSecondaryColor: '#34d399',
    postStopTop: '#f1f5f9',
    postStopMid: '#64748b',
    postStopBottom: '#1e293b',
    postStroke: '#34d399',
    gaugeTrackGradient: 'linear-gradient(90deg, #334155 0%, #64748b 45%, #34d399 100%)',
    arenaBgGradient: 'linear-gradient(180deg, #0f172a 0%, #172326 52%, #062616 100%)',
    spotlightColor: 'rgba(148, 163, 184, 0.2)',
    jerseyPattern: 'armored',
    shortsColor: '#0f172a',
    socksPrimary: '#475569',
    socksStripe: '#34d399',
    musicTheme: {
      id: 'archetype:WALL',
      rootMidi: 36, // C2
      scaleIntervals: [0, 1, 3, 5, 7, 8, 10], // Frigia
      tempoBpm: 94,
      bassWave: 'triangle',
      arpWave: 'sawtooth',
      leadWave: 'triangle',
      filterCutoffHz: 920,
      chordProgression: [0, 0, 5, 1],
      bassPattern: [0, -1, -1, -1, 0, -1, -1, -1, 4, -1, -1, -1, 1, -1, -1, -1],
      arpPattern: [0, -1, -1, 4, -1, 1, -1, -1, 4, -1, -1, 3, -1, 1, -1, -1],
      arpPatternB: [0, -1, 4, -1, -1, 5, -1, 4, -1, 1, -1, -1, 4, -1, -1, -1],
      leadPatternB: [4, -1, -1, -1, 5, -1, -1, -1, 4, -1, -1, 1, -1, -1, -1, -1],
      percPattern: [1, 0, 2, 0, 4, 0, 2, 0, 1, 0, 2, 0, 4, 0, 0, 2],
      percGain: 0.42,
      swing: 0.05,
    },
  },
};

function hashRivalName(name: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) {
    hash ^= name.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function rotatePattern(pattern: readonly number[], shift: number): number[] {
  const len = pattern.length;
  if (len === 0) return [];
  const offset = ((shift % len) + len) % len;
  return pattern.map((_, idx) => pattern[(idx + offset) % len]);
}

function computeInitials(name: string): string {
  const words = name
    .replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'RF';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function resolveRivalTheme(
  opponent: Pick<
    MatchOpponentMeta,
    | 'rivalName'
    | 'division'
    | 'matchNumber'
    | 'bossModifier'
    | 'archetypeHint'
    | 'kitPrimary'
    | 'kitSecondary'
    | 'kitAccent'
    | 'jerseyPattern'
  > & { matchType?: MatchOpponentMeta['matchType'] }
): RivalTheme {
  const lower = opponent.rivalName.toLowerCase();
  let archetype: RivalElementalArchetype | null = opponent.archetypeHint ?? null;

  if (!archetype) {
    if (
      lower.includes('barro') ||
      (opponent.bossModifier === 'BARRO_FISICO_60' && opponent.division === 1)
    ) {
      archetype = 'MUD';
    } else if (
      lower.includes('rayo') ||
      lower.includes('centella') ||
      lower.includes('trueno') ||
      lower.includes('estelar')
    ) {
      archetype = 'LIGHTNING';
    } else if (
      lower.includes('petrod') ||
      lower.includes('galáct') ||
      lower.includes('galact') ||
      lower.includes('real') ||
      lower.includes('dorado') ||
      lower.includes('imperio') ||
      lower.includes('oro')
    ) {
      archetype = 'GOLD';
    } else if (
      lower.includes('puerto') ||
      lower.includes('mar') ||
      lower.includes('comarcal') ||
      lower.includes('azul') ||
      lower.includes('atlántico') ||
      lower.includes('cósmica') ||
      lower.includes('cosmica')
    ) {
      archetype = 'OCEAN';
    } else if (
      lower.includes('sierra') ||
      lower.includes('muralla') ||
      lower.includes('acero') ||
      lower.includes('hierro') ||
      lower.includes('titán')
    ) {
      archetype = 'WALL';
    } else if (
      lower.includes('chabisque') ||
      lower.includes('régimen') ||
      lower.includes('regimen') ||
      lower.includes('furia') ||
      lower.includes('roja') ||
      lower.includes('fuego') ||
      lower.includes('diablo')
    ) {
      archetype = 'FIRE';
    }
  }

  if (!archetype) {
    const cycle: RivalElementalArchetype[] = [
      'FIRE',
      'LIGHTNING',
      'MUD',
      'OCEAN',
      'WALL',
      'GOLD',
    ];
    const idx = (opponent.division * 3 + opponent.matchNumber) % cycle.length;
    archetype = cycle[idx];
  }

  const base = THEMES_BY_ARCHETYPE[archetype];
  const primaryColor = opponent.kitPrimary ?? base.primaryColor;
  const secondaryColor = opponent.kitSecondary ?? base.secondaryColor;
  const accentColor = opponent.kitAccent ?? base.accentColor;

  const normalizedName = opponent.rivalName.trim().toLowerCase();
  const hash = hashRivalName(normalizedName);
  const rootShift = ((hash % 3) - 1) * 2;
  const tempoShift = (((hash >>> 3) % 3) - 1) * 2;
  const arpShift = ((hash >>> 5) % 4) * 4;
  const isBoss = opponent.matchType === 'jefe' || opponent.bossModifier !== 'NONE';
  const baseMusic = base.musicTheme;
  const resolvedTempo = Math.min(
    116,
    baseMusic.tempoBpm + tempoShift + (isBoss ? 5 : 0)
  );
  const resolvedCutoff = Math.min(
    1750,
    baseMusic.filterCutoffHz + (isBoss ? 100 : 0)
  );

  return {
    ...base,
    primaryColor,
    secondaryColor,
    accentColor,
    netColor: primaryColor,
    netSecondaryColor: secondaryColor,
    postStopMid: primaryColor,
    postStopBottom: secondaryColor,
    postStroke: accentColor,
    jerseyPattern: opponent.jerseyPattern ?? base.jerseyPattern,
    socksPrimary: primaryColor,
    socksStripe: accentColor,
    initials: computeInitials(opponent.rivalName),
    musicTheme: {
      ...baseMusic,
      id: `rival:${archetype}:${normalizedName}:${isBoss ? 'boss' : 'std'}`,
      rootMidi: baseMusic.rootMidi + rootShift,
      tempoBpm: resolvedTempo,
      filterCutoffHz: resolvedCutoff,
      arpPattern: rotatePattern(baseMusic.arpPattern, arpShift),
      arpPatternB: rotatePattern(baseMusic.arpPatternB, arpShift),
    },
  };
}
