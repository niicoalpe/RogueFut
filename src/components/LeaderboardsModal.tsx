import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Globe,
  LocateFixed,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';
import { getDailyDateKeyUtc, resolveRivalTheme } from '../core';
import { RivalElementalArchetype, RivalTheme } from '../core/rivalThemes';
import {
  backend,
  COUNTRY_PRESETS,
  getLocalProfileSnapshot,
  getLocalRankingsSnapshot,
  LeaderboardEntry,
  PlayerProfile,
  RankingScope,
  RankingsResponse,
} from '../services/backend';
import { usePrefersReducedMotion } from './DefeatScreen';
import {
  ManagerProfileModal,
  ManagerProfilePreview,
} from './ManagerProfileModal';
import { RivalCrest } from './RivalCrest';

export type LeaderboardsLang = 'es' | 'en';

interface LeaderboardsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: RankingScope;
  lang?: LeaderboardsLang;
  hasSavedCareerRun?: boolean;
  onPlayCareer?: () => void;
  onPlayDaily?: () => void;
  onSelectPlayer?: (target: ManagerProfilePreview) => void;
  isNestedModalOpen?: boolean;
}

const ARCHETYPES: readonly RivalElementalArchetype[] = [
  'FIRE',
  'LIGHTNING',
  'MUD',
  'GOLD',
  'OCEAN',
  'WALL',
];

