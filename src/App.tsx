import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Coins,
  Flame,
  Heart,
  Home,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  advanceFromShopToNextMatch,
  applySkipShopReward,
  buyBoosterPackInRun,
  buyShopCardAndReplace,
  buyShopPerk,
  CONTENT_VERSION,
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
  RunState,
  SkipRewardType,
  VerificationResult,
} from './core/types';
import { AlbumModal } from './components/AlbumModal';
import { ArcadeLogo } from './components/ArcadeLogo';
import { DailyChallengeModal } from './components/DailyChallengeModal';
import { DailyVerificationModal } from './components/DailyVerificationModal';
import { GameArena } from './components/GameArena';
import { MainMenu } from './components/MainMenu';
import { MisterShop } from './components/MisterShop';
import { PerksMedalRack } from './components/PerksMedalRack';
import { PostMatchPanel } from './components/PostMatchPanel';
import { PreMatchStrategy } from './components/PreMatchStrategy';
import { HallOfFameEntry, RankingsModal } from './components/RankingsModal';
import { SettingsModal } from './components/SettingsModal';
import { playHeartCrackFx, playPerkShiftFx, playShopCoinFx } from './utils/audio';

const HEART_SHARDS = [
  { sx: '-24px', sy: '-22px', srot: '-120deg', color: '#ef4444' },
  { sx: '24px', sy: '-24px', srot: '135deg', color: '#fb7185' },
  { sx: '-26px', sy: '14px', srot: '-160deg', color: '#fca5a5' },
  { sx: '26px', sy: '16px', srot: '110deg', color: '#dc2626' },
] as const;

const SAVED_RUN_KEY = 'roguefut_active_run_v1';
const HALL_OF_FAME_KEY = 'roguefut_hall_of_fame_v1';

interface SavedRunData {
  runState: RunState;
  runRngMasterSeed: string;
  runRngSnapshot: RngSuiteSnapshot;
  matchRngMasterSeed: string;
  matchRngSnapshot: RngSuiteSnapshot;
  decisionLog: AccionJugador[];
  savedAt: string;
}

