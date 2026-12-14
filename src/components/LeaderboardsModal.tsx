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
  readCachedLocalProfileSync,
} from '../services/backend';
import {
  formatNumber as formatI18nNumber,
  formatRegionName as formatI18nRegionName,
  translate,
  useI18n,
} from '../i18n';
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
  return formatI18nNumber(Math.round(Math.max(0, value)), lang);
}

function formatVictories(count: number, lang: LeaderboardsLang): string {
  const safe = Math.max(0, Math.round(count));
  const unit = translate(
    lang,
    safe === 1 ? 'leaderboards.victorySingular' : 'leaderboards.victoryPlural'
  );
  return `${formatNumberLocale(safe, lang)} ${unit}`;
}

function formatDivisionStage(entry: LeaderboardEntry, lang: LeaderboardsLang): string {
  if (entry.divisionReached >= 5) {
    const season = entry.divisionReached - 4;
    return translate(lang, 'leaderboards.infiniteStage', { season });
  }
  const divKey = (
    {
      1: 'leaderboards.div.1',
      2: 'leaderboards.div.2',
      3: 'leaderboards.div.3',
      4: 'leaderboards.div.4',
    } as const
  )[entry.divisionReached];
  return divKey ? translate(lang, divKey) : entry.divisionLabel;
}

