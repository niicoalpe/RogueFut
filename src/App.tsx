import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Coins,
  Home,
  RotateCcw,
  Settings,
  Trophy,
} from 'lucide-react';
import {
  abandonRunToGameOver,
  advanceFromShopToNextMatch,
  applySkipShopReward,
  buildSavedRunPayload,
  buyBoosterPackInRun,
  buyShopCardAndReplace,
  buyShopPerk,
  chooseStarterFormation,
  chooseStarterPerk,
  clearDiscoveredPerks,
  CONTENT_VERSION,
  RULES_VERSION,
  createDailyRun,
  createInitialRun,
  createRandomRunSeed,
  DAILY_LOCKOUT_STORAGE_KEY,
  DailyStreakAdvanceResult,
  DailyStreakState,
  dismissBoosterPack,
  enterShopAfterPromotion,
  generateStarterPerkChoices,
  getDailyChallengeMeta,
  getDailyDateKeyUtc,
  getDailyModifierTexts,
  getDivisionInfo,
  getLiveTotalRunGoals,
  getMatchesInDivision,
  getMsUntilNextUtcMidnight,
  INITIAL_DAILY_STREAK_STATE,
  inspectSavedRunPayload,
  levelUpCardInShop,
  loadDailyLockoutRecord,
  loadDiscoveredPerkIds,
  MAIN_MENU_MUSIC_THEME,
  markPerksDiscovered,
  pickCardFromBoosterPack,
  proceedAfterPostMatch,
  rerollShopInRun,
  resolveEffectiveDailyStreak,
  resolveRivalTheme,
  restockRevulsivoInShop,
  RogueFutRng,
  round2,
  SAVED_RUN_KEY,
  SavedRunData,
  SavedRunLoadResult,
  runActivateInyeccion,
  runActivateSuero,
  runClearCardSelection,
  runEmergencyLastBreath,
  runInsertCardAt,
  runRemoveSelectedCard,
  runReorderPerks,
  runResolveDuel,
  runSelectRevulsivo,
  runSellPerk,
  runSwapSelectedCards,
  runToggleCardSelection,
  saveDailyLockoutRecord,
  startRunMatch,
  syncPreMatchEdits,
  verifyRun,
} from './core';
import {
  AccionJugador,
  ChanceRecord,
  DailyAttemptRecord,
  DailyModifierId,
  FormationId,
  Perk,
  RunState,
  SkipRewardType,
  VerificationResult,
} from './core/types';
import { AlbumModal } from './components/AlbumModal';
import { ArcadeLogo } from './components/ArcadeLogo';
import { CompactPerksBar } from './components/CompactPerksBar';
import { DailyChallengeModal } from './components/DailyChallengeModal';
import { DailyMutatorBadge } from './components/DailyMutatorBanner';
import { DailyStreakBadge } from './components/DailyStreakBadge';
import {
  DailyServerSyncState,
  DailyVerificationModal,
} from './components/DailyVerificationModal';
import { GameArena } from './components/GameArena';
import { GoldenGoalOverlay } from './components/GoldenGoalOverlay';
import { LeaderboardsModal } from './components/LeaderboardsModal';
import { MainMenu } from './components/MainMenu';
import {
  ManagerProfileModal,
  ManagerProfilePreview,
} from './components/ManagerProfileModal';
import { MisterShop } from './components/MisterShop';
import { PerksMedalRack } from './components/PerksMedalRack';
import { PostMatchPanel } from './components/PostMatchPanel';
import type { DailyPersonalBestSummary } from './components/DailyCommunityStatsCard';
import type { PreviousBestStats } from './components/GameOverSummary';
import { PreMatchStrategy } from './components/PreMatchStrategy';
import type { HallOfFameEntry } from './components/RankingsModal';
import { SettingsModal } from './components/SettingsModal';
import { StarterPerkPicker } from './components/StarterPerkPicker';
import { TabletPortraitOverlay } from './components/TabletPortraitOverlay';
import { TutorialOverlay } from './components/TutorialOverlay';
import { TutorialWelcomeModal } from './components/TutorialWelcomeModal';
import { useGuidedTutorial, type TutorialSectionId } from './tutorial';
import {
  backend,
  buildSubmittedRunFromState,
  clearLocalBackendRuns,
  DailyCommunityStats,
  DailySubmitErrorCode,
  RankingScope,
  SubmitRunStatus,
  SubmitRunErrorCode,
} from './services/backend';
import {
  clearDailyStreakState,
  loadDailyStreakState,
  recordDailyChallengeStarted,
} from './services/dailyStreak';
import {
  getDivisionNameKey,
  getDivisionTierKey,
  TranslateFn,
  useI18n,
} from './i18n';
import { playPerkShiftFx, playShopCoinFx, setSfxVolume } from './utils/audio';
import { useMobileLandscape, useTabletOrientation } from './utils/device';
import {
  initMusicController,
  setMusicEnabled as syncMusicEnabled,
  setMusicTheme,
  setMusicVolume as syncMusicVolume,
} from './utils/music';

const HALL_OF_FAME_KEY = 'roguefut_hall_of_fame_v1';
const SOUND_ENABLED_KEY = 'roguefut_sound_enabled_v1';
const SFX_VOLUME_KEY = 'roguefut_sfx_volume_v1';
const MUSIC_ENABLED_KEY = 'roguefut_music_enabled_v1';
const MUSIC_VOLUME_KEY = 'roguefut_music_volume_v1';
const BEST_RECORD_KEY = 'roguefut_best_record_v1';
const UI_RUN_META_KEY = 'roguefut_ui_run_meta_v1';

interface BestRecordStorage {
  bestMatchesWon: number;
  previousBestBeforeRun: number;
  lastRunSeed: string;
}

interface UiRunMeta {
  runSeed: string;
  baselineDiscoveredPerkIds: string[];
  bestPlayPeligro: number;
  previousBestStats: PreviousBestStats;
}

