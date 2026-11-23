import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Coins,
  Flame,
  Heart,
  Home,
  RotateCcw,
  Settings,
  Trophy,
} from 'lucide-react';
import {
  advanceFromShopToNextMatch,
  applySkipShopReward,
  buyBoosterPackInRun,
  buyShopCardAndReplace,
  buyShopPerk,
  clearDiscoveredPerks,
  CONTENT_VERSION,
  RULES_VERSION,
  createDailyRun,
  createInitialRun,
  createRandomRunSeed,
  dismissBoosterPack,
  enterShopAfterPromotion,
  getDailyChallengeMeta,
  getDailyDateKeyUtc,
  getDivisionInfo,
  getMatchesInDivision,
  levelUpCardInShop,
  loadDailyLockoutRecord,
  loadDiscoveredPerkIds,
  markPerksDiscovered,
  pickCardFromBoosterPack,
  proceedAfterPostMatch,
  rerollShopInRun,
  restockRevulsivoInShop,
  RogueFutRng,
  RngSuiteSnapshot,
  round2,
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
import { DailyVerificationModal } from './components/DailyVerificationModal';
import { GameArena } from './components/GameArena';
import { LeaderboardsModal } from './components/LeaderboardsModal';
import { MainMenu } from './components/MainMenu';
import { MisterShop } from './components/MisterShop';
import { PerksMedalRack } from './components/PerksMedalRack';
import { PostMatchPanel } from './components/PostMatchPanel';
import { PreMatchStrategy } from './components/PreMatchStrategy';
import type { HallOfFameEntry } from './components/RankingsModal';
import { SettingsModal } from './components/SettingsModal';
import { backend, buildSubmittedRunFromState, RankingScope } from './services/backend';
import { playHeartCrackFx, playPerkShiftFx, playShopCoinFx } from './utils/audio';

const HEART_SHARDS = [
  { sx: '-24px', sy: '-22px', srot: '-120deg', color: '#ef4444' },
  { sx: '24px', sy: '-24px', srot: '135deg', color: '#fb7185' },
  { sx: '-26px', sy: '14px', srot: '-160deg', color: '#fca5a5' },
  { sx: '26px', sy: '16px', srot: '110deg', color: '#dc2626' },
] as const;

const CURRENT_STORAGE_VERSION = 1;
const SAVED_RUN_KEY = 'roguefut_active_run_v1';
const HALL_OF_FAME_KEY = 'roguefut_hall_of_fame_v1';
const SOUND_ENABLED_KEY = 'roguefut_sound_enabled_v1';

function loadSoundEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SOUND_ENABLED_KEY);
    if (raw === 'false') return false;
    if (raw === 'true') return true;
    return true;
  } catch {
    return true;
  }
}

interface SavedRunData {
  version: number;
  runState: RunState;
  runRngMasterSeed: string;
  runRngSnapshot: RngSuiteSnapshot;
  matchRngMasterSeed: string;
  matchRngSnapshot: RngSuiteSnapshot;
  decisionLog: AccionJugador[];
  savedAt: string;
}

function migrateSavedRunData(data: any): SavedRunData | null {
  if (!data || typeof data !== 'object') return null;
  // Si no tiene version, asumimos version 1 inicial
  const version = typeof data.version === 'number' ? data.version : 1;
  if (version === 1) {
    if (!data.runState || !data.runRngMasterSeed || !data.matchRngMasterSeed) {
      return null;
    }
    return {
      version: 1,
      runState: data.runState,
      runRngMasterSeed: data.runRngMasterSeed,
      runRngSnapshot: data.runRngSnapshot,
      matchRngMasterSeed: data.matchRngMasterSeed,
      matchRngSnapshot: data.matchRngSnapshot,
      decisionLog: Array.isArray(data.decisionLog) ? data.decisionLog : [],
      savedAt: data.savedAt || new Date().toISOString(),
    };
  }
  // Migraciones para versiones futuras si version > CURRENT_STORAGE_VERSION se descartarían o manejarían aquí
  return null;
}