const LEADERBOARDS_TEXTS = {
  es: {
    eyebrow: 'Salón de la Fama · RogueFut',
    title: 'RANKINGS',
    closeAria: 'Cerrar rankings',
    closeBtn: 'Cerrar',
    tabsAria: 'Ámbitos de clasificación',
    tabs: {
      DAILY: 'RETO DIARIO',
      MUNDIAL: 'MUNDIAL',
      NACIONAL: 'NACIONAL',
    },
    dailyTag: 'Reto del Día · UTC',
    dailySeed: (countFmt: string, count: number) =>
      `Semilla sincronizada · ${countFmt} ${count === 1 ? 'jugador' : 'jugadores'}`,
    globalSubtitle: 'Salón de la Fama · Modo Carrera e Infinito',
    nationalSubtitle: (countryName: string, countryCode: string) =>
      `Clasificación Nacional · ${countryName} (${countryCode})`,
    careerOrderHint: (countFmt: string, count: number) =>
      `Mejor run por jugador · ${countFmt} ${count === 1 ? 'jugador' : 'jugadores'}`,
    cols: {
      rank: 'Puesto',
      club: 'Club',
      manager: 'Míster',
      matches: 'Partidos',
      score: 'Peligro',
      verified: 'Verif.',
      verifiedTooltip: 'Verificación SHA-256',
    },
    youTag: '(Tú)',
    scoreUnit: 'Peligro',
    verifiedRow: 'Run verificada con SHA-256',
    unverifiedRow: 'Sin verificar',
    verifiedAria: 'Verificado',
    unverifiedAria: 'Sin verificar',
    victorySingular: 'Victoria',
    victoryPlural: 'Victorias',
    infiniteStage: (season: number) => `Élite Infinita · Temp. ${season}`,
    divisionLabels: {
      1: '3ª División · Liga del Barro',
      2: '2ª División · Copa de Cemento',
      3: '1ª División · Superliga de Plata',
      4: 'División de Élite · Olimpo Continental',
    } as Record<number, string>,
    loadingList: 'Cargando clasificación...',
    emptyTitle: 'Aún no hay marcas registradas',
    emptySubtitle: 'Completa una run verificada para aparecer en esta tabla.',
    offlineBanner: 'Sin conexión con el servidor. Mostrando marcas guardadas en este dispositivo.',
    errorLoad: 'No se pudieron cargar las clasificaciones.',
    retryBtn: 'Reintentar',
    yourPositionTitle: (rankFmt: string, totalFmt: string, total: number) =>
      `TU POSICIÓN · #${rankFmt} de ${totalFmt} ${total === 1 ? 'jugador' : 'jugadores'}`,
    yourPositionHeader: 'TU POSICIÓN',
    offlineBadge: 'sin conexión',
    locateInList: 'Ver en lista',
    locateAria: 'Desplazar la lista hasta tu posición',
    countryFilterLabel: (flag: string, name: string, code: string) =>
      `Filtro país: ${flag} ${name} (${code})`,
    noMarkMessage: 'Aún no tienes marca en este ranking',
    noMarkOfflineHint: 'Sin conexión · No hay marca local guardada para este ámbito',
    playBtn: 'Jugar',
    startFreshBtn: 'Empezar de cero',
    viewProfileAria: (name: string) => `Ver perfil público de ${name}`,
  },
  en: {
    eyebrow: 'Hall of Fame · RogueFut',
    title: 'RANKINGS',
    closeAria: 'Close rankings',
    closeBtn: 'Close',
    tabsAria: 'Leaderboard scopes',
    tabs: {
      DAILY: 'DAILY CHALLENGE',
      MUNDIAL: 'GLOBAL',
      NACIONAL: 'NATIONAL',
    },
    dailyTag: 'Daily Challenge · UTC',
    dailySeed: (countFmt: string, count: number) =>
      `Synced seed · ${countFmt} ${count === 1 ? 'player' : 'players'}`,
    globalSubtitle: 'Hall of Fame · Career & Infinite Mode',
    nationalSubtitle: (countryName: string, countryCode: string) =>
      `National Ranking · ${countryName} (${countryCode})`,
    careerOrderHint: (countFmt: string, count: number) =>
      `Best run per player · ${countFmt} ${count === 1 ? 'player' : 'players'}`,
    cols: {
      rank: 'Rank',
      club: 'Club',
      manager: 'Manager',
      matches: 'Matches',
      score: 'Danger',
      verified: 'Verif.',
      verifiedTooltip: 'SHA-256 verification',
    },
    youTag: '(You)',
    scoreUnit: 'Danger',
    verifiedRow: 'SHA-256 verified run',
    unverifiedRow: 'Unverified',
    verifiedAria: 'Verified',
    unverifiedAria: 'Unverified',
    victorySingular: 'Win',
    victoryPlural: 'Wins',
    infiniteStage: (season: number) => `Infinite Elite · Season ${season}`,
    divisionLabels: {
      1: '3rd Division · Mud League',
      2: '2nd Division · Cement Cup',
      3: '1st Division · Silver Superleague',
      4: 'Elite Division · Continental Olympus',
    } as Record<number, string>,
    loadingList: 'Loading leaderboard...',
    emptyTitle: 'No scores recorded yet',
    emptySubtitle: 'Complete a verified run to appear on this leaderboard.',
    offlineBanner: 'Offline mode. Showing scores saved on this device.',
    errorLoad: 'Could not load leaderboards.',
    retryBtn: 'Retry',
    yourPositionTitle: (rankFmt: string, totalFmt: string, total: number) =>
      `YOUR POSITION · #${rankFmt} of ${totalFmt} ${total === 1 ? 'player' : 'players'}`,
    yourPositionHeader: 'YOUR POSITION',
    offlineBadge: 'offline',
    locateInList: 'Jump to row',
    locateAria: 'Scroll leaderboard to your row',
    countryFilterLabel: (flag: string, name: string, code: string) =>
      `Country filter: ${flag} ${name} (${code})`,
    noMarkMessage: "You don't have a score in this ranking yet",
    noMarkOfflineHint: 'Offline · No local score saved for this ranking',
    playBtn: 'Play',
    startFreshBtn: 'Start fresh',
    viewProfileAria: (name: string) => `View public profile of ${name}`,
  },
} as const;

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function resolveManagerCrestTheme(entry: LeaderboardEntry): RivalTheme {
  const seedKey = `${entry.userId || entry.id}:${entry.managerName}`;
  const hash = hashString(seedKey);
  const archetypeHint = ARCHETYPES[hash % ARCHETYPES.length];
  return resolveRivalTheme({
    rivalName: entry.managerName,
    division: entry.divisionReached,
    matchNumber: (hash % 4) + 1,
    bossModifier: 'NONE',
    archetypeHint,
  });
}

function formatNumberLocale(value: number, lang: LeaderboardsLang): string {
  const locale = lang === 'en' ? 'en-US' : 'es-ES';
  return Math.round(Math.max(0, value)).toLocaleString(locale);
}

function formatVictories(count: number, lang: LeaderboardsLang): string {
  const safe = Math.max(0, Math.round(count));
  const t = LEADERBOARDS_TEXTS[lang];
  return `${formatNumberLocale(safe, lang)} ${
    safe === 1 ? t.victorySingular : t.victoryPlural
  }`;
}

function formatDivisionStage(entry: LeaderboardEntry, lang: LeaderboardsLang): string {
  const t = LEADERBOARDS_TEXTS[lang];
  if (entry.divisionReached >= 5) {
    const season = entry.divisionReached - 4;
    return t.infiniteStage(season);
  }
  return t.divisionLabels[entry.divisionReached] ?? entry.divisionLabel;
}

