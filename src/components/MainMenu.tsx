import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Coins,
  Download,
  Play,
  RotateCcw,
  Settings,
  Share,
  Sparkles,
  Trophy,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DailyUiLang,
  formatCountdownHms,
  formatNextUtcMidnightInLocalTime,
  getDailyDateKeyUtc,
  getDailyModifierTexts,
  getLocalizedPerkText,
  getMatchesInDivision,
  getMsUntilNextUtcMidnight,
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
  RunState,
} from '../core/types';
import { localizeRivalName, useI18n } from '../i18n';
import { usePwaInstall } from '../utils/pwa';
import { backend, LeaderboardEntry } from '../services/backend';
import { DailyMutatorBadge } from './DailyMutatorBanner';
import type { ManagerProfilePreview } from './ManagerProfileModal';
import { PerkIllustration } from './PerkIllustration';
import { RogueFutCrest } from './RogueFutCrest';
import { RivalCrest } from './RivalCrest';
import { useMobileLandscape } from '../utils/device';

type MenuLang = DailyUiLang;

interface MainMenuProps {
  hasSavedRun: boolean;
  hasObsoleteSavedRun?: boolean;
  savedRunSummary?: { division: number; matchNumber: number } | null;
  dailyMeta: DailyChallengeMeta;
  dailyLockoutRecord: DailyAttemptRecord | null;
  dailyStreakSlot?: React.ReactNode;
  serverClockOffsetMs?: number;
  onDailyRollover?: () => void;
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
  onOpenOwnProfile?: () => void;
  onSelectManagerProfile?: (target: ManagerProfilePreview) => void;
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
  serverClockOffsetMs = 0,
  onDailyRollover,
  lang,
  soundEnabled,
  onNewRun,
  onContinueRun,
  onDismissObsoleteSavedRun,
  onDailyChallenge,
  onOpenAlbum,
  onToggleSound,
  onOpenSettings,
  onOpenRankings,
  onOpenOwnProfile,
  onSelectManagerProfile,
}) => {
  const isMobileLandscape = useMobileLandscape();
  const { lang: contextLang, t, formatNumber, formatUtcDateKey } = useI18n();
  const { canInstall, isIosSafari, promptInstall } = usePwaInstall();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const activeLang = lang ?? contextLang;
  const dailyModifierText = getDailyModifierTexts(dailyMeta.modifierId, activeLang);
  const [isTabHidden, setIsTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false
  );
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);
  const [dailyTopEntries, setDailyTopEntries] = useState<LeaderboardEntry[]>([]);
  const [dailyTopLoading, setDailyTopLoading] = useState<boolean>(true);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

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
    setDailyTopLoading(true);
    backend
      .getRankings({
        scope: 'DAILY',
        dailyDateKey: dailyMeta.dateKey,
        limit: 3,
      })
      .then((res) => {
        if (!active) return;
        setDailyTopEntries((res.entries ?? []).slice(0, 3));
        setDailyTopLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setDailyTopEntries([]);
        setDailyTopLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dailyMeta.dateKey]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibilityChange = () => {
      const hidden = document.visibilityState === 'hidden';
      setIsTabHidden(hidden);
      if (!hidden) {
        setNowMs(Date.now());
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (isTabHidden) return;
    const intervalId = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (
        onDailyRollover &&
        getDailyDateKeyUtc(new Date(current + serverClockOffsetMs)) !==
          dailyMeta.dateKey
      ) {
        onDailyRollover();
      }
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [isTabHidden, onDailyRollover, serverClockOffsetMs, dailyMeta.dateKey]);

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
  const activeMatchesTotal = getMatchesInDivision(activeDivision);
  const isInfiniteSavedRun = Boolean(savedRun?.isInfiniteMode);
  const infiniteSavedSeason = savedRun?.infiniteSeason ?? 1;
  const clampedDiv = Math.max(1, Math.min(4, activeDivision)) as 1 | 2 | 3 | 4;
  const localizedDivisionTier = t(`divisions.tier${clampedDiv}`);
  const localizedDivisionName = t(`divisions.name${clampedDiv}`);
  const activeDivisionLabel = isInfiniteSavedRun
    ? t('divisions.infiniteTier', { season: infiniteSavedSeason })
    : `${localizedDivisionTier}: ${localizedDivisionName}`;
  const activeMatchLabel = t('menu.career.matchLabel', {
    current: activeMatchNumber,
    total: activeMatchesTotal,
  });
  const continueButtonDivisionLabel = isInfiniteSavedRun
    ? t('divisions.infiniteTier', { season: infiniteSavedSeason })
    : localizedDivisionTier;
  const continueButtonSubtitle = `${continueButtonDivisionLabel} · ${activeMatchLabel}`;
  const isPostPromotionShop =
    savedRun?.phase === 'SHOP' &&
    Boolean(savedRun.lastRewards?.isDivisionBossWin);
  const isCurrentMatchWon =
    (savedRun?.phase === 'SHOP' && !isPostPromotionShop) ||
    savedRun?.phase === 'PROMOTED' ||
    (savedRun?.phase === 'POST_MATCH' &&
      savedRun.matchState?.status === 'VICTORIA');
  const rivalTheme = useMemo(
    () => (savedRun?.opponent ? resolveRivalTheme(savedRun.opponent) : null),
    [savedRun?.opponent]
  );

  const adjustedNowMs = nowMs + serverClockOffsetMs;
  const countdownHms = formatCountdownHms(getMsUntilNextUtcMidnight(adjustedNowMs));
  const nextLocalTimeStr = formatNextUtcMidnightInLocalTime(adjustedNowMs, activeLang);
  const formattedDailyDate = formatUtcDateKey(dailyMeta.dateKey);

  return (
    <div
      className={`pc-menu-lock relative h-[100dvh] max-h-[100dvh] w-full ${
        isMobileLandscape
          ? 'overflow-hidden px-3 py-1.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-[max(0.375rem,env(safe-area-inset-top))] justify-center'
          : 'overflow-y-auto overflow-x-hidden md:overflow-hidden justify-start md:justify-center md:px-6 md:py-4 lg:px-[clamp(14px,2vw,32px)] lg:py-[clamp(10px,1.5dvh,24px)]'
      } stadium-felt-bg text-slate-100 flex flex-col items-center select-none ${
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

      {/* CONTENEDOR PRINCIPAL: 2 columnas en móvil apaisado; consola vertical en < 1024px; grid de 3 columnas en >= 1024px */}
      <div
        className={`pc-main-lock relative z-10 w-full ${
          isMobileLandscape
            ? 'h-full max-w-[820px] grid grid-cols-[minmax(0,44fr)_minmax(0,56fr)] grid-rows-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 items-center'
            : 'min-h-full md:min-h-0 md:h-full flex flex-col justify-between md:max-w-[440px] md:max-h-[820px] md:rounded-3xl md:border-2 md:border-[#ffd700]/45 md:bg-[#072916]/85 md:shadow-[0_0_0_4px_rgba(0,0,0,0.55),0_24px_60px_rgba(0,0,0,0.8)] md:overflow-hidden lg:max-w-[1600px] lg:h-full lg:max-h-full lg:my-auto lg:mx-auto lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none lg:overflow-hidden lg:grid lg:grid-cols-[clamp(224px,22vw,370px)_minmax(310px,430px)_clamp(224px,22vw,370px)] lg:justify-center lg:gap-x-[clamp(16px,3.2vw,108px)] lg:gap-y-0 lg:items-center'
        }`}
      >
        {/* COLUMNA IZQUIERDA (PC >= 1024px): TU CARRERA + COLECCIÓN DEL MÍSTER */}
        <aside
          aria-label={t('menu.asideLeftAria')}
          className="hidden lg:flex flex-col justify-center gap-[clamp(10px,1.5dvh,20px)] min-w-0 max-h-full overflow-y-auto no-scrollbar pc-scroll-pane-fallback"
        >
          {/* Panel: Tu carrera */}
          <section className="menu-side-panel shrink-0 rounded-2xl border border-[#ffd700]/18 hover:border-[#ffd700]/34 bg-[#041b0f]/55 backdrop-blur-sm shadow-[0_6px_18px_rgba(0,0,0,0.22)] p-[clamp(12px,1.3vw,20px)] flex flex-col gap-[clamp(8px,1.1dvh,14px)]">
            <div className="flex items-baseline justify-between gap-x-2 gap-y-0.5 flex-wrap">
              <h2 className="font-display text-[clamp(1.05rem,1.3vw,1.25rem)] font-extrabold tracking-wide text-[#ffd700] uppercase shrink-0">
                {t('menu.career.title')}
              </h2>
              <span className="font-mono-tabular text-[12px] lg:text-[13px] font-semibold text-emerald-200 leading-snug">
                {hasSavedRun ? activeDivisionLabel : t('menu.career.newSeason')}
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
                        {t('menu.career.vsRival', {
                          rival: localizeRivalName(savedRun.opponent.rivalName, activeLang),
                        })}
                      </span>
                    </div>
                  )}

                  {/* Fila de progreso de la división */}
                  <div
                    className="flex items-center gap-1.5 pt-0.5"
                    aria-label={t('menu.career.progressAria', {
                      current: activeMatchNumber,
                      total: activeMatchesTotal,
                    })}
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
                              ? t('menu.career.matchWon', { match: matchIdx })
                              : isCurrent
                              ? t('menu.career.matchCurrent', { match: matchIdx })
                              : t('menu.career.matchPending', { match: matchIdx })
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
                        {t('menu.career.suddenDeath')}
                      </span>

                      <div className="flex items-center gap-1.5 font-mono-tabular tabular-nums text-[15px] lg:text-[clamp(15px,1.25vw,18px)] font-black text-[#fde047] leading-none">
                        <Coins className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                        <span>
                          {t('menu.career.coinsAmount', {
                            amount: formatNumber(savedRun.coins),
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-white/15">
                      <div className="flex items-center justify-between text-[12px] lg:text-[13px] font-mono-tabular tabular-nums font-semibold text-slate-200 mb-2">
                        <span>{t('menu.career.equippedPerks')}</span>
                        <span>
                          {formatNumber(savedRun.perks.length)}/{formatNumber(savedRun.maxPerkSlots)}
                        </span>
                      </div>

                      {savedRun.perks.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {savedRun.perks.map((perk, idx) => {
                            const localizedPerk = getLocalizedPerkText(perk, activeLang);
                            return (
                              <div
                                key={`${perk.id}-${idx}`}
                                title={`${localizedPerk.name}: ${localizedPerk.description}`}
                                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/45 border border-white/15 max-w-full"
                              >
                                <PerkIllustration
                                  perk={perk}
                                  className="w-5 h-5 shrink-0"
                                />
                                <span className="text-[12px] font-semibold text-white truncate max-w-[140px]">
                                  {localizedPerk.name}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-[13px] text-slate-200">
                          {t('menu.career.noPerks')}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col gap-3 py-0.5">
                <p className="text-[clamp(13px,1vw,15px)] text-slate-100 leading-relaxed">
                  {t('menu.career.welcome', { divisions: formatNumber(4) })}
                </p>
                <div className="pt-2.5 border-t border-white/15 font-mono-tabular text-[12px] lg:text-[13px] font-semibold text-emerald-200">
                  {t('menu.career.summaryStrip', {
                    divisions: formatNumber(4),
                    cards: formatNumber(11),
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Panel: Colección del Míster (sistema de descubrimiento de Álbum) */}
          <section className="menu-side-panel shrink-0 rounded-2xl border border-white/12 hover:border-white/25 bg-[#041b0f]/55 backdrop-blur-sm shadow-[0_6px_18px_rgba(0,0,0,0.22)] p-[clamp(12px,1.3vw,20px)] flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-[clamp(1rem,1.3vw,1.2rem)] font-extrabold tracking-wide text-white uppercase">
                {t('menu.collection.title')}
              </h2>
              <span className="font-mono-tabular tabular-nums text-[12px] lg:text-[13px] font-bold text-[#00f0ff] shrink-0">
                {formatNumber(discoveryStats.discoveredCount)}/{formatNumber(discoveryStats.totalCount)} · {formatNumber(discoveryStats.percentage)}%
              </span>
            </div>

            <div
              className="h-2.5 w-full rounded-full bg-black/60 border border-white/15 overflow-hidden"
              role="progressbar"
              aria-valuenow={discoveryStats.discoveredCount}
              aria-valuemin={0}
              aria-valuemax={discoveryStats.totalCount}
              aria-label={t('menu.collection.progressAria')}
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
                {t('menu.collection.talentsInAlbum')}
              </span>
              <button
                type="button"
                onClick={onOpenAlbum}
                className="tablet-touch-target inline-flex items-center gap-1 text-[13px] font-display font-bold text-[#ffd700] hover:text-[#fef08a] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] rounded px-1.5 py-0.5"
              >
                <span>{t('menu.collection.viewAlbum')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        </aside>

        {/* COLUMNA CENTRAL: ESCUDO, TÍTULO, BOTONES PRINCIPALES Y BARRA INFERIOR */}
        <div className="contents lg:flex lg:flex-col lg:justify-center lg:items-center lg:justify-self-center lg:w-full lg:max-w-[430px] lg:max-h-full lg:min-w-0 lg:gap-[clamp(8px,1.3dvh,16px)]">
          {/* BLOQUE PRINCIPAL CENTRAL EN PC: ESCUDO + TÍTULO + BOTONES AGRUPADOS */}
          <div className="contents lg:flex lg:flex-col lg:items-center lg:w-full lg:gap-0">
            {/* SECCIÓN SUPERIOR: ESCUDO 3D LUMÍNICO Y TÍTULO ROGUEFUT */}
            <header
              className={`relative z-10 flex flex-col items-center justify-center min-h-0 w-full ${
                isMobileLandscape
                  ? 'col-start-1 row-start-1 h-full px-2 py-0'
                  : 'flex-none md:flex-1 lg:flex-none pt-3 pb-1 [@media(min-height:740px)]:pt-5 [@media(min-height:740px)]:pb-2 md:pt-2 md:pb-1 px-3 sm:px-4 lg:p-0'
              }`}
            >
              {/* Escudo SVG Principal */}
              <div className="relative flex items-center justify-center shrink-0">
                <div
                  className={`animate-crest-glow transition-transform ${
                    isMobileLandscape
                      ? 'w-20 h-20 [@media(min-height:400px)]:w-24 [@media(min-height:400px)]:h-24'
                      : 'w-20 h-20 [@media(min-height:740px)]:w-24 [@media(min-height:740px)]:h-24 sm:w-28 sm:h-28 lg:w-[clamp(96px,13.5dvh,190px)] lg:h-[clamp(96px,13.5dvh,190px)]'
                  }`}
                >
                  <RogueFutCrest className="w-full h-full" />
                </div>
              </div>

            {/* Tipografía Arcade ROGUEFUT */}
            <div className={`text-center max-w-full ${isMobileLandscape ? 'mt-1' : 'mt-1 sm:mt-2 lg:mt-[clamp(2px,0.4dvh,6px)]'}`}>
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/12 border border-white/20 ${
                  isMobileLandscape
                    ? 'text-[11px]'
                    : 'text-[9px] sm:text-xs lg:text-[clamp(10.5px,1.25dvh,12.5px)]'
                } font-mono-tabular font-bold tracking-wide sm:tracking-widest text-[#00f0ff] uppercase max-w-full`}
              >
                <Sparkles className="w-3 h-3 text-[#ffd700] shrink-0" />
                <span className="truncate">{t('menu.header.badge')}</span>
              </div>
              <h1
                className={`relative inline-block font-display font-black tracking-wider leading-none mt-1 drop-shadow-[0_8px_16px_rgba(0,0,0,0.58)] drop-shadow-[0_0_14px_rgba(250,204,21,0.32)] ${
                  isMobileLandscape
                    ? 'text-4xl [@media(min-height:400px)]:text-[44px]'
                    : 'text-4xl [@media(min-height:740px)]:text-[42px] sm:text-5xl lg:text-[clamp(2.45rem,5dvh,4.25rem)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="absolute left-[2px] top-[3px] text-[#041b0f] select-none"
                  style={{ WebkitTextStroke: '3px #052e16' }}
                >
                  ROGUEFUT
                </span>
                <span className="relative text-transparent bg-clip-text bg-gradient-to-b from-[#fffbeb] via-[#ffd700] to-[#ca8a04]">
                  ROGUEFUT
                </span>
              </h1>
              <p
                className={`font-mono-tabular ${
                  isMobileLandscape
                    ? 'text-[11px]'
                    : 'text-[10px] sm:text-xs lg:text-[clamp(10.5px,1.25dvh,12.5px)]'
                } font-bold text-slate-100 tracking-wide mt-0.5`}
              >
                {t('menu.header.subtitle')}
              </p>
            </div>
          </header>

          {/* SECCIÓN CENTRAL: PILA DE ACCIONES PRIMARIAS */}
          <main
            className={`relative z-10 w-full flex flex-col ${
              isMobileLandscape
                ? 'col-start-2 row-start-1 h-full min-h-0 justify-center gap-1.5 overflow-y-auto no-scrollbar px-1 py-0.5'
                : 'max-w-sm sm:max-w-md lg:max-w-none mx-auto my-auto md:my-0 px-3 sm:px-4 lg:px-0 lg:mt-[clamp(6px,1.5dvh,24px)] py-1.5 sm:py-2 lg:py-0 gap-2.5 [@media(min-height:740px)]:gap-3.5 sm:gap-3 lg:gap-[clamp(8px,1.1dvh,14px)] shrink-0'
            }`}
          >
            {/* Aviso de partida anterior incompatible / obsoleta */}
            {hasObsoleteSavedRun && !hasSavedRun && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-2xl border border-amber-400/50 bg-[#1a1305]/90 px-3 py-2 sm:px-3.5 sm:py-3 shadow-[0_6px_18px_rgba(0,0,0,0.45)] space-y-1.5"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className="w-4 h-4 text-amber-300 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p className="text-[11px] sm:text-xs text-amber-100 leading-snug">
                    {OBSOLETE_SAVED_RUN_MESSAGES[activeLang]}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onNewRun}
                    className="arcade-btn-emerald flex-1 min-h-[40px] px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
                  >
                    {t('menu.obsoleteRun.newCareer')}
                  </button>
                  <button
                    type="button"
                    onClick={onDismissObsoleteSavedRun}
                    className="arcade-btn-slate min-h-[40px] px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
                  >
                    {t('menu.obsoleteRun.dismiss')}
                  </button>
                </div>
              </div>
            )}

            {/* BOTÓN 1: CONTINUAR RUN (si existe) o NUEVA CARRERA */}
            {hasSavedRun ? (
              <div className={`flex flex-col ${isMobileLandscape ? 'gap-1.5' : 'gap-1.5 [@media(min-height:740px)]:gap-2'}`}>
                <button
                  type="button"
                  data-tutorial="menu-career"
                  onClick={onContinueRun}
                  className={`arcade-btn-emerald w-full ${
                    isMobileLandscape
                      ? 'min-h-[46px] py-1.5 px-3.5'
                      : 'py-2.5 sm:py-3.5 lg:py-[clamp(9px,1.3vh,15px)] px-3.5 sm:px-5'
                  } rounded-2xl flex items-center justify-between gap-2 shadow-[0_8px_20px_rgba(16,185,129,0.35)] cursor-pointer group`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 text-left min-w-0">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                      <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current text-[#052e16]" />
                    </div>
                    <div className="min-w-0">
                      <div
                        className={`font-display ${
                          isMobileLandscape
                            ? 'text-lg'
                            : 'text-lg sm:text-2xl lg:text-[clamp(1.2rem,2.1vh,1.5rem)]'
                        } font-black tracking-wide leading-tight text-[#052e16] truncate`}
                      >
                        {t('menu.continue.title')}
                      </div>
                      <div
                        className={`${
                          isMobileLandscape ? 'text-[11px]' : 'text-[10px] sm:text-[11px]'
                        } font-mono-tabular font-bold text-[#064e3b] truncate`}
                      >
                        {savedRun || savedRunSummary
                          ? continueButtonSubtitle
                          : t('menu.continue.fallbackSubtitle')}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-lg bg-[#052e16] text-[#34d399] font-mono-tabular ${
                      isMobileLandscape ? 'text-[11px]' : 'text-[9px] sm:text-[10px]'
                    } font-black uppercase shrink-0`}
                  >
                    {t('menu.continue.badge')}
                  </span>
                </button>

                {/* Botón secundario para empezar de cero (abre confirmación) */}
                <button
                  type="button"
                  onClick={() => setConfirmRestartOpen(true)}
                  className={`tablet-touch-target w-full ${
                    isMobileLandscape ? 'min-h-[40px] py-1' : 'min-h-[36px] sm:min-h-[40px] py-1.5'
                  } px-3 rounded-xl border border-white/15 bg-black/35 hover:bg-rose-950/45 hover:border-rose-400/45 text-center text-[11px] sm:text-xs font-mono-tabular font-bold text-slate-200 hover:text-rose-200 transition-colors cursor-pointer flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]`}
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('menu.continue.restart')}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-tutorial="menu-career"
                onClick={onNewRun}
                className={`arcade-btn-emerald w-full ${
                  isMobileLandscape
                    ? 'min-h-[48px] py-2 px-3.5'
                    : 'py-3 sm:py-4 lg:py-[clamp(11px,1.6vh,18px)] px-3.5 sm:px-5'
                } rounded-2xl flex items-center justify-between gap-2 shadow-[0_8px_20px_rgba(16,185,129,0.35)] cursor-pointer group`}
              >
                <div className="flex items-center gap-2.5 sm:gap-3 text-left min-w-0">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current text-[#052e16]" />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`font-display ${
                        isMobileLandscape
                          ? 'text-xl'
                          : 'text-lg sm:text-2xl lg:text-[clamp(1.2rem,2.1vh,1.5rem)]'
                      } font-black tracking-wide leading-tight text-[#052e16] whitespace-normal break-words`}
                    >
                      {t('menu.newRun.title')}
                    </div>
                    <div
                      className={`${
                        isMobileLandscape ? 'text-[11px]' : 'text-[10px] sm:text-[11px]'
                      } font-mono-tabular font-bold text-[#064e3b] whitespace-normal leading-snug`}
                    >
                      {t('menu.newRun.subtitle')}
                    </div>
                  </div>
                </div>

                <span className="font-display text-xl font-black text-[#052e16] shrink-0">&rarr;</span>
              </button>
            )}

            {/* BOTÓN 2: RETO DIARIO (3 filas compactas ~90-100px en móvil, proporcional en tablet/PC) */}
            <button
              type="button"
              data-tutorial="menu-daily"
              onClick={onDailyChallenge}
              className={`gpu-layer relative w-full text-left ${
                isMobileLandscape ? 'px-3 py-1.5 gap-1' : 'px-3.5 py-2 sm:px-4 sm:py-2.5 gap-1 sm:gap-1.5'
              } rounded-2xl border-2 border-[#818cf8] bg-gradient-to-r from-[#312e81] via-[#1e1b4b] to-[#0f172a] text-indigo-100 shadow-[0_6px_16px_rgba(49,46,129,0.4)] flex flex-col cursor-pointer hover:border-[#a5b4fc] hover:-translate-y-px transition-[transform,opacity] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]`}
            >
              {/* Fila a): RETO DIARIO + 1 intento/día + racha 🔥 a la izquierda y JUGAR/LISTO a la derecha */}
              <div className="flex items-start sm:items-center justify-between gap-2 w-full min-w-0">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Calendar
                      className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-[#a5b4fc] shrink-0"
                      aria-hidden="true"
                    />
                    <span
                      className={`font-display ${
                        isMobileLandscape
                          ? 'text-base'
                          : 'text-[15px] min-[380px]:text-[17px] sm:text-xl'
                      } font-black tracking-wide leading-none text-white whitespace-nowrap`}
                    >
                      {t('menu.daily.title')}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded bg-[#00f0ff] text-slate-950 ${
                        isMobileLandscape ? 'text-[11px]' : 'text-[10px]'
                      } font-mono-tabular font-black leading-none shrink-0 whitespace-nowrap`}
                    >
                      {t('menu.daily.attemptBadge')}
                    </span>
                    {dailyStreakSlot ? (
                      <span
                        data-streak-slot="daily-card"
                        className="inline-flex items-center shrink-0"
                      >
                        {dailyStreakSlot}
                      </span>
                    ) : null}
                  </span>
                </div>

                <div className="shrink-0">
                  {dailyLockoutRecord ? (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-lg bg-[#34d399] text-slate-950 font-mono-tabular ${
                        isMobileLandscape ? 'text-[11px]' : 'text-[10px] sm:text-[11px]'
                      } font-black leading-tight whitespace-nowrap`}
                    >
                      {t('menu.daily.doneCta')}
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-lg bg-indigo-500/45 text-indigo-50 border border-indigo-300/45 font-mono-tabular ${
                        isMobileLandscape ? 'text-[11px]' : 'text-[10px] sm:text-[11px]'
                      } font-extrabold leading-tight whitespace-nowrap`}
                    >
                      {t('menu.daily.playCta')}
                    </span>
                  )}
                </div>
              </div>

              {/* Fila b): insignia ominosa del mutador + fecha UTC + cuenta atrás a 00:00 UTC (hora local) */}
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 min-w-0 w-full">
                <div className="flex items-center gap-1.5 min-w-0">
                  <DailyMutatorBadge
                    modifierId={dailyMeta.modifierId}
                    lang={activeLang}
                    size="sm"
                  />
                  <span className="font-mono-tabular text-[11px] font-semibold text-indigo-200/80 shrink-0 whitespace-nowrap">
                    {formattedDailyDate}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 font-mono-tabular tabular-nums text-[11px] font-bold text-[#00f0ff] shrink-0 whitespace-nowrap">
                  <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>
                    {t('menu.daily.nextIn')} {countdownHms} (
                    {nextLocalTimeStr} {t('menu.daily.localSuffix')})
                  </span>
                </span>
              </div>

              {/* Fila c): descripción completa con salto natural */}
              <p
                className={`text-[12px] ${
                  isMobileLandscape
                    ? 'line-clamp-1 leading-tight'
                    : 'sm:text-[12.5px] lg:text-[13px] leading-[1.26] whitespace-normal'
                } font-medium text-indigo-100/95`}
              >
                {dailyModifierText.description}
              </p>
            </button>

            {/* BOTÓN 3: RANKINGS */}
            <button
              type="button"
              onClick={onOpenRankings}
              className={`arcade-btn-gold w-full ${
                isMobileLandscape
                  ? 'min-h-[46px] py-1.5 px-3.5'
                  : 'py-2.5 sm:py-3.5 lg:py-[clamp(10px,1.45vh,16px)] px-3.5 sm:px-5'
              } rounded-2xl flex items-center justify-between gap-2 shadow-[0_6px_16px_rgba(234,179,8,0.3)] cursor-pointer group`}
            >
              <div className="flex items-center gap-2.5 sm:gap-3 text-left min-w-0">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-[#422006]" />
                </div>
                <div className="min-w-0">
                  <div
                    className={`font-display ${
                      isMobileLandscape
                        ? 'text-lg'
                        : 'text-lg sm:text-2xl lg:text-[clamp(1.2rem,2.1vh,1.5rem)]'
                    } font-black tracking-wide leading-tight text-[#422006] truncate`}
                  >
                    {t('menu.rankings.title')}
                  </div>
                  <div
                    className={`${
                      isMobileLandscape ? 'text-[11px]' : 'text-[10px] sm:text-[11px]'
                    } font-mono-tabular font-bold text-[#713f12] truncate`}
                  >
                    {t('menu.rankings.subtitle')}
                  </div>
                </div>
              </div>

              <span className="font-display text-xl font-black text-[#422006] shrink-0">&rarr;</span>
            </button>
          </main>
          </div>

          {/* SECCIÓN INFERIOR: BARRA DE HERRAMIENTAS COMPACTA */}
          <footer
            className={`relative z-10 w-full shrink-0 ${
              isMobileLandscape
                ? 'col-span-2 row-start-2 max-w-[540px] mx-auto px-1 pb-0 pt-0'
                : 'max-w-sm sm:max-w-md lg:max-w-none mx-auto px-3 sm:px-4 lg:px-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4 lg:pb-0 pt-1.5 [@media(min-height:740px)]:pt-2 lg:pt-0'
            }`}
          >
            <div
              data-tutorial="menu-footer"
              className={`${
                isMobileLandscape ? 'p-1' : 'p-1.5'
              } rounded-2xl bg-black/65 border border-white/20 backdrop-blur-md flex items-center justify-between gap-1.5`}
            >
              {/* Álbum del Míster */}
              <button
                type="button"
                onClick={onOpenAlbum}
                className={`tablet-touch-target flex-1 min-w-0 ${
                  isMobileLandscape ? 'min-h-[40px] py-1.5 flex-row gap-1.5' : 'py-2 flex-col sm:flex-row gap-1 sm:gap-1.5'
                } px-1.5 sm:px-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 flex items-center justify-center transition-colors cursor-pointer`}
              >
                <BookOpen className="w-4 h-4 text-[#ffd700] shrink-0" />
                <span className={`${isMobileLandscape ? 'text-xs' : 'text-[11px]'} font-display font-bold truncate`}>
                  {t('menu.footer.album')}
                </span>
              </button>

              {/* Perfil del Míster */}
              {onOpenOwnProfile && (
                <button
                  type="button"
                  onClick={onOpenOwnProfile}
                  className={`tablet-touch-target flex-1 min-w-0 ${
                    isMobileLandscape ? 'min-h-[40px] py-1.5 flex-row gap-1.5' : 'py-2 flex-col sm:flex-row gap-1 sm:gap-1.5'
                  } px-1.5 sm:px-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]`}
                >
                  <User className="w-4 h-4 text-[#34d399] shrink-0" aria-hidden="true" />
                  <span className={`${isMobileLandscape ? 'text-xs' : 'text-[11px]'} font-display font-bold truncate`}>
                    {t('menu.footer.profile')}
                  </span>
                </button>
              )}

              {/* Jukebox / Audio */}
              <button
                type="button"
                onClick={onToggleSound}
                className={`tablet-touch-target flex-1 min-w-0 ${
                  isMobileLandscape ? 'min-h-[40px] py-1.5 flex-row gap-1.5' : 'py-2 flex-col sm:flex-row gap-1 sm:gap-1.5'
                } px-1.5 sm:px-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 flex items-center justify-center transition-colors cursor-pointer`}
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#00f0ff] shrink-0" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-500 shrink-0" />
                )}
                <span className={`${isMobileLandscape ? 'text-xs' : 'text-[11px]'} font-display font-bold truncate`}>
                  {soundEnabled ? t('menu.footer.audioOn') : t('menu.footer.audioOff')}
                </span>
              </button>

              {/* Ajustes / Reset Data */}
              <button
                type="button"
                onClick={onOpenSettings}
                className={`tablet-touch-target flex-1 min-w-0 ${
                  isMobileLandscape ? 'min-h-[40px] py-1.5 flex-row gap-1.5' : 'py-2 flex-col sm:flex-row gap-1 sm:gap-1.5'
                } px-1.5 sm:px-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 flex items-center justify-center transition-colors cursor-pointer`}
              >
                <Settings className="w-4 h-4 text-slate-300 shrink-0" />
                <span className={`${isMobileLandscape ? 'text-xs' : 'text-[11px]'} font-display font-bold truncate`}>
                  {t('menu.footer.settings')}
                </span>
              </button>
            </div>

            {!isMobileLandscape && (canInstall || isIosSafari) && (
              <div className="mt-1.5 flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (canInstall) {
                      void promptInstall();
                    } else if (isIosSafari) {
                      setIosGuideOpen((prev) => !prev);
                    }
                  }}
                  className="tablet-touch-target inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/75 hover:bg-emerald-900/80 border border-[#34d399]/35 text-[11px] font-display font-bold text-emerald-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
                >
                  <Download className="w-3.5 h-3.5 text-[#34d399] shrink-0" aria-hidden="true" />
                  <span>{t('pwa.install.cta')}</span>
                </button>
                {isIosSafari && iosGuideOpen && (
                  <div
                    role="note"
                    className="w-full px-3 py-2 rounded-xl bg-black/75 border border-[#ffd700]/35 text-[11px] text-emerald-100 flex items-center justify-center gap-1.5 text-center leading-snug"
                  >
                    <Share className="w-3.5 h-3.5 text-[#ffd700] shrink-0" aria-hidden="true" />
                    <span>{t('pwa.install.iosHint')}</span>
                  </div>
                )}
              </div>
            )}
          </footer>
        </div>

        {/* COLUMNA DERECHA (PC >= 1024px): TOP DEL RETO DIARIO + ABANICO 3D CENTRADO */}
        <aside
          aria-label={t('menu.asideRightAria')}
          className="hidden lg:flex flex-col justify-center gap-[clamp(14px,2.8dvh,52px)] min-w-0 max-h-full overflow-y-auto no-scrollbar pc-scroll-pane-fallback"
        >
          <section className="menu-side-panel shrink-0 rounded-2xl border border-[#818cf8]/20 hover:border-[#818cf8]/38 bg-[#041b0f]/55 backdrop-blur-sm shadow-[0_6px_18px_rgba(0,0,0,0.22)] p-[clamp(12px,1.3vw,20px)] flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-[clamp(1.1rem,1.4vw,1.3rem)] font-extrabold tracking-wide text-[#c7d2fe] uppercase">
                {t('menu.dailyTop.title')}
              </h2>
              <span className="font-mono-tabular text-[12px] lg:text-[13px] font-semibold text-slate-200 shrink-0">
                {formattedDailyDate}
              </span>
            </div>

            {dailyTopLoading ? (
              <div
                role="status"
                aria-live="polite"
                className="py-2 flex flex-col gap-2"
              >
                <div className="flex items-center gap-2 text-[12px] font-mono-tabular font-semibold text-indigo-200/85">
                  <span
                    className="inline-block w-2 h-2 rounded-full bg-[#818cf8] animate-pulse shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t('menu.dailyTop.loading')}</span>
                </div>
                <div className="space-y-1.5" aria-hidden="true">
                  <div className="h-7 rounded-lg bg-white/[0.06] animate-pulse" />
                  <div className="h-7 rounded-lg bg-white/[0.05] animate-pulse" />
                </div>
              </div>
            ) : dailyTopEntries.length > 0 ? (
              <div className="divide-y divide-white/15">
                {dailyTopEntries.map((entry) => {
                  const rowContent = (
                    <>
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
                                {t('menu.dailyTop.youBadge')}
                              </span>
                            )}
                          </div>
                          <div className="font-mono-tabular tabular-nums text-[12px] font-medium text-slate-200 truncate">
                            {t('menu.dailyTop.stats', {
                              wins: formatNumber(entry.matchesWon),
                              div:
                                entry.divisionReached >= 5
                                  ? t('divisions.infiniteTier', {
                                      season: entry.divisionReached - 4,
                                    })
                                  : t(
                                      `divisions.tier${Math.max(1, Math.min(4, entry.divisionReached))}` as
                                        | 'divisions.tier1'
                                        | 'divisions.tier2'
                                        | 'divisions.tier3'
                                        | 'divisions.tier4'
                                    ),
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 font-mono-tabular tabular-nums">
                        <span className="text-[13px] lg:text-[clamp(13px,1vw,15px)] font-black text-[#ffd700]">
                          {formatNumber(Math.round(entry.totalScore))}
                        </span>
                      </div>
                    </>
                  );

                  if (onSelectManagerProfile) {
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() =>
                          onSelectManagerProfile({
                            userId: entry.userId,
                            managerName: entry.managerName,
                            country: entry.country,
                            countryFlag: entry.countryFlag,
                            isCurrentUser: entry.isCurrentUser,
                          })
                        }
                        aria-label={t('menu.dailyTop.viewProfileAria', {
                          name: entry.managerName,
                        })}
                        className="w-full text-left py-1.5 first:pt-1 last:pb-1 px-1.5 -mx-1.5 rounded-lg hover:bg-white/[0.06] transition-colors flex items-center justify-between gap-2 min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
                      >
                        {rowContent}
                      </button>
                    );
                  }

                  return (
                    <div
                      key={entry.id}
                      className="py-1.5 first:pt-1 last:pb-1 flex items-center justify-between gap-2 min-w-0"
                    >
                      {rowContent}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="py-2 text-[13px] text-slate-200">
                {t('menu.dailyTop.empty')}
              </p>
            )}

            <div className="flex justify-end pt-1.5 border-t border-white/15">
              <button
                type="button"
                onClick={onOpenRankings}
                className="tablet-touch-target inline-flex items-center gap-1 text-[13px] font-display font-bold text-[#c7d2fe] hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] rounded px-1.5 py-0.5"
              >
                <span>{t('menu.dailyTop.viewAll')}</span>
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
                          ? lang === 'en'
                            ? 'PROSP'
                            : 'PROM'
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
          className="fixed inset-0 z-50 flex items-center justify-center overlay-safe-padding p-4 bg-black/80 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setConfirmRestartOpen(false);
            }
          }}
        >
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-3xl border-2 border-amber-400/45 bg-gradient-to-b from-[#0b3d22] via-[#072916] to-[#041a0d] p-5 shadow-[0_20px_50px_rgba(0,0,0,0.85)] space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="confirm-restart-title"
                  className="font-display text-lg font-extrabold text-white leading-snug"
                >
                  {t('menu.restartModal.title')}
                </h2>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {t('menu.restartModal.description')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmRestartOpen(false)}
                className="arcade-btn-slate flex-1 min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmRestartOpen(false);
                  onNewRun();
                }}
                className="arcade-btn-crimson flex-1 min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
              >
                {t('common.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