function loadSavedRun(): SavedRunData | null {
  try {
    const raw = localStorage.getItem(SAVED_RUN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return migrateSavedRunData(parsed);
  } catch {
    return null;
  }
}

function saveCurrentRun(
  run: RunState,
  runRng: RogueFutRng,
  matchRng: RogueFutRng,
  decisions: AccionJugador[]
): void {
  try {
    const data: SavedRunData = {
      version: CURRENT_STORAGE_VERSION,
      runState: run,
      runRngMasterSeed: runRng.masterSeed,
      runRngSnapshot: runRng.snapshot(),
      matchRngMasterSeed: matchRng.masterSeed,
      matchRngSnapshot: matchRng.snapshot(),
      decisionLog: decisions,
      savedAt: new Date().toISOString(),
    };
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

function formatGoalTargetText(golesUsuario: number, golesRival: number): string {
  const targetToWin = golesRival + 1;
  const remaining = targetToWin - golesUsuario;
  if (remaining <= 0) {
    return '¡Vas por delante! Mantén la ventaja';
  }
  if (golesUsuario === 0) {
    return `¡Marca ${targetToWin} ${targetToWin === 1 ? 'gol' : 'goles'} para ganar!`;
  }
  return `¡Marca ${remaining} ${remaining === 1 ? 'gol' : 'goles'} más para ganar!`;
}

export default function App() {
  const [appView, setAppView] = useState<'menu' | 'game'>('menu');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());

  useEffect(() => {
    try {
      localStorage.setItem(SOUND_ENABLED_KEY, String(soundEnabled));
    } catch {
      // ignore
    }
  }, [soundEnabled]);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [dailyVerificationOpen, setDailyVerificationOpen] = useState(false);
  const [dailyVerificationResult, setDailyVerificationResult] =
    useState<VerificationResult | null>(null);
  const [rankingsOpen, setRankingsOpen] = useState(false);
  const [rankingsInitialTab, setRankingsInitialTab] = useState<RankingScope>('DAILY');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hasSavedRun, setHasSavedRun] = useState<boolean>(() => Boolean(loadSavedRun()));
  const [hallOfFame, setHallOfFame] = useState<HallOfFameEntry[]>(() => loadHallOfFame());
  const [discoveredPerkIds, setDiscoveredPerkIds] = useState<string[]>(() =>
    loadDiscoveredPerkIds()
  );

  const dailyDateKey = useMemo(() => getDailyDateKeyUtc(), []);
  const dailyMeta = useMemo(
    () => getDailyChallengeMeta(dailyDateKey),
    [dailyDateKey]
  );
  const [dailyLockoutRecord, setDailyLockoutRecord] =
    useState<DailyAttemptRecord | null>(() => loadDailyLockoutRecord(dailyDateKey));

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
  const [showingArenaImpact, setShowingArenaImpact] = useState(false);
  const [crackingHeartIdx, setCrackingHeartIdx] = useState<number | null>(null);
  const [dangerVignette, setDangerVignette] = useState(false);
  const [coinHudPop, setCoinHudPop] = useState(false);

  const prevLivesRef = useRef<number>(initialSetup.readyRun.lives);
  const prevCoinsRef = useRef<number>(initialSetup.readyRun.coins);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const runStateRef = useRef<RunState>(initialSetup.readyRun);
  runStateRef.current = runState;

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
      ['PRE_MATCH', 'IN_MATCH', 'POST_MATCH', 'SHOP', 'PROMOTED'].includes(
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
      }
    }
  }, []);

  useEffect(() => {
    if (appView !== 'game') return;
    persistRunState(runState);
    registerDiscoveredPerks(runState.perks);
  }, [runState, appView, persistRunState, registerDiscoveredPerks]);

  useEffect(() => {
    if (showingArenaImpact) return;
    let heartTimer: number | undefined;
    if (runState.lives < prevLivesRef.current) {
      setCrackingHeartIdx(runState.lives);
      setDangerVignette(true);
      playHeartCrackFx(soundEnabledRef.current);
      heartTimer = window.setTimeout(() => {
        setCrackingHeartIdx(null);
        setDangerVignette(false);
      }, 1350);
    }
    prevLivesRef.current = runState.lives;
    return () => {
      if (heartTimer) window.clearTimeout(heartTimer);
    };
  }, [runState.lives, showingArenaImpact]);

  useEffect(() => {
    let coinTimer: number | undefined;
    if (runState.coins > prevCoinsRef.current) {
      setCoinHudPop(true);
      coinTimer = window.setTimeout(() => setCoinHudPop(false), 480);
    }
    prevCoinsRef.current = runState.coins;
    return () => {
      if (coinTimer) window.clearTimeout(coinTimer);
    };
  }, [runState.coins]);

  const handleRestartRun = useCallback(() => {
    const nextSeed = createRandomRunSeed();
    const baseRun = createInitialRun(nextSeed);
    runRngRef.current = new RogueFutRng(baseRun.runSeed);
    matchRngRef.current = new RogueFutRng(baseRun.matchState.config.seed);
    decisionLogRef.current = [];
    setDailyVerificationResult(null);
    setDailyVerificationOpen(false);
    setShowingArenaImpact(false);
    commitRun(baseRun);
  }, [commitRun]);

  const handleNewCareer = useCallback(() => {
    clearSavedRun();
    setHasSavedRun(false);
    handleRestartRun();
    setAppView('game');
  }, [handleRestartRun]);

  const handleContinueRun = useCallback(() => {
    const saved = loadSavedRun();
    if (!saved) {
      handleNewCareer();
      return;
    }
    runRngRef.current = new RogueFutRng(saved.runRngMasterSeed, saved.runRngSnapshot);
    matchRngRef.current = new RogueFutRng(saved.matchRngMasterSeed, saved.matchRngSnapshot);
    decisionLogRef.current = [...saved.decisionLog];
    commitRun(saved.runState);
    setAppView('game');
  }, [commitRun, handleNewCareer]);

  const handleStartDailyChallenge = useCallback(() => {
    const existingLock = loadDailyLockoutRecord(dailyMeta.dateKey);
    if (existingLock) {
      setDailyLockoutRecord(existingLock);
      return;
    }
    const dailyRun = createDailyRun(dailyMeta.dateKey);
    runRngRef.current = new RogueFutRng(dailyRun.runSeed);
    matchRngRef.current = new RogueFutRng(dailyRun.matchState.config.seed);
    decisionLogRef.current = [];
    setDailyVerificationResult(null);
    setDailyVerificationOpen(false);
    setDailyModalOpen(false);
    setShowingArenaImpact(false);
    commitRun(dailyRun);
    setAppView('game');
  }, [commitRun, dailyMeta.dateKey]);

  const handleAbandonRun = useCallback(() => {
    clearSavedRun();
    setHasSavedRun(false);
    handleRestartRun();
    setAppView('menu');
  }, [handleRestartRun]);

  const handleResetAllData = useCallback(() => {
    clearSavedRun();
    clearDiscoveredPerks();
    try {
      localStorage.removeItem(HALL_OF_FAME_KEY);
      localStorage.removeItem(`roguefut_daily_lockout_v1_${dailyMeta.dateKey}`);
    } catch {
      // ignore
    }
    setHasSavedRun(false);
    setHallOfFame([]);
    setDailyLockoutRecord(null);
    setDiscoveredPerkIds([]);
  }, [dailyMeta.dateKey]);

  const verifyAndSubmitRun = useCallback((finalRun: RunState): VerificationResult => {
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
              profile
            );
            await backend.submitRun(submittedRun);
          } catch {
            // Ignorar fallos de almacenamiento local
          }
        })();
      }
    }

    return verification;
  }, []);

  const finalizeAndVerifyDailyRun = useCallback(
    (finalRun: RunState) => {
      if (!finalRun.isDailyChallenge || !finalRun.dailyChallenge) return;
      const verification = verifyAndSubmitRun(finalRun);

      const attemptRecord: DailyAttemptRecord = {
        dateKey: finalRun.dailyChallenge.dateKey,
        dailySeed: finalRun.dailyChallenge.dailySeed,
        modifierTitle: finalRun.dailyChallenge.modifierTitle,
        modifierDescription: finalRun.dailyChallenge.modifierDescription,
        completedAtIso: new Date().toISOString(),
        verified: verification.valida,
        hashCriptografico: verification.hashCriptografico,
        partidosGanados: verification.resumenVerificado.partidosGanados,
        divisionesSuperadas: verification.resumenVerificado.divisionesSuperadas,
        peligroAcumulado: verification.resumenVerificado.peligroAcumulado,
        golesTotales: verification.resumenVerificado.golesTotales,
        decisionesCount: verification.decisionesValidadas,
        invalidReason: verification.motivoInvalidez,
      };
      saveDailyLockoutRecord(attemptRecord);
      setDailyLockoutRecord(attemptRecord);
      setDailyVerificationResult(verification);
      setDailyVerificationOpen(true);
    },
    [verifyAndSubmitRun]
  );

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
      recordDecision({ tipo: 'REORDENAR_PERKS', desde: fromIndex, hasta: toIndex });
      commitRun(runReorderPerks(runStateRef.current, fromIndex, toIndex));
    },
    [commitRun, recordDecision]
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

  const handleSelectPreMatchFormation = useCallback(
    (formation: FormationId) => {
      const cur = runStateRef.current;
      recordDecision({ tipo: 'CAMBIAR_FORMACION', formacion: formation });
      commitRun(syncPreMatchEdits(cur, cur.squad, cur.perks, formation));
    },
    [commitRun, recordDecision]
  );

  const handleStartPreMatch = useCallback(() => {
    recordDecision({ tipo: 'INICIAR_PARTIDO' });
    const { readyRun, matchRng } = kickoffMatch(runStateRef.current);
    matchRngRef.current = matchRng;
    setShowingArenaImpact(false);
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
    setCoinHudPop(true);
    window.setTimeout(() => setCoinHudPop(false), 520);
  }, []);

  const handleProceedPostMatch = () => {
    recordDecision({ tipo: 'AVANZAR_POST_PARTIDO' });
    const next = proceedAfterPostMatch(runStateRef.current, runRngRef.current);
    if (next.phase === 'PRE_MATCH') {
      const { readyRun, matchRng } = kickoffMatch(next);
      matchRngRef.current = matchRng;
      setShowingArenaImpact(false);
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
    } else if (next.phase === 'PROMOTED' && next.division >= 4) {
      verifyAndSubmitRun(next);
    }
  };

  const handleEnterShopAfterPromotion = () => {
    recordDecision({ tipo: 'ENTRAR_TIENDA_ASCENSO' });
    const next = enterShopAfterPromotion(runStateRef.current, runRngRef.current);
    setShowingArenaImpact(false);
    commitRun(next);
  };

  const handleAdvanceFromShop = () => {
    recordDecision({ tipo: 'SIGUIENTE_PARTIDO' });
    const nextPre = advanceFromShopToNextMatch(runStateRef.current);
    const { readyRun, matchRng } = kickoffMatch(nextPre);
    matchRngRef.current = matchRng;
    setShowingArenaImpact(false);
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

  const handleBuyShopPerk = (replaceSlotIndex: number | null) => {
    recordDecision({ tipo: 'COMPRAR_PERK_TIENDA', replaceSlotIndex });
    const next = buyShopPerk(runStateRef.current, replaceSlotIndex);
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
      commitRun(readyRun);
      return;
    }
    commitRun(next);
  };

  const handleShopChangeFormation = (formation: FormationId) => {
    const cur = runStateRef.current;
    recordDecision({ tipo: 'CAMBIAR_FORMACION', formacion: formation });
    commitRun(syncPreMatchEdits(cur, cur.squad, cur.perks, formation));
  };

  const handleShopMoveSquadCard = (fromIndex: number, toIndex: number) => {
    const cur = runStateRef.current;
    recordDecision({
      tipo: 'MOVER_CROMO_PLANTILLA',
      desde: fromIndex,
      hasta: toIndex,
    });
    const nextSquad = moveArrayItem(cur.squad, fromIndex, toIndex);
    commitRun(syncPreMatchEdits(cur, nextSquad, cur.perks, cur.formation));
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
    commitRun(syncPreMatchEdits(cur, cur.squad, nextPerks, cur.formation));
  };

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
          savedRunSummary={savedSummary}
          dailyMeta={dailyMeta}
          dailyLockoutRecord={dailyLockoutRecord}
          soundEnabled={soundEnabled}
          onNewRun={handleNewCareer}
          onContinueRun={handleContinueRun}
          onDailyChallenge={() => setDailyModalOpen(true)}
          onOpenAlbum={() => setAlbumOpen(true)}
          onToggleSound={() => setSoundEnabled((s) => !s)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenRankings={() => {
            setRankingsInitialTab('DAILY');
            setRankingsOpen(true);
          }}
        />

        <AlbumModal
          isOpen={albumOpen}
          equippedPerks={runState.perks}
          discoveredPerkIds={discoveredPerkIds}
          activeFormation={runState.formation}
          onClose={() => setAlbumOpen(false)}
        />

        <DailyChallengeModal
          isOpen={dailyModalOpen}
          dailyMeta={dailyMeta}
          lockoutRecord={dailyLockoutRecord}
          isCurrentlyInDaily={false}
          onStartDaily={handleStartDailyChallenge}
          onClose={() => setDailyModalOpen(false)}
        />

        <LeaderboardsModal
          isOpen={rankingsOpen}
          onClose={() => setRankingsOpen(false)}
          initialTab={rankingsInitialTab}
        />

        <SettingsModal
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((s) => !s)}
          onResetAllData={handleResetAllData}
          hasActiveRun={hasSavedRun}
          onAbandonRun={handleAbandonRun}
        />
      </>
    );
  }

  // VISTA 2: IN-GAME SCREEN (Cleaned top bar, 100% focused on football)
  const divisionInfo = getDivisionInfo(runState.division);
  const { matchState } = runState;
  const inGameArena =
    runState.phase === 'IN_MATCH' ||
    (runState.phase === 'POST_MATCH' && showingArenaImpact);
  const inPostSummary =
    (runState.phase === 'POST_MATCH' && !showingArenaImpact) ||
    runState.phase === 'PROMOTED' ||
    runState.phase === 'GAME_OVER';

  return (
    <div className="h-[100dvh] max-h-[100dvh] overflow-hidden pc:h-auto pc:max-h-none pc:min-h-screen pc:overflow-visible stadium-felt-bg text-slate-100 flex flex-col relative overflow-x-hidden">
      {/* Viñeta de peligro carmesí al perder una vida */}
      {dangerVignette && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 animate-danger-vignette shadow-[inset_0_0_140px_rgba(185,28,28,0.92)] bg-[radial-gradient(circle_at_50%_50%,transparent_48%,rgba(127,29,29,0.68)_100%)]"
        />
      )}

      {/* Líneas de cal blanca memoizadas del terreno de juego */}
      <StadiumBackground />

      {/* BARRA SUPERIOR DE JUEGO LIMPIA Y ENFOCADA */}
      <header className="relative z-10 border-b-2 border-white/15 bg-black/85 shrink-0">
        <div className="max-w-[1280px] mx-auto px-1.5 md:px-4 py-1 md:py-1.5 pc:py-2 flex items-center justify-between gap-1 md:gap-2 pc:gap-4 flex-nowrap">
          {/* Zona 1: Logo Arcade o Vidas */}
          <div className="flex items-center gap-1 md:gap-2.5 shrink-0">
            <div className="hidden md:block">
              <ArcadeLogo />
            </div>

            {/* 3 Corazones Rojos */}
            <div
              className="flex items-center gap-0.5 md:gap-1"
              aria-label={`${runState.lives} de ${runState.maxLives} vidas`}
            >
              {Array.from({ length: runState.maxLives }).map((_, idx) => {
                const alive = idx < runState.lives;
                const isCracking = crackingHeartIdx === idx;
                return (
                  <div
                    key={`heart-${idx}`}
                    className="relative w-3.5 h-3.5 md:w-4 md:h-4 pc:w-5 pc:h-5 flex items-center justify-center shrink-0"
                  >
                    {isCracking ? (
                      <Heart className="w-3.5 h-3.5 md:w-4 md:h-4 pc:w-5 pc:h-5 text-rose-500 animate-heart-crack fill-rose-500" />
                    ) : (
                      <Heart
                        className={`w-3.5 h-3.5 md:w-4 md:h-4 pc:w-5 pc:h-5 transition-colors ${
                          alive ? 'fill-[#ef4444] text-rose-300' : 'text-slate-600/80'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Zona 2: División + Marcador (en partido) + Monedas + Perks (solo < 768px) */}
          <div className="flex items-center gap-1 md:gap-2.5 pc:gap-3 min-w-0">
            {/* División */}
            <div className="inline-flex items-center gap-0.5 md:gap-1.5 text-[10px] md:text-xs font-bold text-white whitespace-nowrap min-w-0">
              <Trophy
                className={`w-3 h-3 md:w-3.5 md:h-3.5 shrink-0 ${
                  runState.hasContinentalTrophy ? 'text-[#00f0ff]' : 'text-[#ffd700]'
                }`}
                aria-hidden="true"
              />
              <span className="md:hidden">
                {runState.isInfiniteMode
                  ? `ÉT${runState.infiniteSeason}·P${runState.matchNumber}`
                  : `D${runState.division}·P${runState.matchNumber}`}
              </span>
              <span className="hidden md:inline truncate">
                {runState.isInfiniteMode
                  ? `Élite Infinita T${runState.infiniteSeason} · PARTIDO ${runState.matchNumber}/${getMatchesInDivision(runState.division)}`
                  : `${divisionInfo.tierLabel}: ${divisionInfo.name} · PARTIDO ${runState.matchNumber}/${getMatchesInDivision(runState.division)}`}
              </span>
            </div>

            {/* Marcador compacto en partido */}
            {inGameArena && (
              <div className="inline-flex items-center gap-0.5 md:gap-1 px-1 md:px-1.5 py-0.5 rounded-md md:rounded-lg bg-black/60 border border-white/20 font-display text-xs md:text-sm pc:text-base font-black tabular-nums whitespace-nowrap shrink-0">
                <span className="text-[#34d399]">{matchState.golesUsuario}</span>
                <span className="text-slate-500">-</span>
                <span className="text-[#ff6b6b]">{matchState.golesRival}</span>
              </div>
            )}

            {/* Monedero */}
            <div
              className={`gpu-layer inline-flex items-center gap-0.5 md:gap-1 px-1.5 md:px-2 py-0.5 rounded-md md:rounded-lg bg-gradient-to-b from-[#facc15] to-[#eab308] text-slate-950 font-mono-tabular text-[10px] md:text-xs font-black whitespace-nowrap shrink-0 ${
                coinHudPop ? 'animate-coin-pop' : ''
              }`}
            >
              <Coins className="w-3 h-3 md:w-3.5 md:h-3.5" aria-hidden="true" />
              <span>{runState.coins}</span>
            </div>

            {/* Perks como iconos compactos expandibles (solo móvil < 768px; en tablet/PC se ven en su estante en el campo) */}
            <div className="md:hidden shrink-0">
              <CompactPerksBar
                perks={runState.perks}
                maxSlots={runState.maxPerkSlots}
                locked={inPostSummary || showingArenaImpact}
                isHomeGame={runState.opponent?.isHomeGame}
                inyeccionUsed={Boolean(matchState.inyeccionUsedThisMatch)}
                sueroUsed={Boolean(matchState.sueroUsedThisMatch)}
                exhaustedCount={matchState.exhaustedCardIds?.length ?? 0}
                onTriggerInyeccion={handleActivateInyeccion}
                onTriggerSuero={handleActivateSuero}
                onReorderPerks={handleShopMovePerk}
                onSellPerk={handleSellPerk}
              />
            </div>
          </div>

          {/* Zona 3: Botón Ajustes y Menú Principal */}
          <div className="flex items-center justify-end gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Abrir ajustes"
              title="Ajustes"
              className="p-1 md:px-2 md:py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setAppView('menu')}
              aria-label="Volver al Menú Principal"
              className="p-1 md:px-2.5 md:py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[#ffd700] font-bold text-xs cursor-pointer flex items-center gap-1"
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Menú</span>
            </button>
          </div>
        </div>
      </header>

      {/* CONTENEDOR DEL ESTADIO (Consola Arcade Vertical Centrada en Tablet 768-1024px) */}
      <div className="relative z-10 flex-1 min-h-0 w-full flex flex-col items-center md:justify-center md:px-6 md:py-4 pc:block pc:p-0">
        <main className="w-full h-full flex-1 min-h-0 overflow-y-auto no-scrollbar px-2 py-1 flex flex-col gap-1 md:max-w-[440px] md:max-h-[840px] md:rounded-3xl md:border-2 md:border-[#ffd700]/45 md:bg-[#072916]/88 md:shadow-[0_0_0_4px_rgba(0,0,0,0.55),0_24px_60px_rgba(0,0,0,0.8)] md:px-2.5 md:py-2 pc:h-auto pc:flex-none pc:overflow-visible pc:max-w-[1200px] pc:max-h-none pc:rounded-none pc:border-0 pc:bg-transparent pc:shadow-none pc:mx-auto pc:px-4 pc:py-3 pc:block pc:space-y-3">
          {/* BANNER ACTIVO DE RETO DIARIO */}
          {runState.isDailyChallenge && runState.dailyChallenge && (
            <section
              aria-label="Banner de Reto Diario Activo"
              className="shrink-0 rounded-xl border border-[#00f0ff]/65 bg-gradient-to-r from-[#1e1b4b]/95 via-[#0f172a]/95 to-[#1e1b4b]/95 px-2 pc:px-4 py-0.5 pc:py-1.5 flex items-center justify-between gap-1.5 text-xs"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-[#00f0ff] text-slate-950 font-mono-tabular font-black text-[9px] shrink-0">
                  DIARIO · {runState.dailyChallenge.dateKey}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-[#ffd700] text-[10px] pc:text-[11px] truncate">
                  <Flame className="w-3 h-3 text-[#fb923c] shrink-0" aria-hidden="true" />
                  <span className="truncate">{runState.dailyChallenge.modifierTitle}</span>
                </span>
              </div>

              <div className="flex items-center gap-1.5 pc:gap-2 font-mono-tabular text-[10px] pc:text-[11px] font-bold shrink-0 whitespace-nowrap">
                <span className="text-rose-300">1❤️</span>
                <span className="text-[#00f0ff]">
                  Peligro: {Math.round(runState.totalPeligro ?? 0)}
                </span>
              </div>
            </section>
          )}

        {/* MARCADOR DEL ESTADIO (solo PC >= 1025px) */}
        {inGameArena && (
          <section
            aria-label="Marcador del Partido"
            className="hidden pc:flex dugout-shelf border-2 border-white/20 rounded-2xl px-5 py-2.5 items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <div className="font-display text-3xl font-extrabold tracking-wide text-white tabular-nums flex items-center gap-2">
                <span className="text-[#34d399]">TÚ {matchState.golesUsuario}</span>
                <span className="text-slate-400 text-xl">-</span>
                <span className="text-[#ff6b6b]">{matchState.golesRival} RIVAL</span>
              </div>
            </div>

            <div className="font-display text-xl font-bold text-[#ffd700] tracking-wide">
              {formatGoalTargetText(matchState.golesUsuario, matchState.golesRival)}
            </div>
          </section>
        )}

        {/* PREPARACIÓN PRE-PARTIDO: FORMACIÓN TÁCTICA Y PERKS */}
        {runState.phase === 'PRE_MATCH' && (
          <div className="flex-1 min-h-0 flex flex-col md:block md:space-y-2 pc:space-y-4">
            <div className="hidden md:block">
              <PerksMedalRack
                perks={runState.perks}
                maxSlots={runState.maxPerkSlots}
                isHomeGame={runState.opponent.isHomeGame}
                bossModifier={runState.opponent.bossModifier}
                onReorderPerks={handleShopMovePerk}
                onSellPerk={handleSellPerk}
              />
            </div>
            <PreMatchStrategy
              run={runState}
              onSelectFormation={handleSelectPreMatchFormation}
              onStartMatch={handleStartPreMatch}
              onOpenAlbum={() => setAlbumOpen(true)}
            />
          </div>
        )}

        {/* ARENA PRINCIPAL DEL PARTIDO */}
        {inGameArena && (
          <GameArena
            run={runState}
            soundEnabled={soundEnabled}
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
            soundEnabled={soundEnabled}
            onProceedPostMatch={handleProceedPostMatch}
            onEnterShopAfterPromotion={handleEnterShopAfterPromotion}
            onRestartRun={handleNewCareer}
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
          <div className="space-y-1.5 md:space-y-2 pc:space-y-4">
            <div className="hidden md:block">
              <PerksMedalRack
                perks={runState.perks}
                maxSlots={runState.maxPerkSlots}
                onReorderPerks={handleShopMovePerk}
                onSellPerk={handleSellPerk}
              />
            </div>
            <MisterShop
              run={runState}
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
              onChangeFormation={handleShopChangeFormation}
              onMoveSquadCard={handleShopMoveSquadCard}
              onMovePerk={handleShopMovePerk}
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
        onClose={() => setAlbumOpen(false)}
      />

      <DailyChallengeModal
        isOpen={dailyModalOpen}
        dailyMeta={dailyMeta}
        lockoutRecord={dailyLockoutRecord}
        isCurrentlyInDaily={Boolean(runState.isDailyChallenge)}
        onStartDaily={handleStartDailyChallenge}
        onClose={() => setDailyModalOpen(false)}
      />

      <DailyVerificationModal
        isOpen={dailyVerificationOpen}
        verification={dailyVerificationResult}
        dailyMeta={runState.dailyChallenge ?? dailyMeta}
        onStartNormalMode={handleNewCareer}
        onClose={() => setDailyVerificationOpen(false)}
      />

      <LeaderboardsModal
        isOpen={rankingsOpen}
        onClose={() => setRankingsOpen(false)}
        initialTab={rankingsInitialTab}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((s) => !s)}
        onResetAllData={handleResetAllData}
        hasActiveRun={hasSavedRun || (!runState.isDailyChallenge && runState.phase !== 'GAME_OVER')}
        onAbandonRun={handleAbandonRun}
      />
    </div>
  );
}