function resolveCountryName(countryCode: string, lang: LeaderboardsLang): string {
  if (lang === 'en') {
    try {
      if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
        const display = new Intl.DisplayNames(['en'], { type: 'region' });
        const resolved = display.of(countryCode);
        if (resolved) return resolved;
      }
    } catch {
      // Fallback below
    }
  } else {
    const preset = COUNTRY_PRESETS.find((c) => c.code === countryCode);
    if (preset) return preset.name;
    try {
      if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
        const display = new Intl.DisplayNames(['es'], { type: 'region' });
        const resolved = display.of(countryCode);
        if (resolved) return resolved;
      }
    } catch {
      // Fallback below
    }
  }
  return COUNTRY_PRESETS.find((c) => c.code === countryCode)?.name ?? countryCode;
}

function getRankDisplay(
  rank: number,
  lang: LeaderboardsLang
): { medal: string | null; label: string } {
  const formatted = `#${formatNumberLocale(rank, lang)}`;
  if (rank === 1) return { medal: '🥇', label: formatted };
  if (rank === 2) return { medal: '🥈', label: formatted };
  if (rank === 3) return { medal: '🥉', label: formatted };
  return { medal: null, label: formatted };
}

interface LeaderboardRowProps {
  entry: LeaderboardEntry;
  scope: RankingScope;
  rowIndex: number;
  lang: LeaderboardsLang;
  onSelect?: (target: ManagerProfilePreview) => void;
}

