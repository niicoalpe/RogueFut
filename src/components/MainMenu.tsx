import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Coins,
  Play,
  RotateCcw,
  Settings,
  Skull,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  getDivisionInfo,
  getMatchesInDivision,
  getPerkDiscoveryStats,
  inspectSavedRunPayload,
  loadDiscoveredPerkIds,
  OBSOLETE_SAVED_RUN_MESSAGES,
  resolveRivalTheme,
  SAVED_RUN_KEY,
} from '../core';
import {
  DailyAttemptRecord,
  DailyChallengeMeta,
  DailyModifierId,
  RunState,
} from '../core/types';
import { backend, LeaderboardEntry } from '../services/backend';
import { PerkIllustration } from './PerkIllustration';
import { RivalCrest } from './RivalCrest';

type MenuLang = 'es' | 'en';

const DAILY_MENU_CARD_TEXTS: Record<
  MenuLang,
  {
    title: string;
    attemptBadge: string;
    playCta: string;
    doneCta: string;
    modifierAriaPrefix: string;
  }
> = {
  es: {
    title: 'RETO DIARIO',
    attemptBadge: '1 intento/día',
    playCta: 'JUGAR',
    doneCta: 'LISTO',
    modifierAriaPrefix: 'Modificador del día',
  },
  en: {
    title: 'DAILY CHALLENGE',
    attemptBadge: '1 attempt/day',
    playCta: 'PLAY',
    doneCta: 'DONE',
    modifierAriaPrefix: 'Daily modifier',
  },
};

const DAILY_MODIFIER_EN_TEXTS: Record<
  DailyModifierId,
  { title: string; description: string }
> = {
  DIA_DEL_BARRO: {
    title: 'Muddy Pitch',
    description: 'All cards gain +15 Physical but lose -10 Quality.',
  },
  FIEBRE_DE_GOLES: {
    title: 'Goal Fever',
    description: 'Rival Goals +1 every match, but all plays get x1.3 Mult.',
  },
  BOLSILLOS_LLENOS: {
    title: 'Deep Pockets',
    description: 'Start with 10 COINS (+4 COINS), but Rival Bar increases +15%.',
  },
  CESPED_RAPIDO: {
    title: 'Fast Turf',
    description: 'All plays gain +25 base PEGADA, but Rival Bar rises +15%.',
  },
  ESTADIO_CALDERA: {
    title: 'Cauldron Stadium',
    description: 'All plays add +0.35 Mult & +10 Mentality, but cards lose -10 Physical.',
  },
};

interface MainMenuProps {
  hasSavedRun: boolean;
  hasObsoleteSavedRun?: boolean;
  savedRunSummary?: { division: number; matchNumber: number } | null;
  dailyMeta: DailyChallengeMeta;
  dailyLockoutRecord: DailyAttemptRecord | null;
  dailyStreakSlot?: React.ReactNode;
  lang?: MenuLang;
  soundEnabled: boolean;
  onNewRun: () => void;
  onContinueRun: () => void;
  onDismissObsoleteSavedRun?: () => void;
  onDailyChallenge: () => void;
  onOpenAlbum: () => void;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onOpenRankings: () => void;
}

function readSavedRunState(): RunState | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SAVED_RUN_KEY);
    const inspected = inspectSavedRunPayload(raw);
    return inspected.status === 'active' ? inspected.data.runState : null;
  } catch {
    return null;
  }
}

function formatDailyRankBadge(rank: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return `#${rank}`;
}

interface AtmosphereParticle {
  id: string;
  top: string;
  left: string;
  sizeClass: string;
  toneClass: string;
  animClass: string;
  duration: string;
  delay: string;
}