function resolveCountryName(countryCode: string, lang: LeaderboardsLang): string {
  if (lang === 'es') {
    const preset = COUNTRY_PRESETS.find((c) => c.code === countryCode);
    if (preset) return preset.name;
  }
  const fallback =
    COUNTRY_PRESETS.find((c) => c.code === countryCode)?.name ?? countryCode;
  return formatI18nRegionName(countryCode, lang, fallback);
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
    const tr = (
      key: Parameters<typeof translate>[1],
      params?: Parameters<typeof translate>[2]
    ) => translate(lang, key, params);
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
        aria-label={tr('leaderboards.viewProfileAria', { name: entry.managerName })}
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
                  {tr('leaderboards.youTag')}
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
              <div className="text-[9px] mland:text-[11px] text-slate-400 leading-tight">
                {tr('leaderboards.scoreUnit')}
              </div>
            </div>
            <span
              className="text-xs shrink-0 w-4 text-center"
              title={
                entry.verified
                  ? tr('leaderboards.verifiedRow')
                  : tr('leaderboards.unverifiedRow')
              }
              aria-label={
                entry.verified
                  ? tr('leaderboards.verifiedAria')
                  : tr('leaderboards.unverifiedAria')
              }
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
                  {tr('leaderboards.youTag')}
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
            <div className="text-[10px] mland:text-[11px] text-slate-400">
              {tr('leaderboards.scoreUnit')}
            </div>
          </div>

          {/* Sello de verificación */}
          <div className="flex items-center justify-center">
            <span
              className="text-sm"
              title={
                entry.verified
                  ? tr('leaderboards.verifiedRow')
                  : tr('leaderboards.unverifiedRow')
              }
              aria-label={
                entry.verified
                  ? tr('leaderboards.verifiedAria')
                  : tr('leaderboards.unverifiedAria')
              }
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
  lang,
  hasSavedCareerRun = false,
  onPlayCareer,
  onPlayDaily,
  onSelectPlayer,
  isNestedModalOpen = false,
}) => {
  const { lang: i18nLang } = useI18n();
  const activeLang = lang ?? i18nLang;
  const tr = useCallback(
    (
      key: Parameters<typeof translate>[1],
      params?: Parameters<typeof translate>[2]
    ) => translate(activeLang, key, params),
    [activeLang]
  );
  const reducedMotion = usePrefersReducedMotion();
  const [activeTab, setActiveTab] = useState<RankingScope>(initialTab);
  const [profile, setProfile] = useState<PlayerProfile | null>(() =>
    readCachedLocalProfileSync()
  );
  const [response, setResponse] = useState<RankingsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmingStartFresh, setConfirmingStartFresh] = useState(false);
  const [internalProfileTarget, setInternalProfileTarget] =
    useState<ManagerProfilePreview | null>(null);

  const loadSeqRef = useRef(0);
  const userRowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setConfirmingStartFresh(false);
    } else {
      setConfirmingStartFresh(false);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    setConfirmingStartFresh(false);
  }, [activeTab]);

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
          setErrorMsg(
            rankings.errorCode === 'LOAD_ERROR'
              ? tr('leaderboards.errorLoad')
              : tr('leaderboards.offlineBanner')
          );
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
            errorMessage: tr('leaderboards.offlineBanner'),
          });
          setErrorMsg(tr('leaderboards.offlineBanner'));
        } catch {
          if (loadSeqRef.current !== requestId) return;
          setResponse(null);
          setErrorMsg(tr('leaderboards.errorLoad'));
        }
      } finally {
        if (loadSeqRef.current === requestId) {
          setLoading(false);
        }
      }
    },
    [tr]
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
  const countryName = resolveCountryName(countryCode, activeLang);
  const dailyDateKey = response?.dailyDateKey ?? getDailyDateKeyUtc();
  const entries = response?.entries ?? [];
  const currentUserEntry = response?.currentUserEntry ?? null;
  const userInDisplayedEntries = Boolean(
    currentUserEntry &&
      entries.some((e) => e.id === currentUserEntry.id || e.isCurrentUser)
  );
  const totalParticipants = response?.totalParticipants ?? entries.length;
  const totalParticipantsFormatted = formatNumberLocale(totalParticipants, activeLang);
  const playerUnit =
    totalParticipants === 1
      ? tr('leaderboards.playerSingular')
      : tr('leaderboards.playerPlural');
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
    if (hasSavedCareerRun && !confirmingStartFresh) {
      setConfirmingStartFresh(true);
      return;
    }
    setConfirmingStartFresh(false);
    if (onPlayCareer) {
      onPlayCareer();
    } else {
      onClose();
    }
  };

  const emptyActionLabel =
    activeTab !== 'DAILY' && hasSavedCareerRun
      ? tr('leaderboards.startFreshBtn')
      : tr('leaderboards.playBtn');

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
                {tr('leaderboards.eyebrow')}
              </div>
              <h2
                id="leaderboards-title"
                className="font-display text-xl mland:text-lg sm:text-3xl font-extrabold text-white tracking-wide leading-tight truncate"
              >
                {tr('leaderboards.title')}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={tr('leaderboards.closeAria')}
            className="w-11 h-11 mland:w-10 mland:h-10 rounded-xl bg-slate-900/85 border border-white/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* Pestañas de Clasificación (3 tabs) */}
        <nav
          data-tutorial="rankings-tabs"
          aria-label={tr('leaderboards.tabsAria')}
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
            <span className="truncate">{tr('leaderboards.tab.DAILY')}</span>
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
            <span className="truncate">{tr('leaderboards.tab.MUNDIAL')}</span>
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
            <span className="truncate">{tr('leaderboards.tab.NACIONAL')}</span>
          </button>
        </nav>

        {/* Banda contextual del ámbito activo */}
        <div className="px-3 sm:px-5 py-2 mland:py-1 bg-black/25 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
          {activeTab === 'DAILY' && (
            <>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#00f0ff]/15 border border-[#00f0ff]/45 text-[11px] sm:text-xs font-mono-tabular font-bold text-[#00f0ff]">
                <span>{tr('leaderboards.dailyTag')}</span>
                <span aria-hidden="true">·</span>
                <span className="text-white tabular-nums">{dailyDateKey}</span>
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-300 tabular-nums">
                {tr('leaderboards.dailySeed', {
                  count: totalParticipantsFormatted,
                  unit: playerUnit,
                })}
              </span>
            </>
          )}

          {activeTab === 'MUNDIAL' && (
            <>
              <div className="flex items-center gap-1.5 text-xs text-cyan-200 min-w-0">
                <Globe className="w-4 h-4 text-[#00f0ff] shrink-0" aria-hidden="true" />
                <span className="truncate font-semibold">
                  {tr('leaderboards.globalSubtitle')}
                </span>
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-400 tabular-nums">
                {tr('leaderboards.careerOrderHint', {
                  count: totalParticipantsFormatted,
                  unit: playerUnit,
                })}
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
                  {tr('leaderboards.nationalSubtitle', {
                    country: countryName,
                    code: countryCode,
                  })}
                </span>
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-400 tabular-nums">
                {tr('leaderboards.careerOrderHint', {
                  count: totalParticipantsFormatted,
                  unit: playerUnit,
                })}
              </span>
            </>
          )}
        </div>

        {/* Cabecera de columnas (escritorio) */}
        <div className="hidden sm:grid sm:grid-cols-[64px_34px_minmax(0,1.3fr)_minmax(0,1fr)_96px_32px] items-center gap-2.5 px-7 py-1.5 bg-black/30 border-b border-white/10 text-[10px] mland:text-[11px] font-mono-tabular font-bold text-slate-400 shrink-0">
          <div className="text-center">{tr('leaderboards.col.rank')}</div>
          <div className="text-center">{tr('leaderboards.col.club')}</div>
          <div>{tr('leaderboards.col.manager')}</div>
          <div>{tr('leaderboards.col.matches')}</div>
          <div className="text-right">{tr('leaderboards.col.score')}</div>
          <div className="text-center" title={tr('leaderboards.col.verifiedTooltip')}>
            {tr('leaderboards.col.verified')}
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
                <span className="min-w-0 leading-snug">
                  {errorMsg ?? tr('leaderboards.offlineBanner')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void loadRankings(activeTab)}
                className="tablet-touch-target arcade-btn-slate px-2.5 py-1.5 text-[11px] font-bold rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>{tr('leaderboards.retryBtn')}</span>
              </button>
            </div>
          )}

          {loading ? (
            <div
              aria-busy="true"
              aria-label={tr('leaderboards.loadingList')}
              className="space-y-2"
            >
              <div className="text-center text-[11px] font-mono-tabular text-slate-300">
                {tr('leaderboards.loadingList')}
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
                <span>{tr('leaderboards.retryBtn')}</span>
              </button>
            </div>
          ) : entries.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-black/30 border border-white/10 space-y-2">
              <Trophy className="w-10 h-10 text-slate-500 mx-auto" aria-hidden="true" />
              <p className="font-display text-lg text-slate-200">
                {tr('leaderboards.emptyTitle')}
              </p>
              <p className="text-xs text-slate-400">
                {tr('leaderboards.emptySubtitle')}
              </p>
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
                  lang={activeLang}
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
              const rankFmt = formatNumberLocale(currentUserEntry.rank, activeLang);
              const scoreFmt = formatNumberLocale(currentUserEntry.totalScore, activeLang);
              const divisionFmt = formatDivisionStage(currentUserEntry, activeLang);
              const victoriesFmt = formatVictories(currentUserEntry.matchesWon, activeLang);
              const summaryCardInner = (
                <div className="space-y-1.5 text-left min-w-0 w-full">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                    <div className="text-[11px] sm:text-xs font-mono-tabular font-black tracking-wide text-[#00f0ff] tabular-nums">
                      {tr('leaderboards.yourPositionTitle', {
                        rank: rankFmt,
                        total: totalParticipantsFormatted,
                        unit: playerUnit,
                      })}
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
                          <span>{tr('leaderboards.offlineBadge')}</span>
                        </span>
                      )}
                      {userInDisplayedEntries && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#00f0ff]/15 border border-[#00f0ff]/45 text-[10px] mland:text-[11px] font-mono-tabular font-bold text-[#00f0ff] whitespace-nowrap">
                          <LocateFixed className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{tr('leaderboards.locateInList')}</span>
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
                              title={tr('leaderboards.verifiedRow')}
                              aria-label={tr('leaderboards.verifiedAria')}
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
                        {tr('leaderboards.scoreUnit')}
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
                    aria-label={tr('leaderboards.locateAria')}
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
                    {tr('leaderboards.yourPositionHeader')}
                  </span>
                  {activeTab === 'NACIONAL' && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-400/35 text-[10px] mland:text-[11px] font-mono-tabular text-emerald-200">
                      {tr('leaderboards.countryFilterLabel', {
                        flag: countryFlag,
                        name: countryName,
                        code: countryCode,
                      })}
                    </span>
                  )}
                  {isOffline && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-400/60 text-[10px] mland:text-[11px] font-mono-tabular font-bold text-amber-200 uppercase">
                      <WifiOff className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{tr('leaderboards.offlineBadge')}</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold text-slate-200 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tr('leaderboards.noMarkMessage')}</span>
                </div>
                {isOffline && (
                  <div className="text-[11px] font-mono-tabular text-amber-200/85">
                    {tr('leaderboards.noMarkOfflineHint')}
                  </div>
                )}
              </div>

              {confirmingStartFresh && activeTab !== 'DAILY' && hasSavedCareerRun ? (
                <div
                  role="alert"
                  className="w-full sm:w-auto flex flex-col gap-1.5 rounded-xl bg-rose-950/60 border border-rose-400/50 p-2 shrink-0"
                >
                  <p className="text-[11px] font-semibold text-rose-100 leading-snug">
                    {tr('leaderboards.startFreshConfirmPrompt')}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmingStartFresh(false)}
                      className="tablet-touch-target arcade-btn-slate flex-1 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      {tr('common.cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={handleEmptyAction}
                      className="tablet-touch-target arcade-btn-crimson flex-1 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      {tr('leaderboards.startFreshConfirmCta')}
                    </button>
                  </div>
                </div>
              ) : (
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
              )}
            </div>
          )}

          {/* Barra inferior con país / estado y botón Cerrar */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="text-[11px] font-mono-tabular text-slate-400 truncate min-w-0">
              {profile?.nickname ?? tr('settings.profile.nicknamePlaceholder')} ·{' '}
              {activeTab === 'NACIONAL'
                ? tr('leaderboards.countryFilterLabel', {
                    flag: countryFlag,
                    name: countryName,
                    code: countryCode,
                  })
                : `${countryFlag} ${countryName}`}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="tablet-touch-target arcade-btn-slate min-h-[40px] px-4 py-1.5 text-xs font-bold rounded-xl cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
            >
              {tr('leaderboards.closeBtn')}
            </button>
          </div>
        </footer>
      </div>

      {!onSelectPlayer && (
        <ManagerProfileModal
          isOpen={Boolean(internalProfileTarget)}
          target={internalProfileTarget}
          lang={activeLang}
          onClose={() => setInternalProfileTarget(null)}
        />
      )}
    </div>
  );
};