const LeaderboardRow: React.FC<LeaderboardRowProps> = React.memo(
  ({ entry, scope, rowIndex, lang, onSelect }) => {
    const t = LEADERBOARDS_TEXTS[lang];
    const theme = useMemo(() => resolveManagerCrestTheme(entry), [entry]);
    const { medal, label } = getRankDisplay(entry.rank, lang);
    const isBossCrest = entry.divisionReached >= 4 || entry.hasContinentalTrophy;
    const isTopThree = entry.rank <= 3;

    const rowStyle = entry.isCurrentUser
      ? 'bg-emerald-950/75 border-[#00f0ff]/80 shadow-[0_0_16px_rgba(0,240,255,0.16)]'
      : isTopThree
      ? 'bg-black/50 border-[#ffd700]/30'
      : 'bg-black/35 border-white/10';

    const rankBadgeStyle =
      entry.rank === 1
        ? 'bg-[#ffd700]/20 text-[#fde047] border-[#ffd700]/60'
        : entry.rank === 2
        ? 'bg-slate-200/15 text-slate-100 border-slate-300/50'
        : entry.rank === 3
        ? 'bg-amber-600/20 text-amber-300 border-amber-500/50'
        : 'bg-white/5 text-slate-300 border-white/10';

    const divisionText = formatDivisionStage(entry, lang);
    const victoriesText = formatVictories(entry.matchesWon, lang);
    const scoreText = formatNumberLocale(entry.totalScore, lang);

    return (
      <button
        type="button"
        onClick={() =>
          onSelect?.({
            userId: entry.userId,
            managerName: entry.managerName,
            country: entry.country,
            countryFlag: entry.countryFlag,
            isCurrentUser: entry.isCurrentUser,
          })
        }
        aria-label={t.viewProfileAria(entry.managerName)}
        data-current-user={entry.isCurrentUser ? 'true' : undefined}
        className={`w-full text-left rounded-xl border px-2.5 py-2 sm:px-3.5 sm:py-2.5 transition-colors cursor-pointer hover:border-[#00f0ff]/65 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${rowStyle}`}
      >
        {/* Vista Móvil Vertical (< sm): 100% contenida sin desborde horizontal */}
        <div className="flex sm:hidden items-center gap-2 min-w-0">
          <div
            className={`min-w-[42px] h-8 px-1 rounded-lg border flex items-center justify-center gap-0.5 font-mono-tabular text-[11px] font-black shrink-0 tabular-nums ${rankBadgeStyle}`}
          >
            {medal && <span aria-hidden="true">{medal}</span>}
            <span>{label}</span>
          </div>

          <div className="shrink-0 flex items-center justify-center">
            <RivalCrest
              theme={theme}
              isBoss={isBossCrest}
              size={24}
              idPrefix={`lb-mob-${scope}-${rowIndex}`}
            />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[13px] font-display font-bold text-white truncate">
                {entry.managerName}
              </span>
              <span className="text-xs shrink-0" title={entry.country}>
                {entry.countryFlag}
              </span>
              {entry.isCurrentUser && (
                <span className="text-[10px] mland:text-[11px] font-mono-tabular font-black text-[#00f0ff] shrink-0">
                  {t.youTag}
                </span>
              )}
            </div>
            <div className="text-[10px] mland:text-[11px] font-mono-tabular text-slate-300/85 truncate">
              {scope === 'DAILY'
                ? `${victoriesText} · ${divisionText}`
                : `${divisionText} · ${victoriesText}`}
            </div>
          </div>

          <div className="text-right shrink-0 flex items-center gap-1.5">
            <div className="font-mono-tabular tabular-nums">
              <div className="text-xs font-black text-[#ffd700] leading-tight">
                {scoreText}
              </div>
              <div className="text-[9px] mland:text-[11px] text-slate-400 leading-tight">{t.scoreUnit}</div>
            </div>
            <span
              className="text-xs shrink-0 w-4 text-center"
              title={entry.verified ? t.verifiedRow : t.unverifiedRow}
              aria-label={entry.verified ? t.verifiedAria : t.unverifiedAria}
            >
              {entry.verified ? '✅' : '—'}
            </span>
          </div>
        </div>

        {/* Vista Escritorio / Tablet (>= sm): Columnas alineadas */}
        <div className="hidden sm:grid sm:grid-cols-[64px_34px_minmax(0,1.3fr)_minmax(0,1fr)_96px_32px] items-center gap-2.5 min-w-0">
          {/* Puesto */}
          <div
            className={`h-8 px-1.5 rounded-lg border flex items-center justify-center gap-1 font-mono-tabular text-xs font-black tabular-nums ${rankBadgeStyle}`}
          >
            {medal && <span aria-hidden="true">{medal}</span>}
            <span>{label}</span>
          </div>

          {/* Escudo del Club */}
          <div className="flex items-center justify-center">
            <RivalCrest
              theme={theme}
              isBoss={isBossCrest}
              size={28}
              idPrefix={`lb-desk-${scope}-${rowIndex}`}
            />
          </div>

          {/* Míster */}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-display text-base font-bold text-white truncate">
                {entry.managerName}
              </span>
              <span className="text-sm shrink-0" title={entry.country}>
                {entry.countryFlag}
              </span>
              {entry.isCurrentUser && (
                <span className="text-[10px] mland:text-[11px] font-mono-tabular font-black text-[#00f0ff] shrink-0">
                  {t.youTag}
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono-tabular text-emerald-300/85 truncate">
              {divisionText}
            </div>
          </div>

          {/* Partidos ganados */}
          <div className="font-mono-tabular text-xs font-bold text-slate-200 tabular-nums truncate">
            {victoriesText}
          </div>

          {/* Peligro total */}
          <div className="text-right font-mono-tabular tabular-nums">
            <div className="text-sm font-black text-[#ffd700]">{scoreText}</div>
            <div className="text-[10px] mland:text-[11px] text-slate-400">{t.scoreUnit}</div>
          </div>

          {/* Sello de verificación */}
          <div className="flex items-center justify-center">
            <span
              className="text-sm"
              title={entry.verified ? t.verifiedRow : t.unverifiedRow}
              aria-label={entry.verified ? t.verifiedAria : t.unverifiedAria}
            >
              {entry.verified ? '✅' : '—'}
            </span>
          </div>
        </div>
      </button>
    );
  }
);
LeaderboardRow.displayName = 'LeaderboardRow';

const LeaderboardSkeletonRows: React.FC = () => (
  <div className="space-y-1.5" aria-hidden="true">
    {Array.from({ length: 6 }).map((_, idx) => (
      <div
        key={idx}
        className="rounded-xl border border-white/10 bg-black/35 px-3 py-2.5 flex items-center gap-3 animate-pulse"
      >
        <div className="w-11 h-8 rounded-lg bg-white/10 shrink-0" />
        <div className="w-7 h-7 rounded-full bg-white/10 shrink-0" />
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="h-3.5 w-32 max-w-[60%] rounded bg-white/15" />
          <div className="h-2.5 w-24 max-w-[45%] rounded bg-white/10" />
        </div>
        <div className="w-14 h-5 rounded bg-white/10 shrink-0" />
      </div>
    ))}
  </div>
);

export const LeaderboardsModal: React.FC<LeaderboardsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'DAILY',
  lang = 'es',
  hasSavedCareerRun = false,
  onPlayCareer,
  onPlayDaily,
  onSelectPlayer,
  isNestedModalOpen = false,
}) => {
  const t = LEADERBOARDS_TEXTS[lang];
  const reducedMotion = usePrefersReducedMotion();
  const [activeTab, setActiveTab] = useState<RankingScope>(initialTab);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [response, setResponse] = useState<RankingsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [internalProfileTarget, setInternalProfileTarget] =
    useState<ManagerProfilePreview | null>(null);

  const loadSeqRef = useRef(0);
  const userRowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const loadRankings = useCallback(
    async (scope: RankingScope) => {
      const requestId = ++loadSeqRef.current;
      setLoading(true);
      setErrorMsg(null);

      try {
        const loadedProfile = await backend.getProfile();
        const rankings = await backend.getRankings({
          scope,
          countryCode: scope === 'NACIONAL' ? loadedProfile.countryCode : undefined,
          limit: 50,
        });
        if (loadSeqRef.current !== requestId) return;
        setProfile(loadedProfile);
        setResponse(rankings);
        if (rankings.isOfflineFallback) {
          setErrorMsg(rankings.errorMessage ?? t.offlineBanner);
        }
      } catch {
        // Respaldo defensivo adicional si el servicio remoto falla antes de devolver snapshot local
        try {
          const [localProfile, localRankings] = await Promise.all([
            getLocalProfileSnapshot(),
            getLocalRankingsSnapshot({
              scope,
              limit: 50,
            }),
          ]);
          if (loadSeqRef.current !== requestId) return;
          setProfile(localProfile);
          setResponse({
            ...localRankings,
            isOfflineFallback: true,
            errorMessage: t.offlineBanner,
          });
          setErrorMsg(t.offlineBanner);
        } catch {
          if (loadSeqRef.current !== requestId) return;
          setResponse(null);
          setErrorMsg(t.errorLoad);
        }
      } finally {
        if (loadSeqRef.current === requestId) {
          setLoading(false);
        }
      }
    },
    [t.errorLoad, t.offlineBanner]
  );

  useEffect(() => {
    if (!isOpen) return;
    void loadRankings(activeTab);
  }, [isOpen, activeTab, loadRankings]);

  useEffect(() => {
    if (!isOpen) {
      setInternalProfileTarget(null);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isNestedModalOpen && !internalProfileTarget) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, isNestedModalOpen, internalProfileTarget]);

  const handleSelectRow = useCallback(
    (target: ManagerProfilePreview) => {
      if (onSelectPlayer) {
        onSelectPlayer(target);
      } else {
        setInternalProfileTarget(target);
      }
    },
    [onSelectPlayer]
  );

  const handleScrollToUserRow = useCallback(() => {
    if (!userRowRef.current) return;
    userRowRef.current.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'center',
    });
  }, [reducedMotion]);

  if (!isOpen) return null;

  const countryCode = response?.filterCountryCode ?? profile?.countryCode ?? 'ES';
  const countryFlag =
    COUNTRY_PRESETS.find((c) => c.code === countryCode)?.flag ??
    profile?.countryFlag ??
    '🇪🇸';
  const countryName = resolveCountryName(countryCode, lang);
  const dailyDateKey = response?.dailyDateKey ?? getDailyDateKeyUtc();
  const entries = response?.entries ?? [];
  const currentUserEntry = response?.currentUserEntry ?? null;
  const userInDisplayedEntries = Boolean(
    currentUserEntry &&
      entries.some((e) => e.id === currentUserEntry.id || e.isCurrentUser)
  );
  const totalParticipants = response?.totalParticipants ?? entries.length;
  const totalParticipantsFormatted = formatNumberLocale(totalParticipants, lang);
  const isOffline = Boolean(response?.isOfflineFallback || errorMsg);

  const handleEmptyAction = () => {
    if (activeTab === 'DAILY') {
      if (onPlayDaily) {
        onPlayDaily();
      } else {
        onClose();
      }
      return;
    }
    if (onPlayCareer) {
      onPlayCareer();
    } else {
      onClose();
    }
  };

  const emptyActionLabel =
    activeTab !== 'DAILY' && hasSavedCareerRun ? t.startFreshBtn : t.playBtn;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboards-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] overlay-safe-padding sm:p-5 bg-black/85 backdrop-blur-sm animate-fade-in"
    >
      <div className="relative w-full max-w-2xl mland:max-w-[740px] max-h-[92dvh] flex flex-col rounded-2xl sm:rounded-3xl border-2 border-[#ffd700]/70 bg-gradient-to-b from-[#0b3d22] via-[#072916] to-[#041a0d] shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Cabecera */}
        <header className="px-3.5 py-2.5 mland:py-1.5 sm:px-5 sm:py-3.5 border-b border-white/15 bg-black/55 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-b from-[#ffd700] to-[#b45309] text-slate-950 flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] mland:text-[11px] font-mono-tabular font-bold text-[#ffd700] truncate">
                {t.eyebrow}
              </div>
              <h2
                id="leaderboards-title"
                className="font-display text-xl mland:text-lg sm:text-3xl font-extrabold text-white tracking-wide leading-tight truncate"
              >
                {t.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeAria}
            className="w-11 h-11 mland:w-10 mland:h-10 rounded-xl bg-slate-900/85 border border-white/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* Pestañas de Clasificación (3 tabs) */}
        <nav
          data-tutorial="rankings-tabs"
          aria-label={t.tabsAria}
          className="px-2.5 sm:px-4 py-2 mland:py-1.5 bg-black/35 border-b border-white/10 grid grid-cols-3 gap-1.5 sm:gap-2 shrink-0"
        >
          <button
            type="button"
            onClick={() => setActiveTab('DAILY')}
            aria-pressed={activeTab === 'DAILY'}
            className={`min-h-[44px] mland:min-h-[40px] px-1.5 sm:px-3 py-1.5 rounded-xl font-display text-[11px] sm:text-sm font-extrabold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${
              activeTab === 'DAILY'
                ? 'bg-gradient-to-b from-[#ffd700] to-[#eab308] text-slate-950'
                : 'bg-black/45 text-slate-200 hover:bg-black/65 border border-white/10'
            }`}
          >
            <span aria-hidden="true">📅</span>
            <span className="truncate">{t.tabs.DAILY}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('MUNDIAL')}
            aria-pressed={activeTab === 'MUNDIAL'}
            className={`min-h-[44px] mland:min-h-[40px] px-1.5 sm:px-3 py-1.5 rounded-xl font-display text-[11px] sm:text-sm font-extrabold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${
              activeTab === 'MUNDIAL'
                ? 'bg-gradient-to-b from-[#ffd700] to-[#eab308] text-slate-950'
                : 'bg-black/45 text-slate-200 hover:bg-black/65 border border-white/10'
            }`}
          >
            <span aria-hidden="true">🌍</span>
            <span className="truncate">{t.tabs.MUNDIAL}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('NACIONAL')}
            aria-pressed={activeTab === 'NACIONAL'}
            className={`min-h-[44px] mland:min-h-[40px] px-1.5 sm:px-3 py-1.5 rounded-xl font-display text-[11px] sm:text-sm font-extrabold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${
              activeTab === 'NACIONAL'
                ? 'bg-gradient-to-b from-[#ffd700] to-[#eab308] text-slate-950'
                : 'bg-black/45 text-slate-200 hover:bg-black/65 border border-white/10'
            }`}
          >
            <span aria-hidden="true">{countryFlag}</span>
            <span className="truncate">{t.tabs.NACIONAL}</span>
          </button>
        </nav>

        {/* Banda contextual del ámbito activo */}
        <div className="px-3 sm:px-5 py-2 mland:py-1 bg-black/25 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
          {activeTab === 'DAILY' && (
            <>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#00f0ff]/15 border border-[#00f0ff]/45 text-[11px] sm:text-xs font-mono-tabular font-bold text-[#00f0ff]">
                <span>{t.dailyTag}</span>
                <span aria-hidden="true">·</span>
                <span className="text-white tabular-nums">{dailyDateKey}</span>
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-300 tabular-nums">
                {t.dailySeed(totalParticipantsFormatted, totalParticipants)}
              </span>
            </>
          )}

          {activeTab === 'MUNDIAL' && (
            <>
              <div className="flex items-center gap-1.5 text-xs text-cyan-200 min-w-0">
                <Globe className="w-4 h-4 text-[#00f0ff] shrink-0" aria-hidden="true" />
                <span className="truncate font-semibold">{t.globalSubtitle}</span>
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-400 tabular-nums">
                {t.careerOrderHint(totalParticipantsFormatted, totalParticipants)}
              </span>
            </>
          )}

          {activeTab === 'NACIONAL' && (
            <>
              <div className="flex items-center gap-1.5 text-xs text-emerald-200 min-w-0">
                <span aria-hidden="true" className="text-sm shrink-0">
                  {countryFlag}
                </span>
                <span className="truncate font-semibold">
                  {t.nationalSubtitle(countryName, countryCode)}
                </span>
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-400 tabular-nums">
                {t.careerOrderHint(totalParticipantsFormatted, totalParticipants)}
              </span>
            </>
          )}
        </div>

        {/* Cabecera de columnas (escritorio) */}
        <div className="hidden sm:grid sm:grid-cols-[64px_34px_minmax(0,1.3fr)_minmax(0,1fr)_96px_32px] items-center gap-2.5 px-7 py-1.5 bg-black/30 border-b border-white/10 text-[10px] mland:text-[11px] font-mono-tabular font-bold text-slate-400 shrink-0">
          <div className="text-center">{t.cols.rank}</div>
          <div className="text-center">{t.cols.club}</div>
          <div>{t.cols.manager}</div>
          <div>{t.cols.matches}</div>
          <div className="text-right">{t.cols.score}</div>
          <div className="text-center" title={t.cols.verifiedTooltip}>
            {t.cols.verified}
          </div>
        </div>

        {/* Listado desplazable */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2.5 py-2.5 sm:px-4 sm:py-3 space-y-1.5 no-scrollbar">
          {!loading && isOffline && (
            <div
              role="status"
              className="mb-2 px-3 py-2 rounded-xl bg-amber-950/55 border border-amber-400/50 flex items-center justify-between gap-2 text-xs text-amber-100"
            >
              <div className="flex items-center gap-2 min-w-0">
                <WifiOff className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                <span className="min-w-0 leading-snug">{errorMsg ?? t.offlineBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadRankings(activeTab)}
                className="tablet-touch-target arcade-btn-slate px-2.5 py-1.5 text-[11px] font-bold rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>{t.retryBtn}</span>
              </button>
            </div>
          )}

          {loading ? (
            <div aria-busy="true" aria-label={t.loadingList} className="space-y-2">
              <div className="text-center text-[11px] font-mono-tabular text-slate-300">
                {t.loadingList}
              </div>
              <LeaderboardSkeletonRows />
            </div>
          ) : !response && errorMsg ? (
            <div className="p-5 rounded-2xl bg-rose-950/40 border border-rose-500/40 text-center space-y-2">
              <AlertTriangle className="w-7 h-7 text-rose-300 mx-auto" aria-hidden="true" />
              <p className="text-xs text-rose-200">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void loadRankings(activeTab)}
                className="tablet-touch-target arcade-btn-slate px-4 py-2 text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.retryBtn}</span>
              </button>
            </div>
          ) : entries.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-black/30 border border-white/10 space-y-2">
              <Trophy className="w-10 h-10 text-slate-500 mx-auto" aria-hidden="true" />
              <p className="font-display text-lg text-slate-200">{t.emptyTitle}</p>
              <p className="text-xs text-slate-400">{t.emptySubtitle}</p>
            </div>
          ) : (
            entries.map((entry, idx) => (
              <div
                key={entry.id}
                ref={entry.isCurrentUser ? userRowRef : undefined}
              >
                <LeaderboardRow
                  entry={entry}
                  scope={activeTab}
                  rowIndex={idx}
                  lang={lang}
                  onSelect={handleSelectRow}
                />
              </div>
            ))
          )}
        </div>

        {/* Pie fijo siempre visible: Apartado «Tu posición» + botón Cerrar */}
        <footer
          data-tutorial="rankings-footer"
          className="shrink-0 border-t-2 border-[#00f0ff]/35 bg-[#04180d]/95 backdrop-blur-sm pt-2.5 mland:pt-1.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] mland:pb-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:px-4 sm:pb-3 space-y-2 mland:space-y-1.5"
        >
          {loading ? (
            <div
              aria-hidden="true"
              className="rounded-xl border border-white/15 bg-black/45 px-3 py-2.5 flex items-center justify-between gap-3 animate-pulse"
            >
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="h-3 w-44 max-w-[75%] rounded bg-cyan-300/20" />
                <div className="h-3.5 w-60 max-w-[90%] rounded bg-white/15" />
              </div>
              <div className="w-16 h-6 rounded bg-amber-300/20 shrink-0" />
            </div>
          ) : currentUserEntry ? (
            (() => {
              const rankFmt = formatNumberLocale(currentUserEntry.rank, lang);
              const scoreFmt = formatNumberLocale(currentUserEntry.totalScore, lang);
              const divisionFmt = formatDivisionStage(currentUserEntry, lang);
              const victoriesFmt = formatVictories(currentUserEntry.matchesWon, lang);
              const summaryCardInner = (
                <div className="space-y-1.5 text-left min-w-0 w-full">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                    <div className="text-[11px] sm:text-xs font-mono-tabular font-black tracking-wide text-[#00f0ff] tabular-nums">
                      {t.yourPositionTitle(
                        rankFmt,
                        totalParticipantsFormatted,
                        totalParticipants
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {activeTab === 'NACIONAL' && (
                        <span className="px-1.5 py-0.5 rounded-md bg-emerald-950/90 border border-emerald-400/40 text-[10px] mland:text-[11px] font-mono-tabular font-semibold text-emerald-200 whitespace-nowrap">
                          {countryFlag} {countryName} ({countryCode})
                        </span>
                      )}
                      {isOffline && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-950/90 border border-amber-400/60 text-[10px] mland:text-[11px] font-mono-tabular font-bold text-amber-200 uppercase whitespace-nowrap">
                          <WifiOff className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{t.offlineBadge}</span>
                        </span>
                      )}
                      {userInDisplayedEntries && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#00f0ff]/15 border border-[#00f0ff]/45 text-[10px] mland:text-[11px] font-mono-tabular font-bold text-[#00f0ff] whitespace-nowrap">
                          <LocateFixed className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{t.locateInList}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base sm:text-lg shrink-0" aria-hidden="true">
                        {currentUserEntry.countryFlag}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                            {currentUserEntry.managerName}
                          </span>
                          {currentUserEntry.verified && (
                            <span
                              className="text-xs shrink-0"
                              title={t.verifiedRow}
                              aria-label={t.verifiedAria}
                            >
                              ✅
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-200/90 truncate">
                          {divisionFmt} · {victoriesFmt}
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono-tabular tabular-nums shrink-0">
                      <div className="text-sm sm:text-base font-black text-[#ffd700] leading-tight">
                        {scoreFmt}
                      </div>
                      <div className="text-[10px] mland:text-[11px] text-slate-400 leading-tight">
                        {t.scoreUnit}
                      </div>
                    </div>
                  </div>
                </div>
              );

              if (userInDisplayedEntries) {
                return (
                  <button
                    type="button"
                    onClick={handleScrollToUserRow}
                    aria-label={t.locateAria}
                    className="w-full rounded-xl border border-[#00f0ff]/70 bg-emerald-950/75 hover:bg-emerald-900/75 px-3 py-2 mland:py-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
                  >
                    {summaryCardInner}
                  </button>
                );
              }

              return (
                <div className="w-full rounded-xl border border-[#00f0ff]/60 bg-emerald-950/60 px-3 py-2 mland:py-1.5">
                  {summaryCardInner}
                </div>
              );
            })()
          ) : (
            <div className="rounded-xl border border-white/15 bg-black/45 px-3 py-2 mland:py-1.5 flex flex-col mland:flex-row sm:flex-row sm:items-center justify-between gap-2 min-w-0">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] mland:text-[11px] font-mono-tabular font-black tracking-wider uppercase text-slate-400">
                    {t.yourPositionHeader}
                  </span>
                  {activeTab === 'NACIONAL' && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-400/35 text-[10px] mland:text-[11px] font-mono-tabular text-emerald-200">
                      {t.countryFilterLabel(countryFlag, countryName, countryCode)}
                    </span>
                  )}
                  {isOffline && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-400/60 text-[10px] mland:text-[11px] font-mono-tabular font-bold text-amber-200 uppercase">
                      <WifiOff className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{t.offlineBadge}</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold text-slate-200 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">{t.noMarkMessage}</span>
                </div>
                {isOffline && (
                  <div className="text-[11px] font-mono-tabular text-amber-200/85">
                    {t.noMarkOfflineHint}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleEmptyAction}
                className="tablet-touch-target arcade-btn-gold min-h-[40px] px-3.5 py-1.5 rounded-xl font-display text-xs sm:text-sm font-black uppercase tracking-wide inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {activeTab !== 'DAILY' && hasSavedCareerRun ? (
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{emptyActionLabel}</span>
              </button>
            </div>
          )}

          {/* Barra inferior con país / estado y botón Cerrar */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="text-[11px] font-mono-tabular text-slate-400 truncate min-w-0">
              {profile?.nickname ?? 'Míster_Invitado'} ·{' '}
              {activeTab === 'NACIONAL'
                ? t.countryFilterLabel(countryFlag, countryName, countryCode)
                : `${countryFlag} ${countryName}`}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="tablet-touch-target arcade-btn-slate min-h-[40px] px-4 py-1.5 text-xs font-bold rounded-xl cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
            >
              {t.closeBtn}
            </button>
          </div>
        </footer>
      </div>

      {!onSelectPlayer && (
        <ManagerProfileModal
          isOpen={Boolean(internalProfileTarget)}
          target={internalProfileTarget}
          lang={lang}
          onClose={() => setInternalProfileTarget(null)}
        />
      )}
    </div>
  );
};