// 26 partículas deterministas (polvo de estadio + chispas doradas/cian, <= 30) solo visibles en PC >= 1024px
const PC_ATMOSPHERE_PARTICLES: readonly AtmosphereParticle[] = [
  { id: 'd1', top: '12%', left: '8%', sizeClass: 'w-1 h-1', toneClass: 'bg-amber-100/60', animClass: 'animate-dust-drift-a', duration: '7.4s', delay: '0s' },
  { id: 'd2', top: '24%', left: '14%', sizeClass: 'w-1.5 h-1.5', toneClass: 'bg-emerald-200/45', animClass: 'animate-dust-drift-b', duration: '8.6s', delay: '0.8s' },
  { id: 'd3', top: '38%', left: '6%', sizeClass: 'w-1 h-1', toneClass: 'bg-white/45', animClass: 'animate-dust-drift-a', duration: '9.2s', delay: '1.5s' },
  { id: 'd4', top: '54%', left: '11%', sizeClass: 'w-1.5 h-1.5', toneClass: 'bg-amber-100/50', animClass: 'animate-dust-drift-b', duration: '7.8s', delay: '2.1s' },
  { id: 'd5', top: '69%', left: '18%', sizeClass: 'w-1 h-1', toneClass: 'bg-emerald-100/40', animClass: 'animate-dust-drift-a', duration: '8.4s', delay: '0.4s' },
  { id: 'd6', top: '82%', left: '9%', sizeClass: 'w-1.5 h-1.5', toneClass: 'bg-white/40', animClass: 'animate-dust-drift-b', duration: '9.6s', delay: '1.9s' },
  { id: 'd7', top: '18%', left: '28%', sizeClass: 'w-1 h-1', toneClass: 'bg-amber-50/55', animClass: 'animate-dust-drift-b', duration: '7.1s', delay: '1.1s' },
  { id: 'd8', top: '74%', left: '27%', sizeClass: 'w-1 h-1', toneClass: 'bg-emerald-200/45', animClass: 'animate-dust-drift-a', duration: '8.1s', delay: '2.7s' },
  { id: 'd9', top: '14%', left: '72%', sizeClass: 'w-1.5 h-1.5', toneClass: 'bg-amber-100/50', animClass: 'animate-dust-drift-a', duration: '7.9s', delay: '0.6s' },
  { id: 'd10', top: '29%', left: '84%', sizeClass: 'w-1 h-1', toneClass: 'bg-white/45', animClass: 'animate-dust-drift-b', duration: '8.9s', delay: '1.8s' },
  { id: 'd11', top: '44%', left: '92%', sizeClass: 'w-1.5 h-1.5', toneClass: 'bg-emerald-200/45', animClass: 'animate-dust-drift-a', duration: '9.1s', delay: '0.3s' },
  { id: 'd12', top: '62%', left: '79%', sizeClass: 'w-1 h-1', toneClass: 'bg-amber-100/50', animClass: 'animate-dust-drift-b', duration: '7.5s', delay: '2.4s' },
  { id: 'd13', top: '77%', left: '88%', sizeClass: 'w-1.5 h-1.5', toneClass: 'bg-white/40', animClass: 'animate-dust-drift-a', duration: '8.3s', delay: '1.2s' },
  { id: 'd14', top: '86%', left: '74%', sizeClass: 'w-1 h-1', toneClass: 'bg-emerald-100/45', animClass: 'animate-dust-drift-b', duration: '9.4s', delay: '2.9s' },
  { id: 'd15', top: '10%', left: '48%', sizeClass: 'w-1 h-1', toneClass: 'bg-amber-50/50', animClass: 'animate-dust-drift-a', duration: '8.0s', delay: '1.6s' },
  { id: 'd16', top: '88%', left: '53%', sizeClass: 'w-1 h-1', toneClass: 'bg-white/35', animClass: 'animate-dust-drift-b', duration: '8.7s', delay: '0.9s' },
  // Chispas de estadio (doradas y cian)
  { id: 's1', top: '16%', left: '21%', sizeClass: 'w-2 h-2', toneClass: 'bg-[#ffd700] shadow-[0_0_10px_rgba(255,215,0,0.8)]', animClass: 'animate-spark-float-a', duration: '5.2s', delay: '0.2s' },
  { id: 's2', top: '34%', left: '16%', sizeClass: 'w-1.5 h-1.5', toneClass: 'bg-[#00f0ff] shadow-[0_0_10px_rgba(0,240,255,0.85)]', animClass: 'animate-spark-float-b', duration: '6.0s', delay: '1.4s' },
  { id: 's3', top: '60%', left: '22%', sizeClass: 'w-2 h-2', toneClass: 'bg-[#fde047] shadow-[0_0_10px_rgba(253,224,71,0.75)]', animClass: 'animate-spark-float-a', duration: '5.8s', delay: '2.2s' },
  { id: 's4', top: '76%', left: '13%', sizeClass: 'w-1.5 h-1.5', toneClass: 'bg-[#34d399] shadow-[0_0_8px_rgba(52,211,153,0.8)]', animClass: 'animate-spark-float-b', duration: '6.4s', delay: '0.7s' },
  { id: 's5', top: '20%', left: '78%', sizeClass: 'w-2 h-2', toneClass: 'bg-[#00f0ff] shadow-[0_0_10px_rgba(0,240,255,0.85)]', animClass: 'animate-spark-float-a', duration: '5.5s', delay: '0.5s' },
  { id: 's6', top: '39%', left: '87%', sizeClass: 'w-1.5 h-1.5', toneClass: 'bg-[#ffd700] shadow-[0_0_10px_rgba(255,215,0,0.85)]', animClass: 'animate-spark-float-b', duration: '6.1s', delay: '1.7s' },
  { id: 's7', top: '57%', left: '84%', sizeClass: 'w-2 h-2', toneClass: 'bg-[#ffd700] shadow-[0_0_10px_rgba(255,215,0,0.8)]', animClass: 'animate-spark-float-a', duration: '5.3s', delay: '2.5s' },
  { id: 's8', top: '72%', left: '72%', sizeClass: 'w-1.5 h-1.5', toneClass: 'bg-[#38bdf8] shadow-[0_0_9px_rgba(56,189,248,0.8)]', animClass: 'animate-spark-float-b', duration: '6.3s', delay: '1.0s' },
  { id: 's9', top: '26%', left: '66%', sizeClass: 'w-1.5 h-1.5', toneClass: 'bg-[#fde047] shadow-[0_0_9px_rgba(253,224,71,0.75)]', animClass: 'animate-spark-float-a', duration: '5.7s', delay: '1.9s' },
  { id: 's10', top: '48%', left: '25%', sizeClass: 'w-1.5 h-1.5', toneClass: 'bg-[#00f0ff] shadow-[0_0_9px_rgba(0,240,255,0.8)]', animClass: 'animate-spark-float-b', duration: '5.9s', delay: '2.8s' },
];

interface ShowcaseDeckCard {
  id: string;
  pos: string;
  posClass: string;
  firstInitial: string;
  lastName: string;
  cal: number;
  fis: number;
  edition: 'CANTERANO' | 'FOIL' | 'HOLOGRAFICO' | 'MALDITO' | 'NORMAL';
  rotateZ: string;
  fanStep: number;
  translateY: string;
  translateZ: string;
  zIndex: number;
  floatDelay: string;
}

const PC_FAN_DECK_CARDS: readonly ShowcaseDeckCard[] = [
  {
    id: 'fan-1',
    pos: 'POR',
    posClass: 'bg-[#eab308] text-slate-950 border-[#a16207]',
    firstInitial: 'M.',
    lastName: 'Iker',
    cal: 74,
    fis: 71,
    edition: 'CANTERANO',
    rotateZ: '-9deg',
    fanStep: -2,
    translateY: '14px',
    translateZ: '0px',
    zIndex: 1,
    floatDelay: '0s',
  },
  {
    id: 'fan-2',
    pos: 'DEF',
    posClass: 'bg-[#3b82f6] text-white border-[#1d4ed8]',
    firstInitial: 'K.',
    lastName: 'Ramos',
    cal: 79,
    fis: 84,
    edition: 'FOIL',
    rotateZ: '-4.5deg',
    fanStep: -1,
    translateY: '4px',
    translateZ: '14px',
    zIndex: 2,
    floatDelay: '0.45s',
  },
  {
    id: 'fan-3',
    pos: 'MED',
    posClass: 'bg-[#f59e0b] text-slate-950 border-[#b45309]',
    firstInitial: 'A.',
    lastName: 'Valero',
    cal: 88,
    fis: 76,
    edition: 'HOLOGRAFICO',
    rotateZ: '0deg',
    fanStep: 0,
    translateY: '0px',
    translateZ: '32px',
    zIndex: 3,
    floatDelay: '0.9s',
  },
  {
    id: 'fan-4',
    pos: 'DEL',
    posClass: 'bg-[#ef4444] text-white border-[#b91c1c]',
    firstInitial: 'D.',
    lastName: 'Villa',
    cal: 91,
    fis: 79,
    edition: 'MALDITO',
    rotateZ: '4.5deg',
    fanStep: 1,
    translateY: '4px',
    translateZ: '18px',
    zIndex: 4,
    floatDelay: '1.35s',
  },
  {
    id: 'fan-5',
    pos: 'DEL',
    posClass: 'bg-[#ef4444] text-white border-[#b91c1c]',
    firstInitial: 'L.',
    lastName: 'Silva',
    cal: 85,
    fis: 80,
    edition: 'FOIL',
    rotateZ: '9deg',
    fanStep: 2,
    translateY: '14px',
    translateZ: '6px',
    zIndex: 5,
    floatDelay: '1.8s',
  },
];