function loadBestRecordStorage(): BestRecordStorage | null {
  try {
    const raw = localStorage.getItem(BEST_RECORD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BestRecordStorage>;
    if (
      typeof parsed.bestMatchesWon === 'number' &&
      typeof parsed.previousBestBeforeRun === 'number' &&
      typeof parsed.lastRunSeed === 'string'
    ) {
      return {
        bestMatchesWon: Math.max(0, Math.round(parsed.bestMatchesWon)),
        previousBestBeforeRun: Math.max(0, Math.round(parsed.previousBestBeforeRun)),
        lastRunSeed: parsed.lastRunSeed,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveBestRecordStorage(data: BestRecordStorage): void {
  try {
    localStorage.setItem(BEST_RECORD_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function computePreviousBestStats(): PreviousBestStats {
  const hof = loadHallOfFame();
  const bestRecord = loadBestRecordStorage();
  let matchesWon = bestRecord?.bestMatchesWon ?? 0;
  let divisionsCleared = 0;
  let totalPeligro = 0;
  let totalGoalsScored = 0;
  for (const entry of hof) {
    matchesWon = Math.max(matchesWon, entry.matchesWon ?? 0);
    divisionsCleared = Math.max(
      divisionsCleared,
      Math.max(0, (entry.divisionReached ?? 1) - 1)
    );
    totalPeligro = Math.max(totalPeligro, entry.totalPeligro ?? 0);
    totalGoalsScored = Math.max(totalGoalsScored, entry.totalGoalsScored ?? 0);
  }
  return {
    matchesWon,
    divisionsCleared,
    totalPeligro,
    totalGoalsScored,
  };
}

function loadUiRunMeta(runSeed: string): UiRunMeta {
  try {
    const raw = localStorage.getItem(UI_RUN_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UiRunMeta>;
      if (
        parsed.runSeed === runSeed &&
        Array.isArray(parsed.baselineDiscoveredPerkIds) &&
        typeof parsed.bestPlayPeligro === 'number'
      ) {
        const storedPrev = parsed.previousBestStats;
        const previousBestStats: PreviousBestStats =
          storedPrev &&
          typeof storedPrev.matchesWon === 'number' &&
          typeof storedPrev.divisionsCleared === 'number' &&
          typeof storedPrev.totalPeligro === 'number' &&
          typeof storedPrev.totalGoalsScored === 'number'
            ? storedPrev
            : computePreviousBestStats();
        return {
          runSeed,
          baselineDiscoveredPerkIds: parsed.baselineDiscoveredPerkIds.filter(
            (id): id is string => typeof id === 'string'
          ),
          bestPlayPeligro: Math.max(0, parsed.bestPlayPeligro),
          previousBestStats,
        };
      }
    }
  } catch {
    // ignore
  }
  return {
    runSeed,
    baselineDiscoveredPerkIds: loadDiscoveredPerkIds(),
    bestPlayPeligro: 0,
    previousBestStats: computePreviousBestStats(),
  };
}

function saveUiRunMeta(meta: UiRunMeta): void {
  try {
    localStorage.setItem(UI_RUN_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

function loadBooleanFlag(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === 'false') return false;
    if (raw === 'true') return true;
    return fallback;
  } catch {
    return fallback;
  }
}

function loadVolume(key: string, fallback: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(0, Math.min(1, parsed));
  } catch {
    return fallback;
  }
}

function inspectSavedRunStorage(): SavedRunLoadResult {
  try {
    const raw = localStorage.getItem(SAVED_RUN_KEY);
    return inspectSavedRunPayload(raw, RULES_VERSION);
  } catch {
    return { status: 'empty' };
  }
}

function loadSavedRun(): SavedRunData | null {
  const inspected = inspectSavedRunStorage();
  return inspected.status === 'active' ? inspected.data : null;
}

function saveCurrentRun(
  run: RunState,
  runRng: RogueFutRng,
  matchRng: RogueFutRng,
  decisions: AccionJugador[]
): void {
  try {
    const data = buildSavedRunPayload({
      run,
      runRngMasterSeed: runRng.masterSeed,
      runRngSnapshot: runRng.snapshot(),
      matchRngMasterSeed: matchRng.masterSeed,
      matchRngSnapshot: matchRng.snapshot(),
      decisionLog: decisions,
      rulesVersion: RULES_VERSION,
    });
    localStorage.setItem(SAVED_RUN_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function clearSavedRun(): void {
  try {
    localStorage.removeItem(SAVED_RUN_KEY);
  } catch {
    // ignore
  }
}

function loadHallOfFame(): HallOfFameEntry[] {
  try {
    const raw = localStorage.getItem(HALL_OF_FAME_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveToHallOfFame(run: RunState): void {
  try {
    const current = loadHallOfFame();
    const divInfo = getDivisionInfo(run.division);
    const entry: HallOfFameEntry = {
      id: `hof-${Date.now()}`,
      dateIso: new Date().toISOString(),
      divisionLabel: run.isInfiniteMode
        ? `Élite Infinita T${run.infiniteSeason}`
        : `${divInfo.tierLabel}: ${divInfo.name}`,
      divisionReached: run.division,
      matchesWon: run.matchesWon,
      totalGoalsScored: run.totalGoalsScored,
      totalPeligro: run.totalPeligro ?? 0,
      hasContinentalTrophy: run.hasContinentalTrophy ?? false,
      isDaily: run.isDailyChallenge,
    };
    const updated = [entry, ...current].slice(0, 30);
    localStorage.setItem(HALL_OF_FAME_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
}

const StadiumBackground = React.memo(() => (
  <>
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-3 sm:inset-5 border-2 border-white/15 rounded-3xl z-0"
    />
    <div
      aria-hidden="true"
      className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full border-2 border-white/[0.07] z-0"
    />
  </>
));
StadiumBackground.displayName = 'StadiumBackground';

function moveArrayItem<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

function kickoffMatch(run: RunState): {
  readyRun: RunState;
  matchRng: RogueFutRng;
} {
  const readyRun = run.phase === 'PRE_MATCH' ? startRunMatch(run) : run;
  const matchRng = new RogueFutRng(readyRun.matchState.config.seed);
  return { readyRun, matchRng };
}

function formatGoalTargetText(
  golesUsuario: number,
  golesRival: number,
  t: TranslateFn
): string {
  const targetToWin = golesRival + 1;
  const remaining = targetToWin - golesUsuario;
  if (remaining <= 0) {
    return t('app.header.goalAhead');
  }
  if (golesUsuario === 0) {
    return targetToWin === 1
      ? t('app.header.goalNeedOne')
      : t('app.header.goalNeedMany', { count: targetToWin });
  }
  return remaining === 1
    ? t('app.header.goalNeedMoreOne')
    : t('app.header.goalNeedMoreMany', { count: remaining });
}

export default function App() {
  const { lang, t, formatNumber } = useI18n();
  const [appView, setAppView] = useState<'menu' | 'game'>('menu');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadBooleanFlag(SOUND_ENABLED_KEY, true)
  );
  const [sfxVolume, setSfxVolumeState] = useState<number>(() =>
    loadVolume(SFX_VOLUME_KEY, 0.8)
  );
  const [musicEnabled, setMusicEnabled] = useState<boolean>(() =>
    loadBooleanFlag(MUSIC_ENABLED_KEY, true)
  );
  const [musicVolume, setMusicVolumeState] = useState<number>(() =>
    loadVolume(MUSIC_VOLUME_KEY, 0.65)
  );
  const { isTabletPortrait } = useTabletOrientation();
  const isMobileLandscape = useMobileLandscape();

  useEffect(() => {
    try {
      localStorage.setItem(SOUND_ENABLED_KEY, String(soundEnabled));
    } catch {
      // ignore
    }
  }, [soundEnabled]);

  useEffect(() => {
    setSfxVolume(sfxVolume);
    try {
      localStorage.setItem(SFX_VOLUME_KEY, String(sfxVolume));
    } catch {
      // ignore
    }
  }, [sfxVolume]);

  useEffect(() => {
    syncMusicEnabled(musicEnabled);
    try {
      localStorage.setItem(MUSIC_ENABLED_KEY, String(musicEnabled));
    } catch {
      // ignore
    }
  }, [musicEnabled]);

  useEffect(() => {
    syncMusicVolume(musicVolume);
    try {
      localStorage.setItem(MUSIC_VOLUME_KEY, String(musicVolume));
    } catch {
      // ignore
    }
  }, [musicVolume]);

  useEffect(() => initMusicController(), []);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [dailyVerificationOpen, setDailyVerificationOpen] = useState(false);
  const [dailyVerificationResult, setDailyVerificationResult] =
    useState<VerificationResult | null>(null);
  const [rankingsOpen, setRankingsOpen] = useState(false);
  const [rankingsInitialTab, setRankingsInitialTab] = useState<RankingScope>('DAILY');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hasSavedRun, setHasSavedRun] = useState<boolean>(() => Boolean(loadSavedRun()));
  const [hasObsoleteSavedRun, setHasObsoleteSavedRun] = useState<boolean>(
    () => inspectSavedRunStorage().status === 'obsolete'
  );
  const [hallOfFame, setHallOfFame] = useState<HallOfFameEntry[]>(() => loadHallOfFame());
  const [discoveredPerkIds, setDiscoveredPerkIds] = useState<string[]>(() =>
    loadDiscoveredPerkIds()
  );

  const [dailyDateKey, setDailyDateKey] = useState<string>(() => getDailyDateKeyUtc());
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState<number>(0);
  const dailyMeta = useMemo(
    () => getDailyChallengeMeta(dailyDateKey),
    [dailyDateKey]
  );
  const [dailyLockoutRecord, setDailyLockoutRecord] =
    useState<DailyAttemptRecord | null>(() => loadDailyLockoutRecord(dailyDateKey));
  const [dailyStreakState, setDailyStreakState] = useState<DailyStreakState>(() =>
    loadDailyStreakState()
  );
  const [activeDailyStreakResult, setActiveDailyStreakResult] =
    useState<DailyStreakAdvanceResult | null>(null);

  const effectiveDailyStreak = useMemo(
    () => resolveEffectiveDailyStreak(dailyStreakState, dailyDateKey),
    [dailyStreakState, dailyDateKey]
  );

  const refreshDailyDateKey = useCallback(async () => {
    try {
      const [offsetMs, resolvedDateKey] = await Promise.all([
        backend.getServerClockOffsetMs(),
        backend.getDailyDateKeyUtc(),
      ]);
      setServerClockOffsetMs(offsetMs);
      setDailyDateKey((prev) => (prev === resolvedDateKey ? prev : resolvedDateKey));
      setDailyLockoutRecord(loadDailyLockoutRecord(resolvedDateKey));
    } catch {
      const fallbackKey = getDailyDateKeyUtc();
      setDailyDateKey((prev) => (prev === fallbackKey ? prev : fallbackKey));
      setDailyLockoutRecord(loadDailyLockoutRecord(fallbackKey));
    }
  }, []);

  useEffect(() => {
    void refreshDailyDateKey();
  }, [refreshDailyDateKey]);

  useEffect(() => {
    setDailyLockoutRecord(loadDailyLockoutRecord(dailyDateKey));
  }, [dailyDateKey]);

  useEffect(() => {
    const msUntilRollover =
      getMsUntilNextUtcMidnight(Date.now() + serverClockOffsetMs) + 500;
    const timerId = window.setTimeout(() => {
      void refreshDailyDateKey();
    }, Math.min(msUntilRollover, 86_400_500));
    return () => window.clearTimeout(timerId);
  }, [dailyDateKey, serverClockOffsetMs, refreshDailyDateKey]);

  const initialSetup = useMemo(() => {
    const saved = loadSavedRun();
    if (saved && !saved.runState.isDailyChallenge && saved.runState.phase !== 'GAME_OVER') {
      return {
        readyRun: saved.runState,
        matchRng: new RogueFutRng(saved.matchRngMasterSeed, saved.matchRngSnapshot),
        runRng: new RogueFutRng(saved.runRngMasterSeed, saved.runRngSnapshot),
        savedDecisions: saved.decisionLog,
      };
    }
    const baseRun = createInitialRun(createRandomRunSeed());
    return {
      readyRun: baseRun,
      matchRng: new RogueFutRng(baseRun.matchState.config.seed),
      runRng: new RogueFutRng(baseRun.runSeed),
      savedDecisions: [] as AccionJugador[],
    };
  }, []);

  const [runState, setRunState] = useState<RunState>(initialSetup.readyRun);
  const [uiRunMeta, setUiRunMeta] = useState<UiRunMeta>(() =>
    loadUiRunMeta(initialSetup.readyRun.runSeed)
  );
  const [showingArenaImpact, setShowingArenaImpact] = useState(false);
  const [acknowledgedExtraTimeSeed, setAcknowledgedExtraTimeSeed] = useState<string | null>(
    null
  );
  const [lastSubmittedRank, setLastSubmittedRank] = useState<{
    runSeed: string;
    scope: RankingScope;
    rank: number | null;
    submitStatus: SubmitRunStatus;
    submitErrorCode?: SubmitRunErrorCode;
    isPersonalBest: boolean;
    isOfflineFallback?: boolean;
    errorMessage?: string | null;
  } | null>(null);
  const [dailyServerSync, setDailyServerSync] =
    useState<DailyServerSyncState | null>(null);
  const isMutatorTestRef = useRef<boolean>(false);
  const [dailyCommunityStats, setDailyCommunityStats] =
    useState<DailyCommunityStats | null>(null);
  const [dailyCommunityStatsLoading, setDailyCommunityStatsLoading] =
    useState<boolean>(false);
  const [managerProfileTarget, setManagerProfileTarget] =
    useState<ManagerProfilePreview | null>(null);
  const [dangerVignette, setDangerVignette] = useState(false);
  const [coinHudPop, setCoinHudPop] = useState<'up' | 'down' | null>(null);
  const [scoreHudPop, setScoreHudPop] = useState(false);

  const anyModalOpen =
    albumOpen ||
    dailyModalOpen ||
    dailyVerificationOpen ||
    rankingsOpen ||
    settingsOpen ||
    Boolean(managerProfileTarget);

  const isGoldenGoalIntroActive =
    appView === 'game' &&
    runState.phase === 'IN_MATCH' &&
    runState.matchState.status === 'EXTRA_TIME' &&
    !showingArenaImpact &&
    acknowledgedExtraTimeSeed !== runState.matchState.config.seed &&
    (runState.matchState.selectedCardIds?.length ?? 0) === 0;

  const visibleTutorialSections = useMemo<readonly TutorialSectionId[]>(() => {
    if (settingsOpen) return ['settings'];
    if (dailyModalOpen) return ['daily'];
    if (rankingsOpen && !managerProfileTarget) return ['rankings'];
    if (albumOpen) return ['album'];
    if (anyModalOpen) return [];
    if (appView === 'menu') return ['menu'];
    if (appView === 'game' && !runState.isDailyChallenge) {
      const hasPerks = runState.perks.length > 0;
      if (runState.phase === 'PRE_MATCH') {
        return hasPerks ? ['prematch', 'talents'] : ['prematch'];
      }
      if (runState.phase === 'IN_MATCH' && !showingArenaImpact && !isGoldenGoalIntroActive) {
        return hasPerks ? ['match', 'talents'] : ['match'];
      }
      if (runState.phase === 'SHOP' && !runState.activePack) {
        return hasPerks ? ['shop', 'talents'] : ['shop'];
      }
    }
    return [];
  }, [
    settingsOpen,
    dailyModalOpen,
    rankingsOpen,
    managerProfileTarget,
    albumOpen,
    anyModalOpen,
    appView,
    runState.isDailyChallenge,
    runState.phase,
    runState.perks.length,
    runState.activePack,
    showingArenaImpact,
    isGoldenGoalIntroActive,
  ]);

  const guidedTutorial = useGuidedTutorial({
    visibleSections: visibleTutorialSections,
    globalBlocked: isTabletPortrait,
    canShowWelcome:
      appView === 'menu' &&
      !hasSavedRun &&
      !hasObsoleteSavedRun &&
      !anyModalOpen &&
      !isTabletPortrait,
  });

  const handleReplayTutorial = useCallback(
    (section?: TutorialSectionId): boolean => {
      guidedTutorial.replayTutorial(section);
      if (section === 'settings') {
        return true;
      }
      if (section === 'album') {
        setSettingsOpen(false);
        setAlbumOpen(true);
        return true;
      }
      if (section === 'rankings') {
        setSettingsOpen(false);
        setRankingsOpen(true);
        return true;
      }
      if (section === 'daily') {
        setSettingsOpen(false);
        setDailyModalOpen(true);
        return true;
      }
      if (section === 'menu') {
        setSettingsOpen(false);
        setAppView('menu');
        return true;
      }

      const inEligibleCareerPhase =
        appView === 'game' &&
        !runState.isDailyChallenge &&
        (runState.phase === 'PRE_MATCH' ||
          (runState.phase === 'IN_MATCH' && !showingArenaImpact && !isGoldenGoalIntroActive) ||
          (runState.phase === 'SHOP' && !runState.activePack));

      if (!section) {
        if (appView === 'menu' || inEligibleCareerPhase) {
          setSettingsOpen(false);
          return true;
        }
        return false;
      }

      if (
        (section === 'prematch' && appView === 'game' && !runState.isDailyChallenge && runState.phase === 'PRE_MATCH') ||
        (section === 'match' &&
          appView === 'game' &&
          !runState.isDailyChallenge &&
          runState.phase === 'IN_MATCH' &&
          !showingArenaImpact &&
          !isGoldenGoalIntroActive) ||
        (section === 'shop' &&
          appView === 'game' &&
          !runState.isDailyChallenge &&
          runState.phase === 'SHOP' &&
          !runState.activePack) ||
        (section === 'talents' && inEligibleCareerPhase && runState.perks.length > 0)
      ) {
        setSettingsOpen(false);
        return true;
      }

      return false;
    },
    [
      guidedTutorial,
      appView,
      runState.isDailyChallenge,
      runState.phase,
      runState.activePack,
      runState.perks.length,
      showingArenaImpact,
      isGoldenGoalIntroActive,
    ]
  );

  const prevLivesRef = useRef<number>(initialSetup.readyRun.lives);
  const prevCoinsRef = useRef<number>(initialSetup.readyRun.coins);
  const prevScoreRef = useRef<{ user: number; rival: number; seed: string }>({
    user: initialSetup.readyRun.matchState.golesUsuario,
    rival: initialSetup.readyRun.matchState.golesRival,
    seed: initialSetup.readyRun.matchState.config.seed,
  });
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const runStateRef = useRef<RunState>(initialSetup.readyRun);
  runStateRef.current = runState;

  const activeMusicTheme = useMemo(() => {
    if (appView === 'menu') {
      return MAIN_MENU_MUSIC_THEME;
    }
    if (
      runState.phase === 'STARTER_PICK' ||
      runState.phase === 'SHOP' ||
      runState.phase === 'GAME_OVER'
    ) {
      return MAIN_MENU_MUSIC_THEME;
    }
    return resolveRivalTheme(runState.opponent).musicTheme;
  }, [appView, runState.phase, runState.opponent]);

  useEffect(() => {
    setMusicTheme(activeMusicTheme);
  }, [activeMusicTheme]);

  const runRngRef = useRef<RogueFutRng>(initialSetup.runRng);
  const matchRngRef = useRef<RogueFutRng>(initialSetup.matchRng);
  const decisionLogRef = useRef<AccionJugador[]>([...initialSetup.savedDecisions]);
  const submittedRunKeysRef = useRef<Set<string>>(new Set());

  const recordDecision = useCallback((accion: AccionJugador) => {
    decisionLogRef.current.push(accion);
  }, []);

  const commitRun = useCallback((next: RunState) => {
    runStateRef.current = next;
    setRunState(next);
  }, []);

  const registerDiscoveredPerks = useCallback((perks: readonly Perk[]) => {
    if (perks.length === 0) return;
    const { discoveredIds, newlyDiscovered } = markPerksDiscovered(
      perks.map((p) => p.id)
    );
    if (newlyDiscovered.length > 0) {
      setDiscoveredPerkIds(discoveredIds);
    }
  }, []);

  // Auto-guardado y Hall of Fame
  const persistRunState = useCallback((run: RunState) => {
    if (run.phase === 'GAME_OVER') {
      clearSavedRun();
      saveToHallOfFame(run);
      setHasSavedRun(false);
      setHallOfFame(loadHallOfFame());
    } else if (
      ['STARTER_PICK', 'PRE_MATCH', 'IN_MATCH', 'POST_MATCH', 'SHOP', 'PROMOTED'].includes(
        run.phase
      )
    ) {
      if (!run.isDailyChallenge) {
        saveCurrentRun(
          run,
          runRngRef.current,
          matchRngRef.current,
          decisionLogRef.current
        );
        setHasSavedRun(true);
        setHasObsoleteSavedRun(false);
      }
    }
  }, []);

  useEffect(() => {
    if (appView !== 'game') return;
    persistRunState(runState);
    registerDiscoveredPerks(runState.perks);
  }, [runState, appView, persistRunState, registerDiscoveredPerks]);

  useEffect(() => {
    if (
      appView !== 'game' ||
      runState.phase !== 'GAME_OVER' ||
      !runState.isDailyChallenge ||
      !runState.dailyChallenge?.dateKey
    ) {
      setDailyCommunityStats(null);
      setDailyCommunityStatsLoading(false);
      return;
    }

    let cancelled = false;
    const dateKey = runState.dailyChallenge.dateKey;
    setDailyCommunityStatsLoading(true);

    void backend
      .getDailyCommunityStats(dateKey)
      .then((stats) => {
        if (!cancelled) {
          setDailyCommunityStats(stats);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDailyCommunityStats(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setDailyCommunityStatsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    appView,
    runState.phase,
    runState.isDailyChallenge,
    runState.dailyChallenge?.dateKey,
    runState.runSeed,
    lastSubmittedRank?.runSeed,
  ]);

  const dailyPersonalStats = useMemo<DailyPersonalBestSummary>(() => {
    let bestMatchesWon = runState.isDailyChallenge ? runState.matchesWon : 0;
    let bestDivisionReached = runState.isDailyChallenge ? runState.division : 1;
    let bestTotalPeligro = runState.isDailyChallenge ? runState.totalPeligro ?? 0 : 0;

    if (dailyLockoutRecord) {
      if (dailyLockoutRecord.partidosGanados > bestMatchesWon) {
        bestMatchesWon = dailyLockoutRecord.partidosGanados;
      }
      const lockoutDiv = Math.max(
        1,
        Math.round((dailyLockoutRecord.divisionesSuperadas ?? 0) + 1)
      );
      if (lockoutDiv > bestDivisionReached) {
        bestDivisionReached = lockoutDiv;
      }
      if ((dailyLockoutRecord.peligroAcumulado ?? 0) > bestTotalPeligro) {
        bestTotalPeligro = dailyLockoutRecord.peligroAcumulado ?? 0;
      }
    }

    for (const entry of hallOfFame) {
      if (!entry.isDaily) continue;
      if (entry.matchesWon > bestMatchesWon) {
        bestMatchesWon = entry.matchesWon;
      }
      if (entry.divisionReached > bestDivisionReached) {
        bestDivisionReached = entry.divisionReached;
      }
      if ((entry.totalPeligro ?? 0) > bestTotalPeligro) {
        bestTotalPeligro = entry.totalPeligro ?? 0;
      }
    }

    const streak = activeDailyStreakResult?.state ?? effectiveDailyStreak;
    return {
      bestMatchesWon,
      bestDivisionReached,
      bestTotalPeligro: Math.round(bestTotalPeligro),
      currentStreak: streak.currentStreak,
      bestStreak: streak.bestStreak,
    };
  }, [
    hallOfFame,
    dailyLockoutRecord,
    runState.isDailyChallenge,
    runState.matchesWon,
    runState.division,
    runState.totalPeligro,
    activeDailyStreakResult,
    effectiveDailyStreak,
  ]);

  const handleOpenOwnProfile = useCallback(async () => {
    try {
      const profile = await backend.getProfile();
      setManagerProfileTarget({
        userId: profile.guestId,
        managerName: profile.nickname,
        country: profile.countryCode,
        countryFlag: profile.countryFlag,
        isCurrentUser: true,
      });
    } catch {
      setManagerProfileTarget({
        userId: '',
        isCurrentUser: true,
      });
    }
  }, []);

  useEffect(() => {
    const historyMax = runState.matchState.history.reduce(
      (max, rec) => Math.max(max, rec.duel?.peligro ?? 0),
      0
    );
    setUiRunMeta((prev) => {
      if (prev.runSeed !== runState.runSeed) {
        const fresh: UiRunMeta = {
          runSeed: runState.runSeed,
          baselineDiscoveredPerkIds: loadDiscoveredPerkIds(),
          bestPlayPeligro: historyMax,
          previousBestStats: computePreviousBestStats(),
        };
        saveUiRunMeta(fresh);
        return fresh;
      }
      if (historyMax > prev.bestPlayPeligro) {
        const updated: UiRunMeta = { ...prev, bestPlayPeligro: historyMax };
        saveUiRunMeta(updated);
        return updated;
      }
      return prev;
    });
  }, [runState.runSeed, runState.matchState.history]);

  const isDefeatOrGameOver =
    appView === 'game' &&
    ((runState.phase === 'POST_MATCH' && runState.matchState.status === 'DERROTA') ||
      runState.phase === 'GAME_OVER');

  const defeatPreviousBest = useMemo(() => {
    if (!isDefeatOrGameOver) return 0;
    const existing = loadBestRecordStorage();
    if (existing && existing.lastRunSeed === runState.runSeed) {
      return existing.previousBestBeforeRun;
    }
    const hofBest = hallOfFame.reduce(
      (max, entry) => Math.max(max, entry.matchesWon ?? 0),
      0
    );
    return Math.max(existing?.bestMatchesWon ?? 0, hofBest, 0);
  }, [isDefeatOrGameOver, runState.runSeed, hallOfFame]);

  useEffect(() => {
    if (!isDefeatOrGameOver) return;
    const existing = loadBestRecordStorage();
    if (existing && existing.lastRunSeed === runState.runSeed) return;
    saveBestRecordStorage({
      bestMatchesWon: Math.max(defeatPreviousBest, runState.matchesWon),
      previousBestBeforeRun: defeatPreviousBest,
      lastRunSeed: runState.runSeed,
    });
  }, [isDefeatOrGameOver, defeatPreviousBest, runState.matchesWon, runState.runSeed]);

  useEffect(() => {
    if (showingArenaImpact) return;
    let dangerTimer: number | undefined;
    if (runState.lives < prevLivesRef.current) {
      setDangerVignette(true);
      dangerTimer = window.setTimeout(() => {
        setDangerVignette(false);
      }, 1350);
    }
    prevLivesRef.current = runState.lives;
    return () => {
      if (dangerTimer) window.clearTimeout(dangerTimer);
    };
  }, [runState.lives, showingArenaImpact]);

  const headerCoins =
    runState.phase === 'POST_MATCH' &&
    !showingArenaImpact &&
    runState.matchState.status === 'VICTORIA' &&
    runState.lastRewards
      ? runState.coins + runState.lastRewards.totalCoinsEarned
      : runState.coins;

  useEffect(() => {
    let coinTimer: number | undefined;
    if (headerCoins !== prevCoinsRef.current) {
      setCoinHudPop(headerCoins > prevCoinsRef.current ? 'up' : 'down');
      coinTimer = window.setTimeout(() => setCoinHudPop(null), 520);
    }
    prevCoinsRef.current = headerCoins;
    return () => {
      if (coinTimer) window.clearTimeout(coinTimer);
    };
  }, [headerCoins]);

  useEffect(() => {
    const seed = runState.matchState.config.seed;
    const user = runState.matchState.golesUsuario;
    const rival = runState.matchState.golesRival;
    let scoreTimer: number | undefined;
    if (
      prevScoreRef.current.seed === seed &&
      (user !== prevScoreRef.current.user || rival !== prevScoreRef.current.rival)
    ) {
      setScoreHudPop(true);
      scoreTimer = window.setTimeout(() => setScoreHudPop(false), 420);
    }
    prevScoreRef.current = { user, rival, seed };
    return () => {
      if (scoreTimer) window.clearTimeout(scoreTimer);
    };
  }, [
    runState.matchState.config.seed,
    runState.matchState.golesUsuario,
    runState.matchState.golesRival,
  ]);

  const handleRestartRun = useCallback(() => {
    isMutatorTestRef.current = false;
    const nextSeed = createRandomRunSeed();
    const baseRun = createInitialRun(nextSeed);
    const nextMeta: UiRunMeta = {
      runSeed: baseRun.runSeed,
      baselineDiscoveredPerkIds: loadDiscoveredPerkIds(),
      bestPlayPeligro: 0,
      previousBestStats: computePreviousBestStats(),
    };
    saveUiRunMeta(nextMeta);
    setUiRunMeta(nextMeta);
    runRngRef.current = new RogueFutRng(baseRun.runSeed);
    matchRngRef.current = new RogueFutRng(baseRun.matchState.config.seed);
    decisionLogRef.current = [];
    setDailyVerificationResult(null);
    setDailyVerificationOpen(false);
    setShowingArenaImpact(false);
    setAcknowledgedExtraTimeSeed(null);
    setLastSubmittedRank(null);
    commitRun(baseRun);
  }, [commitRun]);

  const handleNewCareer = useCallback(() => {
    clearSavedRun();
    setHasSavedRun(false);
    setHasObsoleteSavedRun(false);
    handleRestartRun();
    setAppView('game');
  }, [handleRestartRun]);

  const handleDismissObsoleteSavedRun = useCallback(() => {
    clearSavedRun();
    setHasSavedRun(false);
    setHasObsoleteSavedRun(false);
  }, []);

  const handleContinueRun = useCallback(() => {
    const saved = loadSavedRun();
    if (!saved) {
      handleNewCareer();
      return;
    }
    setUiRunMeta(loadUiRunMeta(saved.runState.runSeed));
    runRngRef.current = new RogueFutRng(saved.runRngMasterSeed, saved.runRngSnapshot);
    matchRngRef.current = new RogueFutRng(saved.matchRngMasterSeed, saved.matchRngSnapshot);
    decisionLogRef.current = [...saved.decisionLog];
    commitRun(saved.runState);
    setAppView('game');
  }, [commitRun, handleNewCareer]);

  const handleStartDailyChallenge = useCallback(() => {
    isMutatorTestRef.current = false;
    const existingLock = loadDailyLockoutRecord(dailyMeta.dateKey);
    if (existingLock) {
      setDailyLockoutRecord(existingLock);
      return;
    }
    const streakResult = recordDailyChallengeStarted(dailyMeta.dateKey);
    setDailyStreakState(streakResult.state);
    setActiveDailyStreakResult(streakResult);
    const dailyRun = createDailyRun(dailyMeta.dateKey);
    const nextMeta: UiRunMeta = {
      runSeed: dailyRun.runSeed,
      baselineDiscoveredPerkIds: loadDiscoveredPerkIds(),
      bestPlayPeligro: 0,
      previousBestStats: computePreviousBestStats(),
    };
    saveUiRunMeta(nextMeta);
    setUiRunMeta(nextMeta);
    runRngRef.current = new RogueFutRng(dailyRun.runSeed);
    matchRngRef.current = new RogueFutRng(dailyRun.matchState.config.seed);
    decisionLogRef.current = [];
    setDailyVerificationResult(null);
    setDailyVerificationOpen(false);
    setDailyModalOpen(false);
    setShowingArenaImpact(false);
    setAcknowledgedExtraTimeSeed(null);
    setLastSubmittedRank(null);
    commitRun(dailyRun);
    setAppView('game');
  }, [commitRun, dailyMeta.dateKey]);

  const handleLaunchMutatorTest = useCallback(
    (modifierId: DailyModifierId) => {
      isMutatorTestRef.current = true;
      const testRun = createDailyRun(dailyMeta.dateKey, modifierId);
      const nextMeta: UiRunMeta = {
        runSeed: testRun.runSeed,
        baselineDiscoveredPerkIds: loadDiscoveredPerkIds(),
        bestPlayPeligro: 0,
        previousBestStats: computePreviousBestStats(),
      };
      saveUiRunMeta(nextMeta);
      setUiRunMeta(nextMeta);
      runRngRef.current = new RogueFutRng(testRun.runSeed);
      matchRngRef.current = new RogueFutRng(testRun.matchState.config.seed);
      decisionLogRef.current = [];
      setDailyVerificationResult(null);
      setDailyVerificationOpen(false);
      setDailyModalOpen(false);
      setShowingArenaImpact(false);
      setAcknowledgedExtraTimeSeed(null);
      setLastSubmittedRank(null);
      commitRun(testRun);
      setAppView('game');
    },
    [commitRun, dailyMeta.dateKey]
  );

  const handleResetAllData = useCallback(() => {
    clearSavedRun();
    clearDiscoveredPerks();
    clearDailyStreakState();
    clearLocalBackendRuns();
    guidedTutorial.resetToUnseen();
    try {
      localStorage.removeItem(HALL_OF_FAME_KEY);
      localStorage.removeItem(BEST_RECORD_KEY);
      localStorage.removeItem(UI_RUN_META_KEY);
      localStorage.removeItem(DAILY_LOCKOUT_STORAGE_KEY);
    } catch {
      // ignore
    }
    setHasSavedRun(false);
    setHasObsoleteSavedRun(false);
    setHallOfFame([]);
    setDailyLockoutRecord(null);
    setDailyStreakState(INITIAL_DAILY_STREAK_STATE);
    setActiveDailyStreakResult(null);
    setDiscoveredPerkIds([]);
    setLastSubmittedRank(null);
    setUiRunMeta({
      runSeed: runStateRef.current.runSeed,
      baselineDiscoveredPerkIds: [],
      bestPlayPeligro: 0,
      previousBestStats: {
        matchesWon: 0,
        divisionsCleared: 0,
        totalPeligro: 0,
        totalGoalsScored: 0,
      },
    });
  }, [dailyMeta.dateKey, guidedTutorial.resetToUnseen]);

  const verifyAndSubmitRun = useCallback(
    (
      finalRun: RunState,
      onServerResolved?: (result: {
        status: SubmitRunStatus;
        errorCode?: SubmitRunErrorCode;
        message: string;
        isOfflineFallback?: boolean;
        errorMessage?: string | null;
      }) => void
    ): VerificationResult => {
      const verification = verifyRun({
        versionContenido: CONTENT_VERSION,
        versionReglas: RULES_VERSION,
        semilla: finalRun.runSeed,
        esRetoDiario: Boolean(finalRun.isDailyChallenge),
        decisiones: [...decisionLogRef.current],
        resumenCliente: {
          partidosGanados: finalRun.matchesWon,
          divisionesSuperadas: finalRun.divisionsCleared ?? 0,
          peligroAcumulado: round2(finalRun.totalPeligro ?? 0),
          golesTotales: finalRun.totalGoalsScored,
          faseFinal: finalRun.phase,
        },
      });

      if (verification.valida) {
        const submissionKey = `${finalRun.runSeed}:${finalRun.phase}:${finalRun.division}:${verification.hashCriptografico}`;
        if (!submittedRunKeysRef.current.has(submissionKey)) {
          submittedRunKeysRef.current.add(submissionKey);
          void (async () => {
            try {
              const profile = await backend.getProfile();
              const submittedRun = buildSubmittedRunFromState(
                finalRun,
                verification,
                profile,
                decisionLogRef.current
              );
              const submitResult = await backend.submitRun(submittedRun);
              const targetScope: RankingScope = finalRun.isDailyChallenge
                ? 'DAILY'
                : 'MUNDIAL';
              const rankValue = submitResult.ranks[targetScope];
              setLastSubmittedRank({
                runSeed: finalRun.runSeed,
                scope: targetScope,
                rank:
                  typeof rankValue === 'number' && rankValue >= 1
                    ? rankValue
                    : null,
                submitStatus: submitResult.status,
                submitErrorCode: submitResult.errorCode,
                isPersonalBest: submitResult.isPersonalBest,
                isOfflineFallback: submitResult.isOfflineFallback,
                errorMessage: submitResult.errorMessage,
              });
              onServerResolved?.({
                status: submitResult.status,
                errorCode: submitResult.errorCode,
                message: submitResult.message,
                isOfflineFallback: submitResult.isOfflineFallback,
                errorMessage: submitResult.errorMessage,
              });
            } catch (err) {
              const errorMessage =
                err instanceof Error ? err.message : t('app.error.submitRun');
              onServerResolved?.({
                status: finalRun.isDailyChallenge ? 'DAILY_REJECTED' : 'NOT_PERSONAL_BEST',
                message: errorMessage,
                isOfflineFallback: true,
                errorMessage,
              });
            }
          })();
        }
      }

      return verification;
    },
    [t]
  );

  const finalizeAndVerifyDailyRun = useCallback(
    (finalRun: RunState) => {
      if (!finalRun.isDailyChallenge || !finalRun.dailyChallenge) return;
      // Si es una run de prueba lanzada desde Consola de Tests, no enviar ni bloquear el intento oficial diario
      if (isMutatorTestRef.current) {
        setDailyServerSync(null);
        return;
      }

      const buildAttemptRecord = (
        verification: VerificationResult,
        verified: boolean,
        invalidReason: string | null
      ): DailyAttemptRecord => ({
        dateKey: finalRun.dailyChallenge!.dateKey,
        dailySeed: finalRun.dailyChallenge!.dailySeed,
        modifierTitle: finalRun.dailyChallenge!.modifierTitle,
        modifierDescription: finalRun.dailyChallenge!.modifierDescription,
        completedAtIso: new Date().toISOString(),
        verified,
        hashCriptografico: verification.hashCriptografico,
        partidosGanados: verification.resumenVerificado.partidosGanados,
        divisionesSuperadas: verification.resumenVerificado.divisionesSuperadas,
        peligroAcumulado: verification.resumenVerificado.peligroAcumulado,
        golesTotales: verification.resumenVerificado.golesTotales,
        decisionesCount: verification.decisionesValidadas,
        invalidReason,
      });

      let localVerification: VerificationResult | null = null;
      localVerification = verifyAndSubmitRun(finalRun, (serverRes) => {
        if (!localVerification) return;
        if (serverRes.isOfflineFallback) {
          setDailyServerSync({
            state: 'offline',
            message: serverRes.errorMessage ?? serverRes.message,
          });
          const rec = buildAttemptRecord(
            localVerification,
            false,
            serverRes.errorMessage ?? t('app.error.serverOffline')
          );
          saveDailyLockoutRecord(rec);
          setDailyLockoutRecord(rec);
        } else if (serverRes.status === 'DAILY_REJECTED') {
          setDailyServerSync({
            state: 'rejected',
            errorCode: serverRes.errorCode as DailySubmitErrorCode | undefined,
            message: serverRes.message,
          });
          const rec = buildAttemptRecord(
            localVerification,
            false,
            serverRes.message
          );
          saveDailyLockoutRecord(rec);
          setDailyLockoutRecord(rec);
        } else if (serverRes.status === 'DAILY_ALREADY_PLAYED') {
          setDailyServerSync({
            state: 'already_played',
            message: serverRes.message,
          });
          const rec = buildAttemptRecord(localVerification, true, null);
          saveDailyLockoutRecord(rec);
          setDailyLockoutRecord(rec);
        } else {
          setDailyServerSync({
            state: 'verified',
            message: serverRes.message,
          });
          const rec = buildAttemptRecord(localVerification, true, null);
          saveDailyLockoutRecord(rec);
          setDailyLockoutRecord(rec);
        }
      });

      if (localVerification.valida) {
        setDailyServerSync({ state: 'pending' });
      } else {
        setDailyServerSync({
          state: 'rejected',
          message: localVerification.motivoInvalidez,
        });
      }

      const initialRecord = buildAttemptRecord(
        localVerification,
        false,
        localVerification.valida
          ? t('app.daily.pendingVerification')
          : localVerification.motivoInvalidez
      );
      saveDailyLockoutRecord(initialRecord);
      setDailyLockoutRecord(initialRecord);
      setDailyVerificationResult(localVerification);
      setDailyVerificationOpen(true);
    },
    [verifyAndSubmitRun, t]
  );

  const abandonActiveRunToGameOver = useCallback((): boolean => {
    let targetRun: RunState | null = null;
    if (appView === 'game' && runStateRef.current.phase !== 'GAME_OVER') {
      targetRun = runStateRef.current;
    } else {
      const saved = loadSavedRun();
      if (saved && saved.runState.phase !== 'GAME_OVER') {
        targetRun = saved.runState;
        decisionLogRef.current = [...saved.decisionLog];
        setUiRunMeta(loadUiRunMeta(saved.runState.runSeed));
      }
    }

    clearSavedRun();
    setHasSavedRun(false);
    setHasObsoleteSavedRun(false);

    if (targetRun && targetRun.matchesWon >= 1) {
      setShowingArenaImpact(false);
      recordDecision({ tipo: 'ABANDONAR_RUN' });
      const ended = abandonRunToGameOver(targetRun);
      commitRun(ended);
      setAppView('game');
      if (ended.isDailyChallenge) {
        finalizeAndVerifyDailyRun(ended);
      } else {
        verifyAndSubmitRun(ended);
      }
      return true;
    }

    return false;
  }, [
    appView,
    commitRun,
    finalizeAndVerifyDailyRun,
    recordDecision,
    verifyAndSubmitRun,
  ]);

  const handleAbandonRun = useCallback(() => {
    if (abandonActiveRunToGameOver()) return;
    handleRestartRun();
    setAppView('menu');
  }, [abandonActiveRunToGameOver, handleRestartRun]);

  const handleNewRunFromMenu = useCallback(() => {
    if (abandonActiveRunToGameOver()) return;
    handleNewCareer();
  }, [abandonActiveRunToGameOver, handleNewCareer]);

  const handleToggleCard = useCallback(
    (cardId: string) => {
      commitRun(runToggleCardSelection(runStateRef.current, cardId));
    },
    [commitRun]
  );

  const handleInsertCardAt = useCallback(
    (cardId: string, insertIndex?: number) => {
      commitRun(runInsertCardAt(runStateRef.current, cardId, insertIndex));
    },
    [commitRun]
  );

  const handleSwapSelectedCards = useCallback(
    (fromIndex: number, toIndex: number) => {
      commitRun(runSwapSelectedCards(runStateRef.current, fromIndex, toIndex));
    },
    [commitRun]
  );

  const handleRemoveSelectedCard = useCallback(
    (cardId: string) => {
      commitRun(runRemoveSelectedCard(runStateRef.current, cardId));
    },
    [commitRun]
  );

  const handleClearSelection = useCallback(() => {
    commitRun(runClearCardSelection(runStateRef.current));
  }, [commitRun]);

  const handleReorderPerks = useCallback(
    (fromIndex: number, toIndex: number) => {
      playPerkShiftFx(soundEnabled);
      recordDecision({ tipo: 'REORDENAR_PERKS', desde: fromIndex, hasta: toIndex });
      commitRun(runReorderPerks(runStateRef.current, fromIndex, toIndex));
    },
    [commitRun, recordDecision, soundEnabled]
  );

  const handleActivateInyeccion = useCallback(
    (targetCardIds?: string[]) => {
      recordDecision({ tipo: 'ACTIVAR_INYECCION', targetCardIds });
      const next = runActivateInyeccion(runStateRef.current, targetCardIds);
      registerDiscoveredPerks(next.perks);
      commitRun(next);
    },
    [commitRun, recordDecision, registerDiscoveredPerks]
  );

  const handleActivateSuero = useCallback(
    (targetCardId?: string) => {
      recordDecision({ tipo: 'ACTIVAR_SUERO', targetCardId });
      const next = runActivateSuero(runStateRef.current, targetCardId);
      registerDiscoveredPerks(next.perks);
      commitRun(next);
    },
    [commitRun, recordDecision, registerDiscoveredPerks]
  );

  const handleSellPerk = useCallback(
    (slotIndex: number) => {
      playShopCoinFx(soundEnabledRef.current);
      recordDecision({ tipo: 'VENDER_PERK', hueco: slotIndex });
      commitRun(runSellPerk(runStateRef.current, slotIndex));
    },
    [commitRun, recordDecision]
  );

  const handleChooseStarterPerk = useCallback(
    (perkId: string) => {
      recordDecision({ tipo: 'ELEGIR_PERK_INICIAL', perkId });
      const next = chooseStarterPerk(runStateRef.current, perkId);
      registerDiscoveredPerks(next.perks);
      commitRun(next);
    },
    [commitRun, recordDecision, registerDiscoveredPerks]
  );

  const handleSelectStarterFormation = useCallback(
    (formation: FormationId) => {
      const cur = runStateRef.current;
      if (
        cur.isDailyChallenge ||
        cur.phase !== 'PRE_MATCH' ||
        cur.division !== 1 ||
        cur.matchNumber !== 1 ||
        cur.retryCount !== 0
      ) {
        return;
      }
      if (cur.formation === formation) return;
      recordDecision({ tipo: 'ELEGIR_FORMACION_INICIAL', formacion: formation });
      commitRun(chooseStarterFormation(cur, formation));
    },
    [commitRun, recordDecision]
  );

  const handleStartPreMatch = useCallback(() => {
    recordDecision({ tipo: 'INICIAR_PARTIDO' });
    const { readyRun, matchRng } = kickoffMatch(runStateRef.current);
    matchRngRef.current = matchRng;
    setShowingArenaImpact(false);
    setAcknowledgedExtraTimeSeed(null);
    commitRun(readyRun);
  }, [commitRun, recordDecision]);

  const handleEmergencyLastBreath = useCallback(() => {
    recordDecision({ tipo: 'ULTIMO_ALIENTO' });
    commitRun(runEmergencyLastBreath(runStateRef.current));
  }, [commitRun, recordDecision]);

  const handleSelectRevulsivo = useCallback(
    (slotIndex: number | null) => {
      const next = runSelectRevulsivo(runStateRef.current, slotIndex);
      commitRun(next);
    },
    [commitRun]
  );

  const handleExecuteDuel = useCallback((): ChanceRecord | null => {
    const cur = runStateRef.current;
    const indiceAtaque = cur.matchState.history.length + 1;
    const cardIds = [...(cur.matchState.selectedCardIds ?? [])];
    const revulsivoSlot = cur.matchState.pendingChance?.revulsivoSlotIndex ?? null;
    recordDecision({
      tipo: 'EJECUTAR_ATAQUE',
      indiceAtaque,
      cardIds,
      revulsivoSlot,
    });

    const next = runResolveDuel(cur, matchRngRef.current);
    registerDiscoveredPerks(cur.perks);
    setShowingArenaImpact(true);
    commitRun(next);
    return next.matchState.history[next.matchState.history.length - 1] ?? null;
  }, [commitRun, recordDecision, registerDiscoveredPerks]);

  const handleAdvanceAfterShot = useCallback(() => {
    setShowingArenaImpact(false);
  }, []);

  const handleGoalCoinsBurst = useCallback(() => {
    setCoinHudPop('up');
    window.setTimeout(() => setCoinHudPop(null), 520);
  }, []);

  const handleProceedPostMatch = () => {
    recordDecision({ tipo: 'AVANZAR_POST_PARTIDO' });
    const next = proceedAfterPostMatch(runStateRef.current, runRngRef.current);
    if (next.phase === 'PRE_MATCH') {
      const { readyRun, matchRng } = kickoffMatch(next);
      matchRngRef.current = matchRng;
      setShowingArenaImpact(false);
      setAcknowledgedExtraTimeSeed(null);
      commitRun(readyRun);
      return;
    }
    setShowingArenaImpact(false);
    commitRun(next);
    if (next.phase === 'GAME_OVER') {
      if (next.isDailyChallenge) {
        finalizeAndVerifyDailyRun(next);
      } else {
        verifyAndSubmitRun(next);
      }
    } else if (!next.isDailyChallenge && next.phase === 'PROMOTED' && next.division >= 4) {
      verifyAndSubmitRun(next);
    }
  };

  const handleEnterShopAfterPromotion = () => {
    recordDecision({ tipo: 'ENTRAR_TIENDA_ASCENSO' });
    const next = enterShopAfterPromotion(runStateRef.current, runRngRef.current);
    setShowingArenaImpact(false);
    setAcknowledgedExtraTimeSeed(null);
    commitRun(next);
  };

  const handleAdvanceFromShop = () => {
    recordDecision({ tipo: 'SIGUIENTE_PARTIDO' });
    const nextPre = advanceFromShopToNextMatch(runStateRef.current);
    const { readyRun, matchRng } = kickoffMatch(nextPre);
    matchRngRef.current = matchRng;
    setShowingArenaImpact(false);
    setAcknowledgedExtraTimeSeed(null);
    commitRun(readyRun);
  };

  const handleRerollShop = () => {
    recordDecision({ tipo: 'REFRESCAR_TIENDA' });
    commitRun(rerollShopInRun(runStateRef.current, runRngRef.current));
  };

  const handleBuyShopCard = (offerId: string, replaceSquadIndex: number) => {
    recordDecision({ tipo: 'COMPRAR_CROMO_TIENDA', offerId, replaceSquadIndex });
    commitRun(buyShopCardAndReplace(runStateRef.current, offerId, replaceSquadIndex));
  };

  const handleBuyShopPerk = (offerId: string, replaceSlotIndex: number | null) => {
    recordDecision({ tipo: 'COMPRAR_PERK_TIENDA', offerId, replaceSlotIndex });
    const next = buyShopPerk(runStateRef.current, offerId, replaceSlotIndex);
    registerDiscoveredPerks(next.perks);
    commitRun(next);
  };

  const handleBuyBoosterPack = () => {
    recordDecision({ tipo: 'COMPRAR_SOBRE' });
    commitRun(buyBoosterPackInRun(runStateRef.current, runRngRef.current));
  };

  const handlePickPackCard = (packCardIndex: number, replaceSquadIndex: number) => {
    recordDecision({ tipo: 'ELEGIR_CROMO_SOBRE', packCardIndex, replaceSquadIndex });
    const next = pickCardFromBoosterPack(
      runStateRef.current,
      packCardIndex,
      replaceSquadIndex
    );
    if (next.phase === 'PRE_MATCH') {
      const { readyRun, matchRng } = kickoffMatch(next);
      matchRngRef.current = matchRng;
      setAcknowledgedExtraTimeSeed(null);
      commitRun(readyRun);
      return;
    }
    commitRun(next);
  };

  const handleDismissPack = () => {
    recordDecision({ tipo: 'DESCARTAR_SOBRE' });
    const next = dismissBoosterPack(runStateRef.current);
    if (next.phase === 'PRE_MATCH') {
      const { readyRun, matchRng } = kickoffMatch(next);
      matchRngRef.current = matchRng;
      setAcknowledgedExtraTimeSeed(null);
      commitRun(readyRun);
      return;
    }
    commitRun(next);
  };

  const handleRestockRevulsivo = (slotIndex: number) => {
    recordDecision({ tipo: 'REPONER_REVULSIVO', slotIndex });
    commitRun(restockRevulsivoInShop(runStateRef.current, slotIndex));
  };

  const handleLevelUpCard = (squadIndex: number) => {
    recordDecision({ tipo: 'ENTRENAR_CROMO', squadIndex });
    commitRun(levelUpCardInShop(runStateRef.current, squadIndex));
  };

  const handleApplySkipReward = (
    rewardType: SkipRewardType,
    foilTargetSquadIndex?: number
  ) => {
    recordDecision({
      tipo: 'SALTAR_TIENDA',
      rewardType,
      foilTargetSquadIndex,
    });
    const next = applySkipShopReward(
      runStateRef.current,
      rewardType,
      runRngRef.current,
      foilTargetSquadIndex
    );
    if (next.phase === 'PRE_MATCH') {
      const { readyRun, matchRng } = kickoffMatch(next);
      matchRngRef.current = matchRng;
      setAcknowledgedExtraTimeSeed(null);
      commitRun(readyRun);
      return;
    }
    commitRun(next);
  };

  const handleShopMoveSquadCard = (fromIndex: number, toIndex: number) => {
    const cur = runStateRef.current;
    recordDecision({
      tipo: 'MOVER_CROMO_PLANTILLA',
      desde: fromIndex,
      hasta: toIndex,
    });
    const nextSquad = moveArrayItem(cur.squad, fromIndex, toIndex);
    commitRun(syncPreMatchEdits(cur, nextSquad, cur.perks));
  };

  const handleShopMovePerk = (fromIndex: number, toIndex: number) => {
    playPerkShiftFx(soundEnabled);
    const cur = runStateRef.current;
    recordDecision({
      tipo: 'REORDENAR_PERKS',
      desde: fromIndex,
      hasta: toIndex,
    });
    const nextPerks = moveArrayItem(cur.perks, fromIndex, toIndex);
    commitRun(syncPreMatchEdits(cur, cur.squad, nextPerks));
  };

  const dailyStreakHeaderSlot: React.ReactNode = (
    <DailyStreakBadge
      variant="menu"
      currentStreak={effectiveDailyStreak.currentStreak}
      bestStreak={effectiveDailyStreak.bestStreak}
      lang={lang}
    />
  );

  // VISTA 1: MAIN MENU (Landing screen fitting 100dvh mobile)
  if (appView === 'menu') {
    const savedData = hasSavedRun ? loadSavedRun() : null;
    const savedSummary = savedData
      ? {
          division: savedData.runState.division,
          matchNumber: savedData.runState.matchNumber,
        }
      : null;

    return (
      <>
        <MainMenu
          hasSavedRun={hasSavedRun}
          hasObsoleteSavedRun={hasObsoleteSavedRun}
          savedRunSummary={savedSummary}
          dailyMeta={dailyMeta}
          dailyLockoutRecord={dailyLockoutRecord}
          dailyStreakSlot={dailyStreakHeaderSlot}
          serverClockOffsetMs={serverClockOffsetMs}
          onDailyRollover={refreshDailyDateKey}
          soundEnabled={soundEnabled || musicEnabled}
          onNewRun={handleNewRunFromMenu}
          onContinueRun={handleContinueRun}
          onDismissObsoleteSavedRun={handleDismissObsoleteSavedRun}
          onDailyChallenge={() => setDailyModalOpen(true)}
          onOpenAlbum={() => setAlbumOpen(true)}
          onToggleSound={() => {
            const next = !(soundEnabled || musicEnabled);
            setSoundEnabled(next);
            setMusicEnabled(next);
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenRankings={() => {
            setRankingsInitialTab('DAILY');
            setRankingsOpen(true);
          }}
          onOpenOwnProfile={() => void handleOpenOwnProfile()}
          onSelectManagerProfile={setManagerProfileTarget}
        />

        <AlbumModal
          isOpen={albumOpen}
          equippedPerks={runState.perks}
          discoveredPerkIds={discoveredPerkIds}
          activeFormation={runState.formation}
          lang={lang}
          onClose={() => setAlbumOpen(false)}
        />

        <DailyChallengeModal
          isOpen={dailyModalOpen}
          dailyMeta={dailyMeta}
          lockoutRecord={dailyLockoutRecord}
          isCurrentlyInDaily={false}
          personalStats={dailyPersonalStats}
          serverClockOffsetMs={serverClockOffsetMs}
          lang={lang}
          onStartDaily={handleStartDailyChallenge}
          onClose={() => setDailyModalOpen(false)}
        />

        <LeaderboardsModal
          isOpen={rankingsOpen}
          onClose={() => setRankingsOpen(false)}
          initialTab={rankingsInitialTab}
          lang={lang}
          hasSavedCareerRun={hasSavedRun || hasObsoleteSavedRun}
          onPlayCareer={() => {
            setRankingsOpen(false);
            handleNewCareer();
          }}
          onPlayDaily={() => {
            setRankingsOpen(false);
            if (!dailyLockoutRecord) {
              handleStartDailyChallenge();
            } else {
              setDailyModalOpen(true);
            }
          }}
          onSelectPlayer={setManagerProfileTarget}
          isNestedModalOpen={Boolean(managerProfileTarget)}
        />

        <ManagerProfileModal
          isOpen={Boolean(managerProfileTarget)}
          target={managerProfileTarget}
          lang={lang}
          onClose={() => setManagerProfileTarget(null)}
        />

        <SettingsModal
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((s) => !s)}
          sfxVolume={sfxVolume}
          onChangeSfxVolume={setSfxVolumeState}
          musicEnabled={musicEnabled}
          onToggleMusic={() => setMusicEnabled((m) => !m)}
          musicVolume={musicVolume}
          onChangeMusicVolume={setMusicVolumeState}
          onResetAllData={handleResetAllData}
          onReplayTutorial={handleReplayTutorial}
          hasActiveRun={hasSavedRun}
          onAbandonRun={handleAbandonRun}
          onLaunchMutatorTest={handleLaunchMutatorTest}
        />

        <TutorialWelcomeModal
          isOpen={guidedTutorial.shouldShowWelcome}
          onAccept={() => {
            guidedTutorial.acceptWelcome();
            handleNewCareer();
          }}
          onSkip={guidedTutorial.dismissWelcome}
        />

        <TutorialOverlay
          isActive={guidedTutorial.isActive}
          steps={guidedTutorial.steps}
          currentStepIndex={guidedTutorial.currentStepIndex}
          currentStep={guidedTutorial.currentStep}
          canGoBack={guidedTutorial.canGoBack}
          isLastStep={guidedTutorial.isLastStep}
          onNext={guidedTutorial.next}
          onBack={guidedTutorial.back}
          onSkip={guidedTutorial.skip}
          onStepUnavailable={guidedTutorial.handleStepUnavailable}
        />

        <TabletPortraitOverlay visible={isTabletPortrait} lang={lang} />
      </>
    );
  }

  // VISTA 2: IN-GAME SCREEN (Cleaned top bar, 100% focused on football)
  const divisionTier = t(getDivisionTierKey(runState.division));
  const divisionName = t(getDivisionNameKey(runState.division));
  const { matchState } = runState;
  const inGameArena =
    runState.phase === 'IN_MATCH' ||
    (runState.phase === 'POST_MATCH' && showingArenaImpact);
  const inPostSummary =
    (runState.phase === 'POST_MATCH' && !showingArenaImpact) ||
    runState.phase === 'PROMOTED' ||
    runState.phase === 'GAME_OVER';
  const showingGoldenGoalIntro =
    appView === 'game' &&
    runState.phase === 'IN_MATCH' &&
    runState.matchState.status === 'EXTRA_TIME' &&
    !showingArenaImpact &&
    acknowledgedExtraTimeSeed !== runState.matchState.config.seed &&
    (runState.matchState.selectedCardIds?.length ?? 0) === 0;

  const totalMatchesInDiv = getMatchesInDivision(runState.division);
  const isInitialRivalAdvantage =
    matchState.history.length === 0 &&
    matchState.golesUsuario === 0 &&
    matchState.golesRival > 0;
  const coinsShortLabel = t('common.coinsShort');
  const coinBadgePulseClass =
    coinHudPop === 'up'
      ? 'animate-coin-pop ring-2 ring-[#34d399] brightness-110'
      : coinHudPop === 'down'
      ? 'animate-coin-pop ring-2 ring-amber-200 brightness-110'
      : '';
  const headerTexts = {
    settingsAria: t('app.header.settingsAria'),
    settingsTitle: t('app.header.settingsTitle'),
    homeAria: t('app.header.homeAria'),
    homeTitle: t('app.header.homeTitle'),
    menuLabel: t('common.menu'),
    scoreUserLabel: t('common.you'),
    scoreRivalLabel: t('common.rival'),
    scoreAria: (user: number, rival: number) =>
      isInitialRivalAdvantage
        ? t('app.header.scoreRivalAdvantage', { user, rival })
        : t('app.header.scoreAria', { user, rival }),
    coinsAria: (coins: number) => t('app.header.coinsAria', { coins }),
    divisionShort: (match: number, total: number) =>
      t('app.header.divisionShort', { tier: divisionTier, match, total }),
    infiniteShort: (season: number, match: number, total: number) =>
      t('app.header.infiniteShort', { season, match, total }),
    divisionMatchAria: (match: number, total: number) =>
      t('app.header.divisionMatchAria', { tier: divisionTier, match, total }),
    infiniteMatchAria: (season: number, match: number, total: number) =>
      t('app.header.infiniteMatchAria', { season, match, total }),
  };
  const perksBarLocked =
    runState.phase === 'STARTER_PICK' ||
    inPostSummary ||
    showingArenaImpact ||
    showingGoldenGoalIntro;
  const activeDailyMod =
    runState.isDailyChallenge && runState.dailyChallenge
      ? getDailyModifierTexts(runState.dailyChallenge.modifierId, lang)
      : null;

  const landscapeTopBar =
    isMobileLandscape && inGameArena ? (
      <div className="h-[42px] shrink-0 rounded-xl border border-[#ffd700]/30 bg-black/80 px-1.5 flex items-center justify-between gap-1.5 min-w-0">
        <div className="flex items-center gap-1 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => setAppView('menu')}
            aria-label={headerTexts.homeAria}
            title={headerTexts.homeTitle}
            className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-[#051d10]/85 hover:bg-[#0b3d22] active:scale-95 border border-[#ffd700]/35 hover:border-[#ffd700]/65 text-[#ffd700] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
          </button>

          <div
            aria-label={headerTexts.scoreAria(matchState.golesUsuario, matchState.golesRival)}
            className={`gpu-layer inline-flex items-center gap-1 px-2 h-9 rounded-lg bg-[#051d10]/90 border border-white/20 font-display text-sm font-black tabular-nums whitespace-nowrap shrink-0 ${
              scoreHudPop ? 'animate-score-pop' : ''
            }`}
          >
            <span className="hidden min-[760px]:inline text-[11px] font-bold tracking-wider text-[#34d399]/85 mr-0.5">
              {headerTexts.scoreUserLabel}
            </span>
            <span className="text-[#34d399]">{matchState.golesUsuario}</span>
            <span className="text-slate-400">–</span>
            <span className="text-[#ff6b6b]">{matchState.golesRival}</span>
            <span className="hidden min-[760px]:inline text-[11px] font-bold tracking-wider text-[#ff6b6b]/85 ml-0.5">
              {headerTexts.scoreRivalLabel}
            </span>
          </div>

          <div
            aria-label={headerTexts.coinsAria(headerCoins)}
            className={`gpu-layer inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308] border-2 border-[#fffbeb]/85 shadow-[0_2px_10px_rgba(250,204,21,0.4)] font-mono-tabular text-sm font-black text-slate-950 whitespace-nowrap shrink-0 transition-all ${coinBadgePulseClass}`}
          >
            <Coins className="w-4 h-4 text-amber-950 shrink-0" aria-hidden="true" />
            <span>{headerCoins}</span>
            <span className="text-[10px] font-extrabold tracking-wide opacity-85">{coinsShortLabel}</span>
          </div>

          {activeDailyMod && (
            <span
              title={`${activeDailyMod.title} · ${activeDailyMod.description}`}
              className="hidden min-[800px]:inline-flex items-center gap-1 px-1.5 h-7 rounded-md bg-[#00f0ff] text-slate-950 font-mono-tabular font-black text-[11px] shrink-0"
            >
              {t('app.daily.tagShort')}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 flex items-center justify-start min-[780px]:justify-center overflow-x-auto no-scrollbar">
          <CompactPerksBar
            perks={runState.perks}
            maxSlots={runState.maxPerkSlots}
            lang={lang}
            locked={perksBarLocked}
            isHomeGame={runState.opponent?.isHomeGame}
            inyeccionUsed={Boolean(matchState.inyeccionUsedThisMatch)}
            sueroUsed={Boolean(matchState.sueroUsedThisMatch)}
            exhaustedCount={matchState.exhaustedCardIds?.length ?? 0}
            totalRunGoals={getLiveTotalRunGoals(runState)}
            onTriggerInyeccion={handleActivateInyeccion}
            onTriggerSuero={handleActivateSuero}
            onReorderPerks={inGameArena ? handleReorderPerks : handleShopMovePerk}
            onSellPerk={handleSellPerk}
          />
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label={headerTexts.settingsAria}
          title={headerTexts.settingsTitle}
          className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-[#051d10]/85 hover:bg-[#0b3d22] active:scale-95 border border-white/15 hover:border-[#ffd700]/50 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <Settings className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    ) : null;

  return (
    <div
      className={`pc-viewport-lock h-[100dvh] max-h-[100dvh] overflow-hidden pc:h-[100dvh] pc:max-h-[100dvh] pc:overflow-hidden pb-[env(safe-area-inset-bottom)] ${
        isMobileLandscape
          ? 'pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]'
          : 'pc:pl-[env(safe-area-inset-left)] pc:pr-[env(safe-area-inset-right)]'
      } stadium-felt-bg text-slate-100 flex flex-col relative overflow-x-hidden`}
    >
      {/* Viñeta de peligro carmesí al perder la vida única */}
      {dangerVignette && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 animate-danger-vignette shadow-[inset_0_0_140px_rgba(185,28,28,0.92)] bg-[radial-gradient(circle_at_50%_50%,transparent_48%,rgba(127,29,29,0.68)_100%)]"
        />
      )}

      {/* Líneas de cal blanca memoizadas del terreno de juego */}
      <StadiumBackground />

      {/* BARRA SUPERIOR DE JUEGO LIMPIA Y ENFOCADA */}
      {isMobileLandscape ? (
        !inGameArena ? (
          <header
            className="relative z-10 min-h-[44px] shrink-0 border-b border-[#ffd700]/30 bg-black/85 pt-[env(safe-area-inset-top)]"
          >
            <div className="min-h-[44px] px-2 flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setAppView('menu')}
                  aria-label={headerTexts.homeAria}
                  title={headerTexts.homeTitle}
                  className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-[#051d10]/85 hover:bg-[#0b3d22] active:scale-95 border border-[#ffd700]/35 text-[#ffd700] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Home className="w-4 h-4" aria-hidden="true" />
                </button>

                <div className="inline-flex items-center gap-1.5 px-2 h-8 rounded-lg bg-[#051d10]/85 border border-white/15 text-xs font-bold text-white whitespace-nowrap shrink-0">
                  <Trophy
                    className={`w-3.5 h-3.5 shrink-0 ${
                      runState.hasContinentalTrophy ? 'text-[#00f0ff]' : 'text-[#ffd700]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {runState.isInfiniteMode
                      ? headerTexts.infiniteShort(
                          runState.infiniteSeason,
                          runState.matchNumber,
                          totalMatchesInDiv
                        )
                      : headerTexts.divisionShort(
                          runState.matchNumber,
                          totalMatchesInDiv
                        )}
                  </span>
                </div>

                <div
                  aria-label={headerTexts.coinsAria(headerCoins)}
                  className={`gpu-layer inline-flex items-center gap-1.5 px-2.5 h-8 rounded-xl bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308] border-2 border-[#fffbeb]/85 shadow-[0_2px_10px_rgba(250,204,21,0.4)] font-mono-tabular text-sm font-black text-slate-950 whitespace-nowrap shrink-0 transition-all ${coinBadgePulseClass}`}
                >
                  <Coins className="w-4 h-4 text-amber-950 shrink-0" aria-hidden="true" />
                  <span>{headerCoins}</span>
                  <span className="text-[10px] font-extrabold tracking-wide opacity-85">{coinsShortLabel}</span>
                </div>
              </div>

              <div className="flex-1 min-w-0 flex items-center justify-start min-[760px]:justify-center overflow-x-auto no-scrollbar">
                <CompactPerksBar
                  perks={runState.perks}
                  maxSlots={runState.maxPerkSlots}
                  lang={lang}
                  locked={perksBarLocked}
                  isHomeGame={runState.opponent?.isHomeGame}
                  inyeccionUsed={Boolean(matchState.inyeccionUsedThisMatch)}
                  sueroUsed={Boolean(matchState.sueroUsedThisMatch)}
                  exhaustedCount={matchState.exhaustedCardIds?.length ?? 0}
                  totalRunGoals={getLiveTotalRunGoals(runState)}
                  onTriggerInyeccion={handleActivateInyeccion}
                  onTriggerSuero={handleActivateSuero}
                  onReorderPerks={inGameArena ? handleReorderPerks : handleShopMovePerk}
                  onSellPerk={handleSellPerk}
                />
              </div>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={headerTexts.settingsAria}
                title={headerTexts.settingsTitle}
                className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-[#051d10]/85 hover:bg-[#0b3d22] active:scale-95 border border-white/15 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Settings className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </header>
        ) : null
      ) : (
        <header
          className="relative z-10 border-b border-[#ffd700]/30 md:border-b-2 md:border-white/15 bg-gradient-to-b from-[#072916]/95 via-[#051d10]/95 to-black/95 md:bg-none md:bg-black/85 shrink-0 pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
        >
          {/* Móvil (< 768px): barra compacta (~83 px), simétrica y alineada con tarjetas inferiores (px-2) */}
          <div className="mobile-landscape-header md:hidden max-w-[1280px] mx-auto px-2 py-[3px] flex flex-col gap-1">
            {/* Fila 1 (40 px): Inicio a la izquierda, Marcador protagonista en el centro, Ajustes a la derecha */}
            <div className="h-10 flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setAppView('menu')}
                  aria-label={headerTexts.homeAria}
                  title={headerTexts.homeTitle}
                  className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-[#051d10]/85 hover:bg-[#0b3d22] active:scale-95 border border-[#ffd700]/30 hover:border-[#ffd700]/60 text-[#ffd700] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Home className="w-5 h-5" aria-hidden="true" />
                </button>
                {dailyStreakHeaderSlot ? (
                  <div className="shrink-0" data-streak-slot="header">
                    {dailyStreakHeaderSlot}
                  </div>
                ) : null}
              </div>

              {inGameArena ? (
                <div
                  aria-label={headerTexts.scoreAria(matchState.golesUsuario, matchState.golesRival)}
                  className={`gpu-layer flex items-center justify-center gap-2.5 min-w-0 ${
                    scoreHudPop ? 'animate-score-pop' : ''
                  }`}
                >
                  <div className="flex flex-col items-center leading-none">
                    <span className="text-[11px] leading-none font-bold tracking-wider uppercase text-[#34d399]/85">
                      {headerTexts.scoreUserLabel}
                    </span>
                    <span className="font-display text-[25px] leading-[1.05] font-black tabular-nums text-[#34d399]">
                      {matchState.golesUsuario}
                    </span>
                  </div>
                  <span className="font-display text-xl leading-none font-bold text-slate-400 pt-2">
                    –
                  </span>
                  <div className="flex flex-col items-center leading-none">
                    <span className="text-[11px] leading-none font-bold tracking-wider uppercase text-[#ff6b6b]/85">
                      {headerTexts.scoreRivalLabel}
                    </span>
                    <span className="font-display text-[25px] leading-[1.05] font-black tabular-nums text-[#ff6b6b]">
                      {matchState.golesRival}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex-1" />
              )}

              <div className="flex items-center justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label={headerTexts.settingsAria}
                  title={headerTexts.settingsTitle}
                  className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-[#051d10]/85 hover:bg-[#0b3d22] active:scale-95 border border-white/15 hover:border-[#ffd700]/50 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Settings className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Fila 2 (32 px): división flexible, monedas compactas y perks en una sola fila sin desbordes */}
            <div className="h-8 flex items-center gap-1.5 min-w-0 overflow-visible">
              <div
                aria-label={
                  runState.isInfiniteMode
                    ? headerTexts.infiniteMatchAria(
                        runState.infiniteSeason,
                        runState.matchNumber,
                        totalMatchesInDiv
                      )
                    : headerTexts.divisionMatchAria(
                        runState.matchNumber,
                        totalMatchesInDiv
                      )
                }
                className="flex-1 min-w-0 h-8 px-2 rounded-xl bg-[#051d10]/85 border border-white/15 flex items-center justify-center gap-1 text-[11px] sm:text-xs font-bold text-white whitespace-nowrap overflow-hidden"
              >
                <Trophy
                  className={`w-3.5 h-3.5 shrink-0 ${
                    runState.hasContinentalTrophy ? 'text-[#00f0ff]' : 'text-[#ffd700]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">
                  {runState.isInfiniteMode
                    ? headerTexts.infiniteShort(
                        runState.infiniteSeason,
                        runState.matchNumber,
                        totalMatchesInDiv
                      )
                    : headerTexts.divisionShort(
                        runState.matchNumber,
                        totalMatchesInDiv
                      )}
                </span>
              </div>

              <div
                aria-label={headerTexts.coinsAria(headerCoins)}
                className={`gpu-layer shrink-0 h-8 px-2.5 rounded-xl bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308] border-2 border-[#fffbeb]/85 shadow-[0_2px_10px_rgba(250,204,21,0.4)] flex items-center justify-center gap-1 font-mono-tabular text-sm font-black text-slate-950 whitespace-nowrap transition-all ${coinBadgePulseClass}`}
              >
                <Coins className="w-4 h-4 text-amber-950 shrink-0" aria-hidden="true" />
                <span>{headerCoins}</span>
                <span className="text-[10px] font-extrabold tracking-wide opacity-85">{coinsShortLabel}</span>
              </div>

              <div className="h-8 shrink-0 flex items-center overflow-visible">
                <CompactPerksBar
                  variant="chip"
                  perks={runState.perks}
                  maxSlots={runState.maxPerkSlots}
                  lang={lang}
                  locked={perksBarLocked}
                  isHomeGame={runState.opponent?.isHomeGame}
                  inyeccionUsed={Boolean(matchState.inyeccionUsedThisMatch)}
                  sueroUsed={Boolean(matchState.sueroUsedThisMatch)}
                  exhaustedCount={matchState.exhaustedCardIds?.length ?? 0}
                  totalRunGoals={getLiveTotalRunGoals(runState)}
                  onTriggerInyeccion={handleActivateInyeccion}
                  onTriggerSuero={handleActivateSuero}
                  onReorderPerks={inGameArena ? handleReorderPerks : handleShopMovePerk}
                  onSellPerk={handleSellPerk}
                />
              </div>
            </div>
          </div>

          {/* Tablet (>= 768px) y PC (>= 1024px): diseño panorámico compacto */}
          <div className="mobile-landscape-header hidden md:flex w-full min-w-0 max-w-[1440px] mx-auto px-3 xl:px-4 py-1.5 pc:py-1 items-center justify-between gap-2 pc:gap-3 flex-nowrap overflow-hidden">
            {/* Zona 1: Logo Arcade limpio */}
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => setAppView('menu')}
                aria-label={headerTexts.homeAria}
                title={headerTexts.homeAria}
                className="cursor-pointer rounded-lg transition-all duration-150 hover:opacity-85 hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd700]/80"
              >
                <ArcadeLogo />
              </button>
            </div>

            {/* Zona 2: División + Marcador integrado (en partido) + Monedas + Perks */}
            <div className="flex items-center justify-center gap-2 lg:gap-4 min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-white whitespace-nowrap min-w-0">
                <Trophy
                  className={`w-3.5 h-3.5 shrink-0 ${
                    runState.hasContinentalTrophy ? 'text-[#00f0ff]' : 'text-[#ffd700]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">
                  {runState.isInfiniteMode
                    ? t('app.header.desktopInfinite', {
                        season: runState.infiniteSeason,
                        match: runState.matchNumber,
                        total: totalMatchesInDiv,
                      })
                    : t('app.header.desktopDivision', {
                        tier: divisionTier,
                        name: divisionName,
                        match: runState.matchNumber,
                        total: totalMatchesInDiv,
                      })}
                </span>
              </div>

              {inGameArena && (
                <div
                  aria-label={headerTexts.scoreAria(matchState.golesUsuario, matchState.golesRival)}
                  className={`gpu-layer inline-flex items-center gap-1.5 lg:gap-2.5 px-2 py-0.5 lg:px-3.5 lg:py-1 rounded-lg lg:rounded-xl bg-black/70 lg:bg-gradient-to-r lg:from-emerald-950/90 lg:via-slate-950/95 lg:to-amber-950/85 border border-white/20 lg:border-[#ffd700]/55 lg:shadow-[0_0_16px_rgba(255,215,0,0.18)] font-display text-sm lg:text-base font-black tabular-nums whitespace-nowrap shrink-0 ${
                    scoreHudPop ? 'animate-score-pop' : ''
                  }`}
                >
                  <span className="text-[#34d399] inline-flex items-baseline">
                    <span className="hidden lg:inline text-xs font-extrabold tracking-wider mr-1.5 text-emerald-200/90">
                      {headerTexts.scoreUserLabel}
                    </span>
                    <span className="lg:text-lg leading-none">{matchState.golesUsuario}</span>
                  </span>
                  <span className="text-slate-400 lg:text-slate-300">-</span>
                  <span className="text-[#ff6b6b] inline-flex items-baseline">
                    <span className="lg:text-lg leading-none">{matchState.golesRival}</span>
                    <span className="hidden lg:inline text-xs font-extrabold tracking-wider ml-1.5 text-rose-200/90">
                      {headerTexts.scoreRivalLabel}
                    </span>
                  </span>
                  <span className="hidden lg:inline-flex items-center pl-2.5 ml-0.5 border-l border-[#ffd700]/35 font-mono-tabular text-xs font-extrabold text-[#ffd700] tracking-normal">
                    {isInitialRivalAdvantage
                      ? t('app.header.scoreRivalAdvantage', {
                          user: matchState.golesUsuario,
                          rival: matchState.golesRival,
                        })
                      : formatGoalTargetText(matchState.golesUsuario, matchState.golesRival, t)}
                  </span>
                </div>
              )}

              <div
                aria-label={headerTexts.coinsAria(headerCoins)}
                className={`gpu-layer inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308] border-2 border-[#fffbeb]/85 shadow-[0_2px_12px_rgba(250,204,21,0.45)] text-slate-950 font-mono-tabular text-sm lg:text-base font-black whitespace-nowrap shrink-0 transition-all ${coinBadgePulseClass}`}
              >
                <Coins className="w-4 h-4 lg:w-4.5 lg:h-4.5 text-amber-950 shrink-0" aria-hidden="true" />
                <span>{headerCoins}</span>
                <span className="text-[11px] font-extrabold tracking-wide opacity-85">{coinsShortLabel}</span>
              </div>

              <div className="mobile-landscape-compact-perks hidden shrink-0">
                <CompactPerksBar
                  perks={runState.perks}
                  maxSlots={runState.maxPerkSlots}
                  lang={lang}
                  locked={perksBarLocked}
                  isHomeGame={runState.opponent?.isHomeGame}
                  inyeccionUsed={Boolean(matchState.inyeccionUsedThisMatch)}
                  sueroUsed={Boolean(matchState.sueroUsedThisMatch)}
                  exhaustedCount={matchState.exhaustedCardIds?.length ?? 0}
                  totalRunGoals={getLiveTotalRunGoals(runState)}
                  onTriggerInyeccion={handleActivateInyeccion}
                  onTriggerSuero={handleActivateSuero}
                  onReorderPerks={inGameArena ? handleReorderPerks : handleShopMovePerk}
                  onSellPerk={handleSellPerk}
                />
              </div>
            </div>

            {/* Zona 3: Hueco reservado racha 🔥 (3.11) + Ajustes y Menú Principal */}
            <div className="flex items-center justify-end gap-1 shrink-0">
              {dailyStreakHeaderSlot ? (
                <div className="shrink-0" data-streak-slot="header">
                  {dailyStreakHeaderSlot}
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={headerTexts.settingsAria}
                title={headerTexts.settingsTitle}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setAppView('menu')}
                aria-label={headerTexts.homeAria}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[#ffd700] font-bold text-xs cursor-pointer flex items-center gap-1"
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{headerTexts.menuLabel}</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* CONTENEDOR DEL ESTADIO (Consola Arcade Vertical Centrada en Tablet 768-1024px; Grid 100dvh en PC >= 1024px y Móvil Horizontal) */}
      <div
        className={
          isMobileLandscape
            ? 'relative z-10 flex-1 min-h-0 w-full flex flex-col items-stretch justify-start p-0 overflow-hidden'
            : 'mobile-landscape-outer pc-main-lock relative z-10 flex-1 min-h-0 w-full flex flex-col items-center md:justify-center md:px-6 md:py-4 pc:items-stretch pc:justify-start pc:p-0 pc:overflow-visible'
        }
      >
        <main
          className={
            isMobileLandscape
              ? 'w-full h-full flex-1 min-h-0 overflow-hidden px-1.5 py-0.5 flex flex-col gap-1'
              : 'mobile-landscape-shell pc-main-lock w-full h-full flex-1 min-h-0 overflow-y-auto no-scrollbar px-2 py-1 flex flex-col gap-1 md:max-w-[440px] md:max-h-[840px] md:rounded-3xl md:border-2 md:border-[#ffd700]/45 md:bg-[#072916]/88 md:shadow-[0_0_0_4px_rgba(0,0,0,0.55),0_24px_60px_rgba(0,0,0,0.8)] md:px-2.5 md:py-2 pc:h-full pc:max-h-full pc:overflow-visible pc:max-w-[1440px] pc:rounded-none pc:border-0 pc:bg-transparent pc:shadow-none pc:mx-auto pc:px-3 pc:py-1.5 pc:flex pc:flex-col pc:gap-1.5'
          }
        >
          {/* BANNER ACTIVO DE RETO DIARIO */}
          {activeDailyMod && !(isMobileLandscape && inGameArena) && runState.dailyChallenge && (
            <section
              aria-label={t('app.daily.bannerAria')}
              title={activeDailyMod.description}
              className="shrink-0 rounded-xl border border-[#00f0ff]/65 bg-gradient-to-r from-[#1e1b4b]/95 via-[#0f172a]/95 to-[#1e1b4b]/95 px-2 pc:px-3 py-1 flex flex-col gap-0.5 text-xs min-w-0"
            >
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 gap-y-1 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-[#00f0ff] text-slate-950 font-mono-tabular font-black text-[9px] mland:text-[11px] shrink-0">
                    {t('app.daily.tagWithDate', { date: runState.dailyChallenge.dateKey })}
                  </span>
                  <DailyMutatorBadge
                    modifierId={runState.dailyChallenge.modifierId}
                    lang={lang}
                    size="sm"
                    className="min-w-0 max-w-full"
                  />
                  <span className="hidden xl:inline text-[11px] text-cyan-100/80 truncate min-w-0">
                    · {activeDailyMod.description}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 pc:gap-2 font-mono-tabular text-[10px] mland:text-[11px] pc:text-[11px] font-bold shrink-0 whitespace-nowrap ml-auto">
                  <span className="text-[#00f0ff]">
                    {t('app.daily.dangerStat', {
                      value: formatNumber(Math.round(runState.totalPeligro ?? 0)),
                    })}
                  </span>
                </div>
              </div>
              {(runState.phase === 'PRE_MATCH' || runState.phase === 'STARTER_PICK') && (
                <p className="xl:hidden text-[11px] text-cyan-100/90 leading-snug line-clamp-2">
                  {activeDailyMod.description}
                </p>
              )}
            </section>
          )}

        {/* SELECCIÓN DE TALENTO INICIAL */}
        {runState.phase === 'STARTER_PICK' && (
          <StarterPerkPicker
            offers={
              runState.starterPerkOffers && runState.starterPerkOffers.length === 3
                ? runState.starterPerkOffers
                : generateStarterPerkChoices(runState.runSeed)
            }
            isDailyChallenge={Boolean(runState.isDailyChallenge)}
            lang={lang}
            onChoosePerk={handleChooseStarterPerk}
          />
        )}

        {/* PREPARACIÓN PRE-PARTIDO: FORMACIÓN TÁCTICA Y PERKS */}
        {runState.phase === 'PRE_MATCH' && (
          <div className="pc-screen-lock flex-1 min-h-0 flex flex-col md:block md:space-y-2 pc:flex pc:flex-col pc:gap-2 pc:space-y-0 pc:overflow-hidden">
            {!isMobileLandscape && (
              <div className="hidden md:block shrink-0">
                <PerksMedalRack
                  perks={runState.perks}
                  maxSlots={runState.maxPerkSlots}
                  isHomeGame={runState.opponent.isHomeGame}
                  bossModifier={runState.opponent.bossModifier}
                  totalRunGoals={runState.totalGoalsScored}
                  lang={lang}
                  onReorderPerks={handleShopMovePerk}
                  onSellPerk={handleSellPerk}
                />
              </div>
            )}
            <PreMatchStrategy
              run={runState}
              lang={lang}
              onSelectFormation={handleSelectStarterFormation}
              onStartMatch={handleStartPreMatch}
              onOpenAlbum={() => setAlbumOpen(true)}
              onReorderPerks={handleShopMovePerk}
              onSellPerk={handleSellPerk}
            />
          </div>
        )}

        {/* ARENA PRINCIPAL DEL PARTIDO */}
        {inGameArena && (
          <GameArena
            run={runState}
            lang={lang}
            soundEnabled={soundEnabled}
            landscapeTopBar={landscapeTopBar}
            onToggleCard={handleToggleCard}
            onInsertCardAt={handleInsertCardAt}
            onSwapSelectedCards={handleSwapSelectedCards}
            onRemoveSelectedCard={handleRemoveSelectedCard}
            onClearSelection={handleClearSelection}
            onReorderPerks={handleReorderPerks}
            onSellPerk={handleSellPerk}
            onActivateInyeccion={handleActivateInyeccion}
            onActivateSuero={handleActivateSuero}
            onEmergencyLastBreath={handleEmergencyLastBreath}
            onSelectRevulsivo={handleSelectRevulsivo}
            onExecuteDuel={handleExecuteDuel}
            onAdvanceAfterShot={handleAdvanceAfterShot}
            onGoalCoinsBurst={handleGoalCoinsBurst}
          />
        )}

        {/* CELEBRACIÓN POST-PARTIDO / ASCENSO / FIN DE PARTIDA */}
        {inPostSummary && (
          <PostMatchPanel
            run={runState}
            lang={lang}
            soundEnabled={soundEnabled}
            bestPlayPeligro={uiRunMeta.bestPlayPeligro}
            previousBestMatchesWon={defeatPreviousBest}
            previousBestStats={uiRunMeta.previousBestStats}
            newPerksInRun={(() => {
              const baselineSet = new Set(uiRunMeta.baselineDiscoveredPerkIds);
              return discoveredPerkIds.filter((id) => !baselineSet.has(id)).length;
            })()}
            discoveredPerkIds={discoveredPerkIds}
            dailyStreakSlot={
              runState.isDailyChallenge ? (
                <DailyStreakBadge
                  variant="summary"
                  currentStreak={
                    activeDailyStreakResult?.state.currentStreak ??
                    effectiveDailyStreak.currentStreak
                  }
                  bestStreak={
                    activeDailyStreakResult?.state.bestStreak ??
                    effectiveDailyStreak.bestStreak
                  }
                  didGrow={activeDailyStreakResult?.didGrow ?? false}
                  newlyReachedMilestone={
                    activeDailyStreakResult?.newlyReachedMilestone ?? null
                  }
                  lang={lang}
                />
              ) : undefined
            }
            dailyCommunityStats={
              runState.isDailyChallenge ? dailyCommunityStats : null
            }
            dailyCommunityStatsLoading={
              runState.isDailyChallenge ? dailyCommunityStatsLoading : false
            }
            dailyPersonalStats={
              runState.isDailyChallenge ? dailyPersonalStats : undefined
            }
            availableRank={
              lastSubmittedRank && lastSubmittedRank.runSeed === runState.runSeed
                ? {
                    scope: lastSubmittedRank.scope,
                    rank: lastSubmittedRank.rank,
                    submitStatus: lastSubmittedRank.submitStatus,
                    submitErrorCode: lastSubmittedRank.submitErrorCode,
                    isPersonalBest: lastSubmittedRank.isPersonalBest,
                    isOfflineFallback: lastSubmittedRank.isOfflineFallback,
                    errorMessage: lastSubmittedRank.errorMessage,
                  }
                : null
            }
            onProceedPostMatch={handleProceedPostMatch}
            onEnterShopAfterPromotion={handleEnterShopAfterPromotion}
            onRestartRun={handleNewCareer}
            onBackToMenu={() => setAppView('menu')}
            onOpenDailyVerification={
              runState.isDailyChallenge && dailyVerificationResult
                ? () => setDailyVerificationOpen(true)
                : undefined
            }
            onOpenRankings={(tab) => {
              setRankingsInitialTab(tab ?? (runState.isDailyChallenge ? 'DAILY' : 'MUNDIAL'));
              setRankingsOpen(true);
            }}
          />
        )}

        {/* LA TIENDA DEL MÍSTER */}
        {runState.phase === 'SHOP' && (
          <div className="pc-screen-lock flex-1 min-h-0 flex flex-col gap-1.5 md:gap-2 pc:flex pc:flex-col pc:gap-2 pc:space-y-0 pc:overflow-hidden">
            {!isMobileLandscape && (
              <div className="hidden md:block shrink-0">
                <PerksMedalRack
                  perks={runState.perks}
                  maxSlots={runState.maxPerkSlots}
                  totalRunGoals={runState.totalGoalsScored}
                  lang={lang}
                  onReorderPerks={handleShopMovePerk}
                  onSellPerk={handleSellPerk}
                />
              </div>
            )}
            <MisterShop
              run={runState}
              lang={lang}
              soundEnabled={soundEnabled}
              onRerollShop={handleRerollShop}
              onBuyCardAndReplace={handleBuyShopCard}
              onBuyPerk={handleBuyShopPerk}
              onBuyBoosterPack={handleBuyBoosterPack}
              onPickPackCard={handlePickPackCard}
              onDismissPack={handleDismissPack}
              onRestockRevulsivo={handleRestockRevulsivo}
              onLevelUpCard={handleLevelUpCard}
              onApplySkipReward={handleApplySkipReward}
              onMoveSquadCard={handleShopMoveSquadCard}
              onMovePerk={handleShopMovePerk}
              onSellPerk={handleSellPerk}
              onProceedToNextMatch={handleAdvanceFromShop}
            />
          </div>
        )}
        </main>
      </div>

      <AlbumModal
        isOpen={albumOpen}
        equippedPerks={runState.perks}
        discoveredPerkIds={discoveredPerkIds}
        activeFormation={runState.formation}
        lang={lang}
        onClose={() => setAlbumOpen(false)}
      />

      <DailyChallengeModal
        isOpen={dailyModalOpen}
        dailyMeta={dailyMeta}
        lockoutRecord={dailyLockoutRecord}
        isCurrentlyInDaily={Boolean(runState.isDailyChallenge)}
        personalStats={dailyPersonalStats}
        serverClockOffsetMs={serverClockOffsetMs}
        lang={lang}
        onStartDaily={handleStartDailyChallenge}
        onClose={() => setDailyModalOpen(false)}
      />

      <DailyVerificationModal
        isOpen={dailyVerificationOpen}
        verification={dailyVerificationResult}
        dailyMeta={runState.dailyChallenge ?? dailyMeta}
        serverSync={dailyServerSync}
        lang={lang}
        onStartNormalMode={handleNewCareer}
        onClose={() => setDailyVerificationOpen(false)}
      />

      <LeaderboardsModal
        isOpen={rankingsOpen}
        onClose={() => setRankingsOpen(false)}
        initialTab={rankingsInitialTab}
        lang={lang}
        hasSavedCareerRun={
          hasSavedRun ||
          hasObsoleteSavedRun ||
          (!runState.isDailyChallenge && runState.phase !== 'GAME_OVER')
        }
        onPlayCareer={() => {
          setRankingsOpen(false);
          handleNewCareer();
        }}
        onPlayDaily={() => {
          setRankingsOpen(false);
          if (!dailyLockoutRecord) {
            handleStartDailyChallenge();
          } else {
            setDailyModalOpen(true);
          }
        }}
        onSelectPlayer={setManagerProfileTarget}
        isNestedModalOpen={Boolean(managerProfileTarget)}
      />

      <ManagerProfileModal
        isOpen={Boolean(managerProfileTarget)}
        target={managerProfileTarget}
        lang={lang}
        onClose={() => setManagerProfileTarget(null)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((s) => !s)}
        sfxVolume={sfxVolume}
        onChangeSfxVolume={setSfxVolumeState}
        musicEnabled={musicEnabled}
        onToggleMusic={() => setMusicEnabled((m) => !m)}
        musicVolume={musicVolume}
        onChangeMusicVolume={setMusicVolumeState}
        onResetAllData={handleResetAllData}
        onReplayTutorial={handleReplayTutorial}
        hasActiveRun={hasSavedRun || (!runState.isDailyChallenge && runState.phase !== 'GAME_OVER')}
        onAbandonRun={handleAbandonRun}
        onLaunchMutatorTest={handleLaunchMutatorTest}
      />

      {showingGoldenGoalIntro && (
        <GoldenGoalOverlay
          run={runState}
          soundEnabled={soundEnabled}
          lang={lang}
          onContinue={() => setAcknowledgedExtraTimeSeed(runState.matchState.config.seed)}
        />
      )}

      <TutorialOverlay
        isActive={guidedTutorial.isActive}
        steps={guidedTutorial.steps}
        currentStepIndex={guidedTutorial.currentStepIndex}
        currentStep={guidedTutorial.currentStep}
        canGoBack={guidedTutorial.canGoBack}
        isLastStep={guidedTutorial.isLastStep}
        onNext={guidedTutorial.next}
        onBack={guidedTutorial.back}
        onSkip={guidedTutorial.skip}
        onStepUnavailable={guidedTutorial.handleStepUnavailable}
      />

      <TabletPortraitOverlay visible={isTabletPortrait} lang={lang} />
    </div>
  );
}