function loadSavedRun(): SavedRunData | null {
  try {
    const raw = localStorage.getItem(SAVED_RUN_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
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
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [dailyVerificationOpen, setDailyVerificationOpen] = useState(false);
  const [dailyVerificationResult, setDailyVerificationResult] =
    useState<VerificationResult | null>(null);
  const [rankingsOpen, setRankingsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hasSavedRun, setHasSavedRun] = useState<boolean>(() => Boolean(loadSavedRun()));
  const [hallOfFame, setHallOfFame] = useState<HallOfFameEntry[]>(() => loadHallOfFame());

  const dailyDateKey = useMemo(() => getDailyDateKeyUtc(), []);
  const dailyMeta = useMemo(
    () => getDailyChallengeMeta(dailyDateKey),
    [dailyDateKey]
  );
  const [dailyLockoutRecord, setDailyLockoutRecord] =
    useState<DailyAttemptRecord | null>(() => loadDailyLockoutRecord(dailyDateKey));

  const initialSetup = useMemo(() => {
    const baseRun = createInitialRun(createRandomRunSeed());
    return {
      readyRun: baseRun,
      matchRng: new RogueFutRng(baseRun.matchState.config.seed),
      runRng: new RogueFutRng(baseRun.runSeed),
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
  const decisionLogRef = useRef<AccionJugador[]>([]);

  const recordDecision = useCallback((accion: AccionJugador) => {
    decisionLogRef.current.push(accion);
  }, []);

  const commitRun = useCallback((next: RunState) => {
    runStateRef.current = next;
    setRunState(next);
  }, []);

  // Auto-guardado y Hall of Fame
  useEffect(() => {
    if (appView !== 'game') return;
    if (runState.phase === 'GAME_OVER') {
      clearSavedRun();
      saveToHallOfFame(runState);
      setHasSavedRun(false);
      setHallOfFame(loadHallOfFame());
    } else if (
      ['PRE_MATCH', 'IN_MATCH', 'POST_MATCH', 'SHOP', 'PROMOTED'].includes(
        runState.phase
      )
    ) {
      if (!runState.isDailyChallenge) {
        saveCurrentRun(
          runState,
          runRngRef.current,
          matchRngRef.current,
          decisionLogRef.current
        );
        setHasSavedRun(true);
      }
    }
  }, [runState, appView]);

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

  const handleResetAllData = useCallback(() => {
    clearSavedRun();
    try {
      localStorage.removeItem(HALL_OF_FAME_KEY);
      localStorage.removeItem(`roguefut_daily_lockout_v1_${dailyMeta.dateKey}`);
    } catch {
      // ignore
    }
    setHasSavedRun(false);
    setHallOfFame([]);
    setDailyLockoutRecord(null);
  }, [dailyMeta.dateKey]);

  const finalizeAndVerifyDailyRun = useCallback(
    (finalRun: RunState) => {
      if (!finalRun.isDailyChallenge || !finalRun.dailyChallenge) return;
      const verification = verifyRun({
        versionContenido: CONTENT_VERSION,
        semilla: finalRun.runSeed,
        esRetoDiario: true,
        decisiones: [...decisionLogRef.current],
        resumenCliente: {
          partidosGanados: finalRun.matchesWon,
          divisionesSuperadas: finalRun.divisionsCleared ?? 0,
          peligroAcumulado: round2(finalRun.totalPeligro ?? 0),
          golesTotales: finalRun.totalGoalsScored,
          faseFinal: finalRun.phase,
        },
      });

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
    []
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
      commitRun(runActivateInyeccion(runStateRef.current, targetCardIds));
    },
    [commitRun, recordDecision]
  );

  const handleActivateSuero = useCallback(
    (targetCardId?: string) => {
      recordDecision({ tipo: 'ACTIVAR_SUERO', targetCardId });
      commitRun(runActivateSuero(runStateRef.current, targetCardId));
    },
    [commitRun, recordDecision]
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
    setShowingArenaImpact(true);
    commitRun(next);
    return next.matchState.history[next.matchState.history.length - 1] ?? null;
  }, [commitRun, recordDecision]);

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
    if (next.phase === 'GAME_OVER' && next.isDailyChallenge) {
      finalizeAndVerifyDailyRun(next);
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
    commitRun(buyShopPerk(runStateRef.current, replaceSlotIndex));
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
          onOpenRankings={() => setRankingsOpen(true)}
        />

        <AlbumModal
          isOpen={albumOpen}
          equippedPerks={runState.perks}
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

        <RankingsModal
          isOpen={rankingsOpen}
          onClose={() => setRankingsOpen(false)}
          hallOfFame={hallOfFame}
          dailyRecord={dailyLockoutRecord}
        />

        <SettingsModal
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((s) => !s)}
          onResetAllData={handleResetAllData}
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
    <div className="min-h-screen stadium-felt-bg text-slate-100 flex flex-col relative overflow-x-hidden">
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
      <header className="relative z-10 border-b-2 border-white/15 bg-black/75">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-6">
          {/* Zona 1: Logo Arcade 3D */}
          <ArcadeLogo />

          {/* Zona 2: Vidas + Insignia de División + Monedero */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-5">
            {/* 3 Corazones Rojos */}
            <div
              className="flex items-center gap-1"
              aria-label={`${runState.lives} de ${runState.maxLives} vidas`}
            >
              {Array.from({ length: runState.maxLives }).map((_, idx) => {
                const alive = idx < runState.lives;
                const isCracking = crackingHeartIdx === idx;
                return (
                  <div
                    key={`heart-${idx}`}
                    className="relative w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center"
                  >
                    {isCracking ? (
                      <>
                        <svg
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                          className="gpu-layer w-7 h-7 animate-heart-crack"
                        >
                          <path
                            d="M12 21s-6.8-4.4-9.2-8.4C.9 9.4 2.4 5 6.4 4.3c2.1-.4 4.1.5 5.1 2l-1.4 4.1 2.4 2.6-1.8 3.8L12 21z"
                            fill="#ef4444"
                            stroke="#fecdd3"
                            strokeWidth="1.2"
                            transform="translate(-1.3,-0.6) rotate(-8 12 12)"
                          />
                          <path
                            d="M12 21s6.8-4.4 9.2-8.4C23.1 9.4 21.6 5 17.6 4.3c-2.1-.4-4.1.5-5.1 2l-1.4 4.1 2.4 2.6-1.8 3.8L12 21z"
                            fill="#b91c1c"
                            stroke="#fecdd3"
                            strokeWidth="1.2"
                            transform="translate(1.5,0.6) rotate(9 12 12)"
                          />
                        </svg>
                        {HEART_SHARDS.map((sh, sIdx) => (
                          <span
                            key={sIdx}
                            aria-hidden="true"
                            style={
                              {
                                '--sx': sh.sx,
                                '--sy': sh.sy,
                                '--srot': sh.srot,
                                backgroundColor: sh.color,
                                clipPath: 'polygon(50% 0%, 100% 45%, 65% 100%, 10% 65%)',
                              } as React.CSSProperties
                            }
                            className="gpu-layer pointer-events-none absolute w-2.5 h-2.5 animate-crystal-shard"
                          />
                        ))}
                      </>
                    ) : (
                      <Heart
                        className={`w-5 h-5 sm:w-6 sm:h-6 transition-colors ${
                          alive
                            ? 'fill-[#ef4444] text-rose-300'
                            : 'text-slate-600/80'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Insignia de División y Partido */}
            <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-white whitespace-nowrap shrink-0">
              <Trophy
                className={`w-4 h-4 shrink-0 ${
                  runState.hasContinentalTrophy ? 'text-[#00f0ff]' : 'text-[#ffd700]'
                }`}
                aria-hidden="true"
              />
              <span>
                {runState.isInfiniteMode
                  ? `Élite T${runState.infiniteSeason} · P${runState.matchNumber}/${getMatchesInDivision(
                      runState.division
                    )}`
                  : `${divisionInfo.tierLabel} · P${runState.matchNumber}/${getMatchesInDivision(
                      runState.division
                    )}`}
              </span>
            </div>

            {/* Monedero Arcade */}
            <div
              className={`gpu-layer inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-xl bg-gradient-to-b from-[#facc15] to-[#eab308] text-slate-950 border-b-4 border-[#a16207] font-mono-tabular text-xs font-extrabold whitespace-nowrap shrink-0 ${
                coinHudPop ? 'animate-coin-pop' : ''
              }`}
            >
              <Coins className="w-4 h-4" aria-hidden="true" />
              <span>{runState.coins} MON</span>
            </div>
          </div>

          {/* Zona 3: Botón Menú Principal y Sonido */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label={soundEnabled ? 'Silenciar audio' : 'Activar audio'}
              className="arcade-btn-slate inline-flex items-center gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#00f0ff]" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setAppView('menu')}
              aria-label="Volver al Menú Principal"
              className="arcade-btn-slate inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 text-xs font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer text-[#ffd700]"
            >
              <Home className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />
              <span className="hidden sm:inline">Menú</span>
            </button>
          </div>
        </div>
      </header>

      {/* CONTENEDOR DEL ESTADIO */}
      <main className="relative z-10 flex-1 max-w-[1200px] w-full mx-auto px-2.5 sm:px-6 py-2.5 sm:py-4 space-y-2.5 sm:space-y-4">
        {/* BANNER ACTIVO DE RETO DIARIO */}
        {runState.isDailyChallenge && runState.dailyChallenge && (
          <section
            aria-label="Banner de Reto Diario Activo"
            className="rounded-2xl border-2 border-[#00f0ff]/65 bg-gradient-to-r from-[#1e1b4b]/95 via-[#0f172a]/95 to-[#1e1b4b]/95 px-3.5 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#00f0ff] text-slate-950 font-mono-tabular font-black text-[10px]">
                RETO DIARIO · {runState.dailyChallenge.dateKey}
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-[#ffd700]">
                <Flame className="w-3.5 h-3.5 text-[#fb923c]" aria-hidden="true" />
                {runState.dailyChallenge.modifierTitle}:
              </span>
              <span className="text-slate-200">
                {runState.dailyChallenge.modifierDescription}
              </span>
            </div>

            <div className="flex items-center gap-3 font-mono-tabular text-[11px] font-bold shrink-0">
              <span className="text-rose-300">1 VIDA ❤️</span>
              <span className="text-[#00f0ff]">
                Peligro: {Math.round(runState.totalPeligro ?? 0)}
              </span>
            </div>
          </section>
        )}

        {/* MARCADOR DEL ESTADIO (visible durante el partido) */}
        {inGameArena && (
          <section
            aria-label="Marcador del Partido"
            className="dugout-shelf border-2 border-white/20 rounded-2xl px-3.5 sm:px-5 py-2 sm:py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-4"
          >
            <div className="flex items-center gap-3">
              <div className="font-display text-2xl sm:text-4xl font-extrabold tracking-wide text-white tabular-nums flex items-center gap-2">
                <span className="text-[#34d399]">TÚ {matchState.golesUsuario}</span>
                <span className="text-slate-400 text-xl sm:text-2xl">-</span>
                <span className="text-[#ff6b6b]">{matchState.golesRival} RIVAL</span>
              </div>
            </div>

            <div className="font-display text-base sm:text-2xl font-bold text-[#ffd700] tracking-wide">
              {formatGoalTargetText(matchState.golesUsuario, matchState.golesRival)}
            </div>
          </section>
        )}

        {/* PREPARACIÓN PRE-PARTIDO: FORMACIÓN TÁCTICA Y PERKS */}
        {runState.phase === 'PRE_MATCH' && (
          <div className="space-y-3 sm:space-y-4">
            <PerksMedalRack
              perks={runState.perks}
              maxSlots={runState.maxPerkSlots}
              isHomeGame={runState.opponent.isHomeGame}
              bossModifier={runState.opponent.bossModifier}
              onReorderPerks={handleShopMovePerk}
              onSellPerk={handleSellPerk}
            />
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
          <div className="py-4 sm:py-6">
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
            />
          </div>
        )}

        {/* LA TIENDA DEL MÍSTER */}
        {runState.phase === 'SHOP' && (
          <div className="space-y-3 sm:space-y-4">
            <PerksMedalRack
              perks={runState.perks}
              maxSlots={runState.maxPerkSlots}
              onReorderPerks={handleShopMovePerk}
              onSellPerk={handleSellPerk}
            />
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

      <AlbumModal
        isOpen={albumOpen}
        equippedPerks={runState.perks}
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

      <RankingsModal
        isOpen={rankingsOpen}
        onClose={() => setRankingsOpen(false)}
        hallOfFame={hallOfFame}
        dailyRecord={dailyLockoutRecord}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((s) => !s)}
        onResetAllData={handleResetAllData}
      />
    </div>
  );
}