export const MainMenu: React.FC<MainMenuProps> = ({
  hasSavedRun,
  hasObsoleteSavedRun = false,
  savedRunSummary,
  dailyMeta,
  dailyLockoutRecord,
  dailyStreakSlot,
  lang = 'es',
  soundEnabled,
  onNewRun,
  onContinueRun,
  onDismissObsoleteSavedRun,
  onDailyChallenge,
  onOpenAlbum,
  onToggleSound,
  onOpenSettings,
  onOpenRankings,
}) => {
  const dailyCardTexts = DAILY_MENU_CARD_TEXTS[lang];
  const dailyModifierText =
    lang === 'en'
      ? DAILY_MODIFIER_EN_TEXTS[dailyMeta.modifierId] ?? {
          title: dailyMeta.modifierTitle,
          description: dailyMeta.modifierDescription,
        }
      : {
          title: dailyMeta.modifierTitle,
          description: dailyMeta.modifierDescription,
        };
  const [isTabHidden, setIsTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false
  );
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);
  const [dailyTopEntries, setDailyTopEntries] = useState<LeaderboardEntry[]>([]);

  const savedRun = useMemo(
    () => (hasSavedRun ? readSavedRunState() : null),
    [hasSavedRun]
  );

  const discoveryStats = useMemo(
    () => getPerkDiscoveryStats(loadDiscoveredPerkIds()),
    []
  );

  useEffect(() => {
    let active = true;
    backend
      .getRankings({
        scope: 'DAILY',
        dailyDateKey: dailyMeta.dateKey,
        limit: 3,
      })
      .then((res) => {
        if (!active) return;
        setDailyTopEntries((res.entries ?? []).slice(0, 3));
      })
      .catch(() => {
        if (!active) return;
        setDailyTopEntries([]);
      });
    return () => {
      active = false;
    };
  }, [dailyMeta.dateKey]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibilityChange = () => {
      setIsTabHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!confirmRestartOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmRestartOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [confirmRestartOpen]);

  const activeDivision = savedRun?.division ?? savedRunSummary?.division ?? 1;
  const activeMatchNumber = savedRun?.matchNumber ?? savedRunSummary?.matchNumber ?? 1;
  const activeDivisionInfo = getDivisionInfo(activeDivision);
  const activeMatchesTotal = getMatchesInDivision(activeDivision);
  const isInfiniteSavedRun = Boolean(savedRun?.isInfiniteMode);
  const infiniteSavedSeason = savedRun?.infiniteSeason ?? 1;
  const activeDivisionLabel = isInfiniteSavedRun
    ? `Élite Infinita T${infiniteSavedSeason}`
    : `${activeDivisionInfo.tierLabel}: ${activeDivisionInfo.name}`;
  const activeMatchLabel = `Partido ${activeMatchNumber}/${activeMatchesTotal}`;
  const continueButtonDivisionLabel = isInfiniteSavedRun
    ? `Élite Infinita T${infiniteSavedSeason}`
    : activeDivisionInfo.tierLabel;
  const continueButtonSubtitle = `${continueButtonDivisionLabel} · ${activeMatchLabel}`;
  const isCurrentMatchWon =
    savedRun?.phase === 'SHOP' ||
    savedRun?.phase === 'PROMOTED' ||
    (savedRun?.phase === 'POST_MATCH' &&
      savedRun.matchState?.status === 'VICTORIA');
  const rivalTheme = useMemo(
    () => (savedRun?.opponent ? resolveRivalTheme(savedRun.opponent) : null),
    [savedRun?.opponent]
  );

  return (
    <div
      className={`relative h-[100dvh] max-h-[100dvh] w-full overflow-y-auto overflow-x-hidden md:overflow-hidden stadium-felt-bg text-slate-100 flex flex-col items-center justify-start md:justify-center select-none md:px-6 md:py-4 lg:px-[clamp(16px,2vw,32px)] lg:py-[clamp(14px,2vh,32px)] ${
        isTabHidden ? 'menu-animations-paused' : ''
      }`}
    >
      {/* Líneas de cal decorativas de fondo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 sm:inset-6 border-2 border-white/10 rounded-3xl z-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] sm:w-[500px] h-[340px] sm:h-[500px] rounded-full border-2 border-white/[0.05] z-0"
      />

      {/* ATMÓSFERA EXCLUSIVA DE PANTALLA ANCHA (PC >= 1024px, oculta en móvil/tablet) */}
      <div
        aria-hidden="true"
        className="hidden lg:block pointer-events-none absolute inset-0 overflow-hidden z-0"
      >
        {/* Focos de estadio atmosféricos */}
        <div className="gpu-layer animate-spotlight-left absolute -top-12 -left-16 w-[560px] h-[95vh] bg-gradient-to-b from-amber-100/20 via-emerald-200/8 to-transparent [clip-path:polygon(14%_0%,32%_0%,96%_100%,4%_100%)]" />
        <div className="gpu-layer animate-spotlight-right absolute -top-12 -right-16 w-[560px] h-[95vh] bg-gradient-to-b from-cyan-100/18 via-emerald-200/8 to-transparent [clip-path:polygon(68%_0%,86%_0%,96%_100%,4%_100%)]" />
        <div className="gpu-layer animate-spotlight-center absolute -top-24 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,251,235,0.16)_0%,rgba(52,211,153,0.06)_45%,transparent_75%)]" />

        {/* Cabezales de torres de focos en esquinas superiores */}
        <div className="absolute top-5 left-8 flex items-center gap-1.5 opacity-70">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-100 shadow-[0_0_16px_4px_rgba(254,243,199,0.85)]" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-100 shadow-[0_0_16px_4px_rgba(254,243,199,0.85)]" />
          <span className="w-2 h-2 rounded-full bg-cyan-100 shadow-[0_0_12px_3px_rgba(207,250,254,0.75)]" />
        </div>
        <div className="absolute top-5 right-8 flex items-center gap-1.5 opacity-70">
          <span className="w-2 h-2 rounded-full bg-cyan-100 shadow-[0_0_12px_3px_rgba(207,250,254,0.75)]" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-100 shadow-[0_0_16px_4px_rgba(254,243,199,0.85)]" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-100 shadow-[0_0_16px_4px_rgba(254,243,199,0.85)]" />
        </div>

        {/* Partículas flotantes de polvo y chispas (26 partículas, <= 30) */}
        {PC_ATMOSPHERE_PARTICLES.map((p) => (
          <span
            key={p.id}
            style={
              {
                top: p.top,
                left: p.left,
                '--p-dur': p.duration,
                '--p-delay': p.delay,
              } as React.CSSProperties
            }
            className={`gpu-layer absolute rounded-full ${p.sizeClass} ${p.toneClass} ${p.animClass}`}
          />
        ))}
      </div>

      {/* CONTENEDOR PRINCIPAL: consola vertical en < 1024px; grid de 3 columnas en >= 1024px */}
      <div className="relative z-10 w-full min-h-full md:min-h-0 md:h-full flex flex-col justify-between md:max-w-[440px] md:max-h-[820px] md:rounded-3xl md:border-2 md:border-[#ffd700]/45 md:bg-[#072916]/85 md:shadow-[0_0_0_4px_rgba(0,0,0,0.55),0_24px_60px_rgba(0,0,0,0.8)] md:overflow-hidden lg:max-w-[1600px] lg:h-auto lg:max-h-full lg:my-auto lg:mx-auto lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none lg:overflow-visible lg:grid lg:grid-cols-[clamp(280px,24vw,380px)_minmax(0,1fr)_clamp(280px,24vw,380px)] lg:gap-x-[clamp(48px,6vw,140px)] lg:gap-y-0 lg:items-center">
        {/* COLUMNA IZQUIERDA (PC >= 1024px): TU CARRERA + COLECCIÓN DEL MÍSTER */}
        <aside
          aria-label="Resumen de carrera y colección"
          className="hidden lg:flex flex-col justify-center gap-[clamp(14px,2vh,22px)] min-w-0 max-h-full"
        >
          {/* Panel: Tu carrera */}
          <section className="menu-side-panel shrink-0 rounded-2xl border border-[#ffd700]/18 hover:border-[#ffd700]/34 bg-[#041b0f]/55 backdrop-blur-sm shadow-[0_6px_18px_rgba(0,0,0,0.22)] p-[clamp(16px,1.5vw,22px)] flex flex-col gap-[clamp(10px,1.4vh,16px)]">
            <div className="flex items-baseline justify-between gap-x-2 gap-y-0.5 flex-wrap">
              <h2 className="font-display text-[clamp(1.1rem,1.4vw,1.3rem)] font-extrabold tracking-wide text-[#ffd700] uppercase shrink-0">
                Tu carrera
              </h2>
              <span className="font-mono-tabular text-[12px] lg:text-[13px] font-semibold text-emerald-200 leading-snug">
                {hasSavedRun ? activeDivisionLabel : 'Nueva temporada'}
              </span>
            </div>

            {hasSavedRun ? (
              <>
                <div className="space-y-2">
                  <div className="font-display text-[clamp(1.1rem,1.4vw,1.3rem)] font-bold text-white leading-snug">
                    {activeMatchLabel}
                  </div>

                  {savedRun?.opponent?.rivalName && (
                    <div className="flex items-center gap-2 min-w-0">
                      {rivalTheme && (
                        <RivalCrest
                          theme={rivalTheme}
                          isBoss={savedRun.opponent.matchType === 'jefe'}
                          size={22}
                          idPrefix="menu-career-rival"
                          className="shrink-0"
                        />
                      )}
                      <span className="font-mono-tabular text-[12px] lg:text-[13px] font-medium text-slate-200 truncate">
                        vs {savedRun.opponent.rivalName}
                      </span>
                    </div>
                  )}

                  {/* Fila de progreso de la división */}
                  <div
                    className="flex items-center gap-1.5 pt-0.5"
                    aria-label={`Progreso de la división: partido ${activeMatchNumber} de ${activeMatchesTotal}`}
                  >
                    {Array.from({ length: activeMatchesTotal }).map((_, idx) => {
                      const matchIdx = idx + 1;
                      const isWon =
                        matchIdx < activeMatchNumber ||
                        (matchIdx === activeMatchNumber && isCurrentMatchWon);
                      const isCurrent = !isWon && matchIdx === activeMatchNumber;
                      return (
                        <span
                          key={`career-match-${matchIdx}`}
                          title={
                            isWon
                              ? `Partido ${matchIdx}: Ganado`
                              : isCurrent
                              ? `Partido ${matchIdx}: Actual`
                              : `Partido ${matchIdx}: Pendiente`
                          }
                          className={`inline-flex items-center justify-center flex-1 h-6 rounded-md font-mono-tabular tabular-nums text-[12px] font-black border ${
                            isWon
                              ? 'bg-[#34d399]/25 border-[#34d399] text-[#6ee7b7]'
                              : isCurrent
                              ? 'bg-[#ffd700] border-[#fef08a] text-[#052e16] shadow-[0_0_8px_rgba(255,215,0,0.35)]'
                              : 'bg-white/5 border-white/20 text-slate-400'
                          }`}
                        >
                          {isWon ? '✓' : matchIdx}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {savedRun && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-white/15">
                      <span className="font-mono-tabular text-[13px] lg:text-[clamp(13px,1.1vw,15px)] font-extrabold text-rose-200 leading-none">
                        Muerte súbita
                      </span>

                      <div className="flex items-center gap-1.5 font-mono-tabular tabular-nums text-[15px] lg:text-[clamp(15px,1.25vw,18px)] font-black text-[#fde047] leading-none">
                        <Coins className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                        <span>{savedRun.coins} MON</span>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-white/15">
                      <div className="flex items-center justify-between text-[12px] lg:text-[13px] font-mono-tabular tabular-nums font-semibold text-slate-200 mb-2">
                        <span>Talentos equipados</span>
                        <span>
                          {savedRun.perks.length}/{savedRun.maxPerkSlots}
                        </span>
                      </div>

                      {savedRun.perks.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {savedRun.perks.map((perk, idx) => (
                            <div
                              key={`${perk.id}-${idx}`}
                              title={`${perk.name}: ${perk.description}`}
                              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/45 border border-white/15 max-w-full"
                            >
                              <PerkIllustration
                                perk={perk}
                                className="w-5 h-5 shrink-0"
                              />
                              <span className="text-[12px] font-semibold text-white truncate max-w-[140px]">
                                {perk.name}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[13px] text-slate-200">
                          Sin reliquias equipadas todavía.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col gap-3 py-0.5">
                <p className="text-[clamp(13px,1vw,15px)] text-slate-100 leading-relaxed">
                  ¡Bienvenido, Míster! Forma tu XI de cromos, encadena tácticas y reliquias, y conquista las 4 divisiones hasta el Olimpo Continental.
                </p>
                <div className="pt-2.5 border-t border-white/15 font-mono-tabular text-[12px] lg:text-[13px] font-semibold text-emerald-200">
                  4 divisiones · 11 cromos · Modo Infinito
                </div>
              </div>
            )}
          </section>

          {/* Panel: Colección del Míster (sistema de descubrimiento de Álbum) */}
          <section className="menu-side-panel shrink-0 rounded-2xl border border-white/12 hover:border-white/25 bg-[#041b0f]/55 backdrop-blur-sm shadow-[0_6px_18px_rgba(0,0,0,0.22)] p-[clamp(16px,1.5vw,22px)] flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-[clamp(1.05rem,1.35vw,1.25rem)] font-extrabold tracking-wide text-white uppercase">
                Colección del Míster
              </h2>
              <span className="font-mono-tabular tabular-nums text-[13px] font-bold text-[#00f0ff] shrink-0">
                {discoveryStats.discoveredCount}/{discoveryStats.totalCount} · {discoveryStats.percentage}%
              </span>
            </div>

            <div
              className="h-2.5 w-full rounded-full bg-black/60 border border-white/15 overflow-hidden"
              role="progressbar"
              aria-valuenow={discoveryStats.discoveredCount}
              aria-valuemin={0}
              aria-valuemax={discoveryStats.totalCount}
              aria-label="Progreso de reliquias descubiertas"
            >
              <div
                className="h-full w-full rounded-full bg-gradient-to-r from-[#10b981] via-[#34d399] to-[#ffd700] origin-left"
                style={{
                  transform: `scaleX(${Math.max(0, Math.min(1, discoveryStats.percentage / 100))})`,
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[12px] lg:text-[13px] font-medium text-slate-100 truncate">
                Reliquias descubiertas en el Álbum
              </span>
              <button
                type="button"
                onClick={onOpenAlbum}
                className="inline-flex items-center gap-1 text-[13px] font-display font-bold text-[#ffd700] hover:text-[#fef08a] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] rounded"
              >
                <span>Ver Álbum</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        </aside>

        {/* COLUMNA CENTRAL: ESCUDO, TÍTULO, BOTONES PRINCIPALES Y BARRA INFERIOR */}
        <div className="contents lg:flex lg:flex-col lg:justify-center lg:items-center lg:justify-self-center lg:w-full lg:max-w-[440px] lg:max-h-full lg:min-w-0 lg:gap-[clamp(12px,1.7vh,18px)]">
          {/* BLOQUE PRINCIPAL CENTRAL EN PC: ESCUDO + TÍTULO + BOTONES AGRUPADOS */}
          <div className="contents lg:flex lg:flex-col lg:items-center lg:w-full lg:gap-0">
            {/* SECCIÓN SUPERIOR: ESCUDO 3D LUMÍNICO Y TÍTULO ROGUEFUT */}
            <header className="relative z-10 flex-1 lg:flex-none flex flex-col items-center justify-center pt-2 pb-1 px-3 sm:px-4 lg:p-0 min-h-0 w-full">
              {/* Hueco discreto reservado en cabecera para futura racha 🔥 (prompt 3.11) */}
              {dailyStreakSlot ? (
                <div
                  data-streak-slot="menu-header"
                  className="absolute top-2.5 right-3 sm:top-3 sm:right-4 lg:top-0 lg:right-0 z-20"
                >
                  {dailyStreakSlot}
                </div>
              ) : null}
              {/* Escudo 3D SVG Luminoso */}
              <div className="relative flex items-center justify-center shrink-0">
                <div className="animate-crest-glow w-20 h-20 sm:w-32 sm:h-32 lg:w-[clamp(124px,16vh,204px)] lg:h-[clamp(124px,16vh,204px)] transition-transform">
                <svg
                  viewBox="0 0 100 115"
                  className="w-full h-full drop-shadow-[0_8px_20px_rgba(0,0,0,0.6)]"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#1e293b" />
                      <stop offset="45%" stopColor="#0f172a" />
                      <stop offset="100%" stopColor="#020617" />
                    </linearGradient>
                    <linearGradient id="goldBorder" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#fffbeb" />
                      <stop offset="30%" stopColor="#fde047" />
                      <stop offset="70%" stopColor="#eab308" />
                      <stop offset="100%" stopColor="#854d0e" />
                    </linearGradient>
                    <linearGradient id="ballGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="100%" stopColor="#cbd5e1" />
                    </linearGradient>
                  </defs>

                  {/* Borde exterior del escudo */}
                  <path
                    d="M50 4 L92 20 C92 72 50 110 50 110 C50 110 8 72 8 20 Z"
                    fill="url(#shieldGrad)"
                    stroke="url(#goldBorder)"
                    strokeWidth="4"
                    strokeLinejoin="round"
                  />

                  {/* Ribete dorado interior */}
                  <path
                    d="M50 12 L84 25 C84 66 50 98 50 98 C50 98 16 66 16 25 Z"
                    fill="none"
                    stroke="#ffd700"
                    strokeWidth="1.2"
                    opacity="0.65"
                  />

                  {/* Franja diagonal carmesí y cian */}
                  <path
                    d="M16 35 L40 18 L84 75 L60 92 Z"
                    fill="#00f0ff"
                    opacity="0.18"
                  />

                  {/* Balón 3D en el centro */}
                  <circle cx="50" cy="55" r="18" fill="url(#ballGrad)" stroke="#09090b" strokeWidth="2.5" />
                  {/* Pentágono del balón */}
                  <polygon
                    points="50,47 57,52 54,61 46,61 43,52"
                    fill="#09090b"
                  />
                  <line x1="50" y1="47" x2="50" y2="37" stroke="#09090b" strokeWidth="2" />
                  <line x1="57" y1="52" x2="66" y2="48" stroke="#09090b" strokeWidth="2" />
                  <line x1="54" y1="61" x2="62" y2="69" stroke="#09090b" strokeWidth="2" />
                  <line x1="46" y1="61" x2="38" y2="69" stroke="#09090b" strokeWidth="2" />
                  <line x1="43" y1="52" x2="34" y2="48" stroke="#09090b" strokeWidth="2" />

                  {/* Estrellas de victoria superiores */}
                  <g fill="#ffd700" transform="translate(36, 17) scale(0.65)">
                    <polygon points="10,1 4,19 19,7 1,7 16,19" />
                  </g>
                  <g fill="#ffd700" transform="translate(50, 15) scale(0.85)">
                    <polygon points="10,1 4,19 19,7 1,7 16,19" />
                  </g>
                  <g fill="#ffd700" transform="translate(68, 17) scale(0.65)">
                    <polygon points="10,1 4,19 19,7 1,7 16,19" />
                  </g>
                </svg>
              </div>
            </div>

            {/* Tipografía Arcade ROGUEFUT */}
            <div className="text-center mt-1 sm:mt-2 lg:mt-[clamp(2px,0.5vh,6px)] max-w-full">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/12 border border-white/20 text-[9px] sm:text-xs lg:text-[clamp(11px,1.4vh,13px)] font-mono-tabular font-bold tracking-wide sm:tracking-widest text-[#00f0ff] uppercase max-w-full">
                <Sparkles className="w-3 h-3 text-[#ffd700] shrink-0" />
                <span className="truncate">Roguelike Deckbuilder Futbolístico</span>
              </div>
              <h1 className="font-display text-4xl sm:text-6xl lg:text-[clamp(2.85rem,5.8vh,4.35rem)] font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-b from-[#fffbeb] via-[#ffd700] to-[#ca8a04] drop-shadow-[0_4px_16px_rgba(250,204,21,0.65)] leading-none mt-1">
                ROGUEFUT
              </h1>
              <p className="font-mono-tabular text-[10px] sm:text-xs lg:text-[clamp(11px,1.4vh,13px)] font-bold text-slate-100 tracking-wide mt-0.5">
                11 VS 11 · UNIVERSO PROCEDURAL · ARCADE
              </p>
            </div>
          </header>

          {/* SECCIÓN CENTRAL: PILA DE ACCIONES PRIMARIAS */}
          <main className="relative z-10 w-full max-w-sm sm:max-w-md lg:max-w-none mx-auto px-3 sm:px-4 lg:px-0 lg:mt-[clamp(20px,3vh,36px)] py-1.5 sm:py-2 lg:py-0 flex flex-col gap-2 sm:gap-3 lg:gap-[clamp(8px,1.1vh,12px)] shrink-0">
            {/* Aviso de partida anterior incompatible / obsoleta */}
            {hasObsoleteSavedRun && !hasSavedRun && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-2xl border border-amber-400/50 bg-[#1a1305]/90 px-3 py-2.5 sm:px-3.5 sm:py-3 shadow-[0_6px_18px_rgba(0,0,0,0.45)] space-y-2"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className="w-4 h-4 text-amber-300 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p className="text-[11px] sm:text-xs text-amber-100 leading-snug">
                    {OBSOLETE_SAVED_RUN_MESSAGES.es}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onNewRun}
                    className="arcade-btn-emerald flex-1 min-h-[34px] px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
                  >
                    Empezar nueva carrera
                  </button>
                  <button
                    type="button"
                    onClick={onDismissObsoleteSavedRun}
                    className="arcade-btn-slate min-h-[34px] px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
                  >
                    Descartar
                  </button>
                </div>
              </div>
            )}

            {/* BOTÓN 1: CONTINUAR RUN (si existe) o NUEVA CARRERA */}
            {hasSavedRun ? (
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={onContinueRun}
                  className="arcade-btn-emerald w-full py-2.5 sm:py-3.5 lg:py-[clamp(9px,1.3vh,15px)] px-3.5 sm:px-5 rounded-2xl flex items-center justify-between gap-2 shadow-[0_8px_20px_rgba(16,185,129,0.35)] cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 text-left min-w-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                      <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current text-[#052e16]" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-lg sm:text-2xl lg:text-[clamp(1.2rem,2.1vh,1.5rem)] font-black tracking-wide leading-tight text-[#052e16] truncate">
                        CONTINUAR RUN
                      </div>
                      <div className="text-[10px] sm:text-[11px] font-mono-tabular font-bold text-[#064e3b] truncate">
                        {savedRun || savedRunSummary
                          ? continueButtonSubtitle
                          : 'Partida en curso guardada'}
                      </div>
                    </div>
                  </div>

                  <span className="px-2 py-0.5 rounded-lg bg-[#052e16] text-[#34d399] font-mono-tabular text-[9px] sm:text-[10px] font-black uppercase shrink-0">
                    EN CURSO
                  </span>
                </button>

                {/* Botón secundario para empezar de cero (abre confirmación) */}
                <button
                  type="button"
                  onClick={() => setConfirmRestartOpen(true)}
                  className="w-full min-h-[36px] sm:min-h-[40px] py-1.5 px-3 rounded-xl border border-white/15 bg-black/35 hover:bg-rose-950/45 hover:border-rose-400/45 text-center text-[11px] sm:text-xs font-mono-tabular font-bold text-slate-200 hover:text-rose-200 transition-colors cursor-pointer flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Empezar de Cero / Nueva Partida</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onNewRun}
                className="arcade-btn-emerald w-full py-3 sm:py-4 lg:py-[clamp(11px,1.6vh,18px)] px-3.5 sm:px-5 rounded-2xl flex items-center justify-between gap-2 shadow-[0_8px_20px_rgba(16,185,129,0.35)] cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 sm:gap-3 text-left min-w-0">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current text-[#052e16]" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-lg sm:text-2xl lg:text-[clamp(1.2rem,2.1vh,1.5rem)] font-black tracking-wide leading-tight text-[#052e16] truncate">
                      NUEVA CARRERA
                    </div>
                    <div className="text-[10px] sm:text-[11px] font-mono-tabular font-bold text-[#064e3b] truncate">
                      Comienza desde 3ª División (Liga del Barro)
                    </div>
                  </div>
                </div>

                <span className="font-display text-xl font-black text-[#052e16] shrink-0">&rarr;</span>
              </button>
            )}

            {/* BOTÓN 2: RETO DIARIO */}
            <button
              type="button"
              onClick={onDailyChallenge}
              className="gpu-layer relative w-full py-2.5 sm:py-3 lg:py-[clamp(9px,1.3vh,15px)] px-3.5 sm:px-5 rounded-2xl border-2 border-[#818cf8] bg-gradient-to-r from-[#312e81] via-[#1e1b4b] to-[#0f172a] text-indigo-100 shadow-[0_6px_16px_rgba(49,46,129,0.4)] flex flex-col items-stretch sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 cursor-pointer hover:border-[#a5b4fc] hover:-translate-y-px transition-[transform,opacity] duration-150"
            >
              <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 text-left min-w-0 flex-1">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-indigo-500/25 border border-indigo-400/40 flex items-center justify-center shrink-0 text-[#a5b4fc] mt-0.5 sm:mt-0">
                  <Calendar className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                    <span className="font-display text-lg sm:text-2xl lg:text-[clamp(1.2rem,2.1vh,1.5rem)] font-black tracking-wide leading-tight text-white">
                      {dailyCardTexts.title}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#00f0ff] text-slate-950 text-[9px] sm:text-[10px] font-mono-tabular font-black shrink-0 whitespace-nowrap">
                      {dailyCardTexts.attemptBadge}
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                    <span
                      aria-label={`${dailyCardTexts.modifierAriaPrefix}: ${dailyModifierText.title}`}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-950/80 border border-amber-400/55 text-[#fde047] font-mono-tabular text-[10px] sm:text-[11px] font-extrabold leading-tight max-w-full"
                    >
                      <Skull
                        className="w-3 h-3 text-rose-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="break-words">{dailyModifierText.title}</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-indigo-300/80 shrink-0">
                      {dailyMeta.dateKey}
                    </span>
                  </div>
                  <p className="mt-1 text-[10.5px] sm:text-[11px] leading-snug font-mono-tabular text-indigo-200/90 whitespace-normal break-words">
                    {dailyModifierText.description}
                  </p>
                </div>
              </div>

              <div className="shrink-0 self-end sm:self-center">
                {dailyLockoutRecord ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#34d399] text-slate-950 font-mono-tabular text-[9.5px] sm:text-[10px] font-black whitespace-nowrap">
                    <CheckCircle2 className="w-3 h-3" /> {dailyCardTexts.doneCta}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-indigo-500/40 text-indigo-100 border border-indigo-400/35 font-mono-tabular text-[10px] font-bold whitespace-nowrap">
                    {dailyCardTexts.playCta}
                  </span>
                )}
              </div>
            </button>

            {/* BOTÓN 3: RANKINGS */}
            <button
              type="button"
              onClick={onOpenRankings}
              className="arcade-btn-gold w-full py-2.5 sm:py-3.5 lg:py-[clamp(10px,1.45vh,16px)] px-3.5 sm:px-5 rounded-2xl flex items-center justify-between gap-2 shadow-[0_6px_16px_rgba(234,179,8,0.3)] cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 sm:gap-3 text-left min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-[#422006]" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-lg sm:text-2xl lg:text-[clamp(1.2rem,2.1vh,1.5rem)] font-black tracking-wide leading-tight text-[#422006] truncate">
                    🏆 RANKINGS
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-mono-tabular font-bold text-[#713f12] truncate">
                    Reto Diario · Mundial · Nacional
                  </div>
                </div>
              </div>

              <span className="font-display text-xl font-black text-[#422006] shrink-0">&rarr;</span>
            </button>
          </main>
          </div>

          {/* SECCIÓN INFERIOR: BARRA DE HERRAMIENTAS COMPACTA */}
          <footer className="relative z-10 w-full max-w-sm sm:max-w-md lg:max-w-none mx-auto px-3 sm:px-4 lg:px-0 pb-3 sm:pb-4 lg:pb-0 pt-1 lg:pt-0 shrink-0">
            <div className="p-1.5 rounded-2xl bg-black/65 border border-white/20 backdrop-blur-md flex items-center justify-between gap-1.5">
              {/* Álbum del Míster */}
              <button
                type="button"
                onClick={onOpenAlbum}
                className="flex-1 py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-[#ffd700]" />
                <span className="text-[11px] font-display font-bold">Álbum</span>
              </button>

              {/* Jukebox / Audio */}
              <button
                type="button"
                onClick={onToggleSound}
                className="flex-1 py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer"
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#00f0ff]" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-500" />
                )}
                <span className="text-[11px] font-display font-bold">
                  {soundEnabled ? 'Audio ON' : 'Audio OFF'}
                </span>
              </button>

              {/* Ajustes / Reset Data */}
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex-1 py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4 text-slate-300" />
                <span className="text-[11px] font-display font-bold">Ajustes</span>
              </button>
            </div>
          </footer>
        </div>

        {/* COLUMNA DERECHA (PC >= 1024px): TOP DEL RETO DIARIO + ABANICO 3D CENTRADO */}
        <aside
          aria-label="Clasificación diaria y abanico de cromos"
          className="hidden lg:flex flex-col justify-center gap-[clamp(32px,5vh,64px)] min-w-0 max-h-full"
        >
          <section className="menu-side-panel shrink-0 rounded-2xl border border-[#818cf8]/20 hover:border-[#818cf8]/38 bg-[#041b0f]/55 backdrop-blur-sm shadow-[0_6px_18px_rgba(0,0,0,0.22)] p-[clamp(16px,1.5vw,22px)] flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-[clamp(1.1rem,1.4vw,1.3rem)] font-extrabold tracking-wide text-[#c7d2fe] uppercase">
                Top del Reto Diario
              </h2>
              <span className="font-mono-tabular text-[12px] lg:text-[13px] font-semibold text-slate-200 shrink-0">
                {dailyMeta.dateKey}
              </span>
            </div>

            {dailyTopEntries.length > 0 ? (
              <div className="divide-y divide-white/15">
                {dailyTopEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="py-1.5 first:pt-1 last:pb-1 flex items-center justify-between gap-2 min-w-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-tabular tabular-nums text-[13px] font-black w-6 text-center text-white shrink-0">
                        {formatDailyRankBadge(entry.rank)}
                      </span>
                      <span className="text-base shrink-0" aria-hidden="true">
                        {entry.countryFlag}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className={`text-[13px] lg:text-[clamp(13px,1vw,14px)] font-display font-bold truncate ${
                              entry.isCurrentUser ? 'text-[#00f0ff]' : 'text-white'
                            }`}
                          >
                            {entry.managerName}
                          </span>
                          {entry.isCurrentUser && (
                            <span className="text-[12px] font-mono-tabular font-bold text-[#00f0ff] shrink-0">
                              (Tú)
                            </span>
                          )}
                        </div>
                        <div className="font-mono-tabular tabular-nums text-[12px] font-medium text-slate-200 truncate">
                          {entry.matchesWon}V · Div. {entry.divisionReached}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 font-mono-tabular tabular-nums">
                      <span className="text-[13px] lg:text-[clamp(13px,1vw,15px)] font-black text-[#ffd700]">
                        {Math.round(entry.totalScore).toLocaleString('es-ES')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-2 text-[13px] text-slate-200">
                Aún no hay marcas registradas para el reto de hoy.
              </p>
            )}

            <div className="flex justify-end pt-1.5 border-t border-white/15">
              <button
                type="button"
                onClick={onOpenRankings}
                className="inline-flex items-center gap-1 text-[13px] font-display font-bold text-[#c7d2fe] hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] rounded"
              >
                <span>Ver clasificación</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* Abanico de cartas en 3D centrado verticalmente, ampliado con clamp() y anclado por resplandor y sombra */}
          <div
            aria-hidden="true"
            className="relative w-full flex flex-col items-center justify-center pointer-events-none [container-type:inline-size]"
            style={{
              perspective: '1150px',
            }}
          >
            {/* Resplandor suave ambiental detrás del abanico */}
            <div className="gpu-layer animate-fan-glow pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92%] h-[78%] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(52,211,153,0.24)_0%,rgba(255,215,0,0.14)_44%,transparent_74%)]" />

            <div
              className="animate-deck-3d relative w-full flex items-center justify-center"
              style={{
                height: 'clamp(140px, min(44cqw, 22vh), 218px)',
              }}
            >
              {PC_FAN_DECK_CARDS.map((card) => {
                const isHolo = card.edition === 'HOLOGRAFICO';
                const isMaldito = card.edition === 'MALDITO';
                const surfaceClass =
                  card.edition === 'FOIL'
                    ? 'edition-foil'
                    : card.edition === 'CANTERANO'
                    ? 'card-stock edition-canterano'
                    : isMaldito
                    ? 'edition-maldito'
                    : 'card-stock border border-black/20';

                const cardInner = (
                  <div
                    className={`relative w-full h-full rounded-xl overflow-hidden flex flex-col justify-between shadow-[0_14px_28px_rgba(0,0,0,0.58)] ${surfaceClass}`}
                  >
                    {(card.edition === 'FOIL' || isHolo) && (
                      <span className="gpu-layer animate-edition-shimmer absolute -inset-y-6 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent pointer-events-none" />
                    )}
                    <div
                      className={`${card.posClass} px-1.5 py-0.5 flex items-center justify-between border-b text-[10px] font-display font-extrabold tracking-wider`}
                    >
                      <span>{card.pos}</span>
                      <span className="font-mono-tabular text-[8.5px] opacity-90">
                        {card.edition === 'HOLOGRAFICO'
                          ? 'HOLO'
                          : card.edition === 'CANTERANO'
                          ? 'CANT'
                          : card.edition}
                      </span>
                    </div>
                    <div className="pl-1.5 pr-1 py-1.5 flex-1 flex flex-col justify-between">
                      <div
                        className={`font-display text-[clamp(11px,0.95vw,14px)] font-black leading-[1.02] ${
                          isMaldito ? 'text-purple-100' : 'text-slate-900'
                        }`}
                      >
                        <span className="block">{card.firstInitial}</span>
                        <span className="block">{card.lastName}</span>
                      </div>
                      <div
                        className={`grid grid-cols-2 gap-1 pt-1 border-t font-mono-tabular text-[clamp(9.5px,0.8vw,11.5px)] font-bold ${
                          isMaldito
                            ? 'border-purple-400/25 text-[#00f0ff]'
                            : 'border-black/15 text-sky-800'
                        }`}
                      >
                        <span>{card.cal} CAL</span>
                        <span className={isMaldito ? 'text-purple-200' : 'text-slate-700'}>
                          {card.fis} FIS
                        </span>
                      </div>
                    </div>
                  </div>
                );

                return (
                  <div
                    key={card.id}
                    style={{
                      zIndex: card.zIndex,
                      width: 'clamp(78px, min(28.5cqw, 14.5vh), 136px)',
                      height: 'clamp(110px, min(39.9cqw, 20.3vh), 190px)',
                      transform: `translate3d(calc(${card.fanStep} * min(16.2cqw, 60px)), ${card.translateY}, ${card.translateZ}) rotateZ(${card.rotateZ})`,
                    }}
                    className="absolute"
                  >
                    <div
                      style={{ animationDelay: card.floatDelay }}
                      className="gpu-layer animate-card-fan-float w-full h-full"
                    >
                      {isHolo ? (
                        <div className="edition-holo-frame p-[2.5px] rounded-[14px] w-full h-full">
                          {cardInner}
                        </div>
                      ) : (
                        cardInner
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Sombra de contacto en el suelo que ancla el abanico */}
            <div className="pointer-events-none mt-2 w-[84%] h-6 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.72)_0%,rgba(0,0,0,0.34)_52%,transparent_76%)] shrink-0" />
          </div>
        </aside>
      </div>

      {/* Diálogo de confirmación para reiniciar carrera activa */}
      {confirmRestartOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-restart-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setConfirmRestartOpen(false);
            }
          }}
        >
          <div className="w-full max-w-sm rounded-3xl border-2 border-amber-400/45 bg-gradient-to-b from-[#0b3d22] via-[#072916] to-[#041a0d] p-5 shadow-[0_20px_50px_rgba(0,0,0,0.85)] space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="confirm-restart-title"
                  className="font-display text-lg font-extrabold text-white leading-snug"
                >
                  ¿Seguro que quieres reiniciar tu carrera actual?
                </h2>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Se borrará la run guardada en curso y empezarás una nueva partida desde 3ª División.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmRestartOpen(false)}
                className="arcade-btn-slate flex-1 min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmRestartOpen(false);
                  onNewRun();
                }}
                className="arcade-btn-crimson flex-1 min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
