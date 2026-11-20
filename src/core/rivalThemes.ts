import { MatchOpponentMeta } from './types';

export type RivalElementalArchetype =
  | 'LIGHTNING'
  | 'FIRE'
  | 'MUD'
  | 'GOLD'
  | 'OCEAN'
  | 'WALL';

export type JerseyPattern = 'stripes' | 'sash' | 'halves' | 'hoops' | 'armored';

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
  },
};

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
  >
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
  };
}
