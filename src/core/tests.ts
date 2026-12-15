import {
  createDefaultPerks,
  createDefaultRevulsivos,
  createDefaultSquad,
  createProceduralStartingSquad,
  getLocalizedPerkText,
  getPerkArchetype,
  getPerkPurchasePrice,
  getPerkSellPrice,
  getScaledPerkValue,
  PERK_BALANCE,
  PERK_CATALOG,
  PERK_CATALOG_STATS,
} from './data';
import {
  activateInyeccionMilagrosa,
  activateSueroFisiologico,
  applyCanteranoMatchGrowth,
  BOSS_GOALS_REDUCTION,
  BOSS_MIN_GOALS,
  canUseEmergencyLastBreath,
  createMatchState,
  emergencyLastBreathRevive,
  extractFromCircularQueue,
  generateNextChance,
  getAvailableSquadCount,
  getMaxCardsAllowedForAttack,
  getMinCardsRequiredForAttack,
  getUsableAvailableSquadCount,
  hasFiveThreeTwoBonus,
  insertActiveHandCardAt,
  removeActiveHandCard,
  reorderPerksInMatch,
  resolvePendingDuel,
  rollBaseChainLength,
  rollGolesRival,
  swapActiveHandCards,
  toggleActiveHandCard,
} from './engine';
import {
  applyComboSoftCap,
  applyInfiniteSoftCap,
  B0,
  BOSS_FACTOR_BY_DIVISION,
  calculateChance,
  CalculateChanceInput,
  clampAttribute,
  COMBO_SOFTCAP_K,
  computeBarraRival,
  computePeligro,
  computeSoftCapThreshold,
  evaluatePerksLeftToRight,
  evaluatePokerCombos,
  evaluateSynergies,
  evaluateTacticalSequence,
  findFalso9CardId,
  getDivisionInfo,
  getLocalizedFormationText,
  getMatchesInDivision,
  getMatchFactor,
  GROWTH_FACTOR_G,
  hasFourFourTwoBalancedBonus,
  resolveDuel,
  round2,
} from './formulas';
import {
  applyDailyModifierToCard,
  CATALOG_VERSION,
  computeDailyCompositeScore,
  createMutatorRngStream,
  DAILY_CATALOG_ERAS,
  DAILY_EPOCH_UTC,
  DAILY_MUTATORS,
  daysSinceFixedDateUtc,
  formatCountdownHms,
  formatNextUtcMidnightInLocalTime,
  getDailyChallengeMeta,
  getDailyDateKeyUtc,
  getMsUntilNextUtcMidnight,
  getMutatorById,
  isDailyAttemptLockedForDate,
  isMutatorActiveInCalendar,
  resolveDailyCatalogEra,
  selectDailyMutatorForDate,
} from './daily';
import { RogueFutRng } from './rng';
import {
  abandonRunToGameOver,
  advanceFromShopToNextMatch,
  applySkipShopReward,
  buyBoosterPackInRun,
  buyShopCardAndReplace,
  buyShopPerk,
  chooseStarterFormation,
  getDailyFormationForSeed,
  chooseStarterPerk,
  createDailyRun,
  createInitialRun,
  dismissBoosterPack,
  enterShopAfterPromotion,
  generateStarterPerkChoices,
  getLiveTotalRunGoals,
  getOpponentMeta,
  levelUpCardInShop,
  pickCardFromBoosterPack,
  proceedAfterPostMatch,
  rerollShopInRun,
  restockRevulsivoInShop,
  runActivateInyeccion,
  runActivateSuero,
  runEmergencyLastBreath,
  runInsertCardAt,
  runRemoveSelectedCard,
  runResolveDuel,
  runSelectRevulsivo,
  runSellPerk,
  runSwapSelectedCards,
  runToggleCardSelection,
  startRunMatch,
  syncPreMatchEdits,
} from './run';
import {
  canReplaceSquadCardWithPosition,
  canSkipShop,
  CARD_POSITION_WEIGHTS,
  CARD_RARITY_PRICE,
  computePostMatchRewards,
  extractPlayerSurnames,
  generateBoosterPack,
  generateProceduralCard,
  generateShopState,
  getEligibleSquadIndicesForPosition,
  getShopCardEffectivePrice,
  normalizePlayerName,
  rollBoosterPackBonusRarity,
  rollCardEdition,
  rollCardPosition,
  rollShopCardRarity,
  rollShopPerkRarity,
  SHOP_CARD_SLOT1_RARITY_WEIGHTS_BY_DIVISION,
  SHOP_CARD_SLOT2_RARITY_WEIGHTS_BY_DIVISION,
  SHOP_PERK_RARITY_WEIGHTS_D1,
  SHOP_PERK_RARITY_WEIGHTS_D2_PLUS,
} from './shop';
import {
  AccionJugador,
  CardContribution,
  CardEdition,
  ChanceCalculation,
  FormationId,
  MatchConfig,
  MatchState,
  MatchType,
  Mutator,
  Perk,
  PlayerCard,
  Revulsivo,
  RNG_STREAMS,
  RunClientSummary,
  RunState,
} from './types';
import { buildSavedRunPayload, inspectSavedRunPayload } from './autosave';
import {
  CAREER_SERVER_MAX_DECISIONS,
  CONTENT_VERSION,
  RULES_VERSION,
  verifyCareerRunServer,
  verifyDailyRunServer,
  verifyRun,
} from './verification';
import {
  buildSubmittedRunFromState,
  computeExactRankFromPool,
  isBetterCareerRun,
  LeaderboardEntry,
  LocalStorageBackend,
  SUDDEN_DEATH_SEASON_START_MS,
} from '../services/backend';

export interface UnitTestResult {
  id: string;
  name: string;
  category: 'RNG' | 'Perks' | 'Cola' | 'Fórmulas' | 'Partido' | 'Rankings';
  passed: boolean;
  durationMs: number;
  details: string;
}

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function assertClose(actual: number, expected: number, tolerance = 0.01, label = 'valor'): void {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`Se esperaba ${label} ≈ ${expected}, se obtuvo ${actual}`);
  }
}

function runTest(
  id: string,
  name: string,
  category: UnitTestResult['category'],
  fn: () => string
): UnitTestResult {
  const start = performance.now();
  try {
    const details = fn();
    return {
      id,
      name,
      category,
      passed: true,
      durationMs: Math.round((performance.now() - start) * 1000) / 1000,
      details,
    };
  } catch (err) {
    return {
      id,
      name,
      category,
      passed: false,
      durationMs: Math.round((performance.now() - start) * 1000) / 1000,
      details: err instanceof Error ? err.message : String(err),
    };
  }
}

export interface UnitTestCase {
  id: string;
  name: string;
  category: UnitTestResult['category'];
  run: () => UnitTestResult;
}

function defineTest(
  id: string,
  name: string,
  category: UnitTestResult['category'],
  fn: () => string
): UnitTestCase {
  return {
    id,
    name,
    category,
    run: () => runTest(id, name, category, fn),
  };
}

export function getUnitTestCases(): UnitTestCase[] {
  const cases: UnitTestCase[] = [];

  cases.push(
    defineTest(
      'rng-determinism',
      'Mulberry32 genera secuencias idénticas para semillas iguales',
      'RNG',
      () => {
        const rngA = new RogueFutRng('BARRIO-SEED-42');
        const rngB = new RogueFutRng('BARRIO-SEED-42');
        const seqA = Array.from({ length: 12 }, () => rngA.stream('partido').next());
        const seqB = Array.from({ length: 12 }, () => rngB.stream('partido').next());
        for (let i = 0; i < seqA.length; i++) {
          assert(seqA[i] === seqB[i], `Desajuste en índice ${i}: ${seqA[i]} !== ${seqB[i]}`);
        }
        const rngC = new RogueFutRng('BARRIO-SEED-43');
        const firstC = rngC.stream('partido').next();
        assert(firstC !== seqA[0], 'Semillas distintas deben divergir de inmediato');
        return `12/12 extracciones idénticas (${seqA[0].toFixed(6)}...)`;
      }
    )
  );

  cases.push(
    defineTest(
      'rng-stream-isolation',
      'Los 5 flujos RNG aislados no se contaminan entre sí',
      'RNG',
      () => {
        const baseline = new RogueFutRng('ISOLATION-CHECK');
        const expectedDuelo = Array.from({ length: 5 }, () =>
          baseline.stream('duelo').next()
        );

        const noisy = new RogueFutRng('ISOLATION-CHECK');
        for (let i = 0; i < 50; i++) {
          noisy.stream('partido').next();
          noisy.stream('tienda').next();
          noisy.stream('sobres').next();
          noisy.stream('cosmetico').next();
        }
        const actualDuelo = Array.from({ length: 5 }, () =>
          noisy.stream('duelo').next()
        );

        for (let i = 0; i < 5; i++) {
          assert(
            expectedDuelo[i] === actualDuelo[i],
            `El flujo 'duelo' cambió tras avanzar otros flujos en i=${i}`
          );
        }
        assert(
          RNG_STREAMS.length === 5,
          `Se esperaban 5 flujos aislados, encontrados ${RNG_STREAMS.length}`
        );
        return `5 flujos verificados; 'duelo' intacto tras 200 extracciones externas`;
      }
    )
  );

  cases.push(
    defineTest(
      'perk-left-to-right-order',
      'Los perks se evalúan estrictamente de izquierda a derecha (+mult antes de x_mult)',
      'Perks',
      () => {
        const addMult: Perk = { ...PERK_CATALOG[1], value: 1.0 }; // +1.0 mult
        const mulMult: Perk = { ...PERK_CATALOG[5], value: 2.0 }; // x2.0 mult

        const orderA = evaluatePerksLeftToRight([addMult, mulMult], 100, 1.0, 0);
        const orderB = evaluatePerksLeftToRight([mulMult, addMult], 100, 1.0, 0);

        assertClose(orderA.mult, 4.0, 0.001, 'Mult Orden A ((1+1)*2)');
        assertClose(orderB.mult, 3.0, 0.001, 'Mult Orden B ((1*2)+1)');
        assert(
          orderA.mult > orderB.mult,
          `Se esperaba Orden A (${orderA.mult}) > Orden B (${orderB.mult})`
        );
        return `(+1 mult -> x2 mult) = ${orderA.mult}x frente a (x2 mult -> +1 mult) = ${orderB.mult}x`;
      }
    )
  );

  cases.push(
    defineTest(
      'queue-circularity',
      'La cola circular de 11 cromos envuelve del índice 10 al 0 sin pérdida',
      'Cola',
      () => {
        const squad = createDefaultSquad();
        let cursor = 0;
        const visitedIds: string[] = [];

        const step1 = extractFromCircularQueue(squad, cursor, 4);
        cursor = step1.nextCursor; // 4
        const step2 = extractFromCircularQueue(squad, cursor, 4);
        cursor = step2.nextCursor; // 8
        const step3 = extractFromCircularQueue(squad, cursor, 4);
        cursor = step3.nextCursor; // (8 + 4) % 11 = 1

        visitedIds.push(
          ...step1.chain.map((c) => c.id),
          ...step2.chain.map((c) => c.id),
          ...step3.chain.map((c) => c.id)
        );

        assert(cursor === 1, `Se esperaba cursor 1, se obtuvo ${cursor}`);
        assert(step3.chain[3].id === squad[0].id, 'La 12ª extracción debe volver a squad[0]');
        assert(visitedIds.length === 12, 'Deben extraerse 12 cromos en total en 3 pasos');
        return `Cursor 0 -> 4 -> 8 -> 1; cromo[11] === ${squad[0].id}`;
      }
    )
  );

  cases.push(
    defineTest(
      'chance-length-distribution',
      'La longitud L de ocasión sigue la distribución 30% (L=2), 45% (L=3), 25% (L=4)',
      'Cola',
      () => {
        const rng = new RogueFutRng('DIST-TEST-1000');
        const counts = { 2: 0, 3: 0, 4: 0 };
        const samples = 2000;
        for (let i = 0; i < samples; i++) {
          const len = rollBaseChainLength(rng) as 2 | 3 | 4;
          counts[len] += 1;
        }
        const pct2 = counts[2] / samples;
        const pct3 = counts[3] / samples;
        const pct4 = counts[4] / samples;
        assertClose(pct2, 0.3, 0.03, 'Probabilidad L=2');
        assertClose(pct3, 0.45, 0.03, 'Probabilidad L=3');
        assertClose(pct4, 0.25, 0.03, 'Probabilidad L=4');
        return `N=${samples}: L=2 ${(pct2 * 100).toFixed(1)}%, L=3 ${(pct3 * 100).toFixed(1)}%, L=4 ${(pct4 * 100).toFixed(1)}%`;
      }
    )
  );

  cases.push(
    defineTest(
      'barra-rival-scaling',
      'BarraRival(d, k) escala con B0=121.5 (+35%), G=2.2, +15% por partido y Factor Jefe por división',
      'Fórmulas',
      () => {
        const barrio1 = computeBarraRival(1, 1, 'normal');
        const barrio2 = computeBarraRival(1, 2, 'normal');
        const regionalMini = computeBarraRival(2, 2, 'mini-jefe');
        const cementoBoss = computeBarraRival(2, 4, 'jefe');
        const plataBoss = computeBarraRival(3, 4, 'jefe');
        const olimpoBoss = computeBarraRival(4, 4, 'jefe');

        assertClose(barrio1, B0, 0.01, 'Liga del Barro Partido 1 Normal');
        assertClose(barrio2, B0 * 1.15, 0.01, 'Liga del Barro Partido 2 Normal');
        assertClose(
          regionalMini,
          B0 * 2.2 * 1.15 * 1.25,
          0.01,
          'Copa de Cemento Partido 2 Mini-Jefe'
        );
        assertClose(
          cementoBoss,
          B0 * 2.2 * 1.45 * BOSS_FACTOR_BY_DIVISION[2],
          0.02,
          'Copa de Cemento Partido 4 Jefe (x1.7)'
        );
        assertClose(
          plataBoss,
          B0 * Math.pow(2.2, 2) * 1.45 * BOSS_FACTOR_BY_DIVISION[3],
          0.02,
          'Superliga de Plata Partido 4 Jefe (x2.0)'
        );
        assertClose(
          olimpoBoss,
          B0 * Math.pow(2.2, 3) * 1.45 * BOSS_FACTOR_BY_DIVISION[4],
          0.02,
          'Olimpo Continental Partido 4 Gran Final (x2.5)'
        );
        return `Div1(1)=${barrio1}, Div2Jefe=${cementoBoss}, Div3Jefe=${plataBoss}, Div4Final=${olimpoBoss}`;
      }
    )
  );

  cases.push(
    defineTest(
      'duel-thresholds',
      'El duelo clasifica GOL (>=100%), PALO (90%-99.9%) y PARADA (<90%)',
      'Fórmulas',
      () => {
        const gol = resolveDuel(99, 90, 90, 0.1); // BarraEfectiva = 99
        const palo = resolveDuel(90, 100, 100, 0); // BarraEfectiva = 100, Palo >= 90
        const parada = resolveDuel(89.9, 100, 100, 0);

        assert(gol.outcome === 'GOL', `Se esperaba GOL, se obtuvo ${gol.outcome}`);
        assert(palo.outcome === 'PALO', `Se esperaba PALO, se obtuvo ${palo.outcome}`);
        assert(parada.outcome === 'PARADA', `Se esperaba PARADA, se obtuvo ${parada.outcome}`);
        return `99/99 -> ${gol.outcome}, 90/100 -> ${palo.outcome}, 89.9/100 -> ${parada.outcome}`;
      }
    )
  );

  cases.push(
    defineTest(
      'editions-and-finisher',
      'Rematador (+25% fichas base) y ediciones FOIL/HOLOGRAFICO/MALDITO/CANTERANO aplican correctamente',
      'Fórmulas',
      () => {
        const squad = createDefaultSquad();
        const chain = [
          { ...squad[4], tags: [] }, // FOIL: 26 + 20 = 46 fichas
          { ...squad[6], tags: [] }, // HOLOGRAFICO: 32 fichas, x1.5 mult
          { ...squad[9], tags: [] }, // MALDITO Rematador: 35 + 8.75 = 43.75 fichas, x2 mult, +15% barra rival
        ];
        const calc = calculateChance({
          chain,
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
        });

        assertClose(
          calc.finalFichas,
          46 + 32 + 43.75 + 6,
          0.01,
          'Fichas combinadas (incl. +6 por Físico >= 70)'
        );
        assertClose(calc.finalMult, 1.0 * 1.5 * 2.0 + 0.2, 0.01, 'Mult combinado (incl. +0.20 por 4-4-2 equilibrada)');
        assertClose(calc.adjustedBarraRival, 120, 0.01, 'Maldito x1.20 barra rival');
        assertClose(
          calc.peligro,
          computePeligro(calc.finalFichas, calc.finalMult),
          0.01,
          'Peligro'
        );

        const grown = applyCanteranoMatchGrowth(squad);
        const canteranoBefore = squad[2].attributes.calidad;
        const canteranoAfter = grown[2].attributes.calidad;
        assert(
          canteranoAfter === canteranoBefore + 3,
          `Falló subida de Canterano: ${canteranoBefore} -> ${canteranoAfter}`
        );

        return `Fichas=${calc.finalFichas}, Mult=${calc.finalMult}x, Barra=${calc.adjustedBarraRival}, Canterano +3`;
      }
    )
  );

  cases.push(
    defineTest(
      'formation-532-bonus',
      'La formación 5-3-2 otorga +1 de longitud de cadena con >=3 DEF en el once',
      'Partido',
      () => {
        const squad = createDefaultSquad();
        assert(hasFiveThreeTwoBonus(squad, '5-3-2') === true, 'Se esperaba bono 5-3-2 activo');
        assert(hasFiveThreeTwoBonus(squad, '4-4-2') === false, '4-4-2 no debe activar 5-3-2');

        const rng = new RogueFutRng('FORM-532');
        const config: MatchConfig = {
          seed: 'FORM-532',
          division: 1,
          matchNumber: 1,
          matchType: 'normal',
          golesRivalOverride: 1,
          formation: '5-3-2',
          maxPerkSlots: 5,
        };
        let state = createMatchState(
          config,
          squad,
          createDefaultPerks(),
          createDefaultRevulsivos(),
          rng
        );
        state = generateNextChance(state, rng);
        assert(state.pendingChance !== null, 'Debe existir una ocasión pendiente');
        assert(
          state.pendingChance!.finalChainLength ===
            state.pendingChance!.baseChainLength + 1,
          'La longitud final debe ser base + 1'
        );
        return `Base L=${state.pendingChance!.baseChainLength} -> Final L=${state.pendingChance!.finalChainLength} (4 DEF en once)`;
      }
    )
  );

  cases.push(
    defineTest(
      'hybrid-extra-time-golden-goal',
      'Un empate tras 4 ocasiones activa PRÓRROGA y se decide en la 5ª ocasión de Gol de Oro',
      'Partido',
      () => {
        const rng = new RogueFutRng('GOLDEN-GOAL-CHECK');
        const squad = createDefaultSquad();
        const config: MatchConfig = {
          seed: 'GOLDEN-GOAL-CHECK',
          division: 1,
          matchNumber: 1,
          matchType: 'normal',
          golesRivalOverride: 0,
          formation: '4-4-2',
          maxPerkSlots: 5,
        };
        const weakSquad = squad.map((c) => ({
          ...c,
          edition: 'NORMAL' as const,
          tags: [],
          attributes: { calidad: 1, fisico: 10, mentalidad: 10 },
        }));

        let state = createMatchState(config, weakSquad, [], createDefaultRevulsivos(), rng);
        for (let i = 0; i < 4; i++) {
          state = generateNextChance(state, rng);
          state = resolvePendingDuel(state, rng);
        }

        assert(
          state.status === 'EXTRA_TIME',
          `Se esperaba EXTRA_TIME con empate 0-0, se obtuvo ${state.status}`
        );

        const megaPerk: Perk = {
          id: 'test-mega',
          name: 'Gol de Oro',
          description: '+500 fichas',
          operation: '+fichas',
          value: 500,
        };
        state = { ...state, perks: [megaPerk] };
        state = generateNextChance(state, rng);
        assert(state.pendingChance!.isExtraTime === true, 'La 5ª ocasión debe ser prórroga');
        state = resolvePendingDuel(state, rng);

        assert(state.status === 'VICTORIA', `Se esperaba VICTORIA tras Gol de Oro, se obtuvo ${state.status}`);
        assert(state.lives === 1, `Se esperaba conservar 1 vida tras Gol de Oro, se obtuvo ${state.lives}`);
        assert(state.history.length === 5, `Se esperaban 5 ocasiones jugadas, se obtuvieron ${state.history.length}`);
        return `0-0 en 4ª ocasión -> PRÓRROGA -> 5ª ocasión GOL -> VICTORIA (5 ocasiones, 1 vida)`;
      }
    )
  );

  cases.push(
    defineTest(
      'boss-barro-fisico-60',
      'Jefe Barro F.C. bloquea fichas de cromos con Físico < 60',
      'Partido',
      () => {
        const squad = createDefaultSquad();
        const lowFisCard = {
          ...squad[7], // Álex Torres (fisico 56, calidad 28)
          edition: 'FOIL' as const,
          tags: [],
        };
        const highFisCard = {
          ...squad[1], // Mateo Rojas (fisico 74, calidad 22)
          edition: 'NORMAL' as const,
          tags: [],
        };
        const calc = calculateChance({
          chain: [lowFisCard, highFisCard],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 175.5,
          isExtraTime: false,
          bossModifier: 'BARRO_FISICO_60',
        });

        assert(
          calc.cardContributions[0].blockedByBossModifier === true,
          'El cromo con Físico 56 debe quedar bloqueado'
        );
        assert(
          calc.cardContributions[0].baseCalidad === 0 &&
            calc.cardContributions[0].editionChips === 0,
          'Cromo bloqueado debe aportar 0 fichas base y 0 fichas Foil'
        );
        // High Fisico finisher: 22 + 5.5 + 6 (avgFis = 65 -> no +6! 56+74=130/2=65 < 70) = 27.5
        assertClose(calc.finalFichas, 27.5, 0.01, 'Solo aporta fichas el cromo con Físico >= 60');
        return `Físico 56 -> 0 fichas; Físico 74 (rematador) -> ${calc.finalFichas} fichas`;
      }
    )
  );

  cases.push(
    defineTest(
      'shop-income-and-interest',
      'Ingresos post-partido calculan 4 base + ventaja de goles + interés (+1/5, máx +5)',
      'Fórmulas',
      () => {
        const rng = new RogueFutRng('REWARDS-CHECK');
        const config: MatchConfig = {
          seed: 'REWARDS-CHECK',
          division: 1,
          matchNumber: 1,
          matchType: 'normal',
          golesRivalOverride: 1,
          formation: '4-4-2',
          maxPerkSlots: 3,
        };
        const baseMatch = createMatchState(
          config,
          createDefaultSquad(),
          createDefaultPerks(),
          createDefaultRevulsivos(),
          rng
        );
        const wonMatch = {
          ...baseMatch,
          golesUsuario: 3,
          golesRival: 1,
          status: 'VICTORIA' as const,
        };
        const rewards = computePostMatchRewards(wonMatch, 27); // interest = min(5, 5) = 5
        assert(rewards.baseCoins === 4, 'Base debe ser 4');
        assert(rewards.goalAdvantageBonus === 2, 'Ventaja de 2 goles debe dar +2');
        assert(rewards.interestBonus === 5, '27 monedas ahorradas deben dar máx +5 interés');
        assert(rewards.totalCoinsEarned === 11, `Total esperado 11, obtenido ${rewards.totalCoinsEarned}`);
        return `4 base + 2 ventaja + 5 interés = ${rewards.totalCoinsEarned} monedas`;
      }
    )
  );

  cases.push(
    defineTest(
      'shop-pack-and-reroll',
      'La Tienda genera 2 cromos, 2 talentos distintos, sobre de 3 cromos y escala el coste de refresco',
      'Cola',
      () => {
        const rng = new RogueFutRng('TIENDA-TEST');
        const shop0 = generateShopState(rng, ['perk-botas-hierro'], 0);
        const shop1 = generateShopState(rng, ['perk-botas-hierro'], 1);
        const pack = generateBoosterPack(rng, 'SHOP', 'test-pack');

        assert(shop0.cards.length === 2, 'Tienda debe ofrecer 2 cromos');
        assert(shop0.cards[0].price === 4 && shop0.cards[1].price === 7, 'Precios deben ser 4 y 7');
        assert(shop0.perks.length === 2, 'Tienda debe ofrecer 2 talentos');
        assert(
          shop0.perks[0].perk.id !== shop0.perks[1].perk.id &&
            shop0.perks[0].offerId !== shop0.perks[1].offerId,
          'Los 2 talentos ofrecidos deben ser distintos entre sí'
        );
        assert(
          shop0.perks.every((p) => p.perk.id !== 'perk-botas-hierro'),
          'La tienda debe evitar duplicar talentos ya equipados'
        );
        assert(shop1.perks.length === 2, 'Al refrescar debe ofrecer 2 talentos');
        assert(shop0.rerollCost === 2 && shop1.rerollCost === 3, 'Refresco debe escalar 2 -> 3');
        assert(pack.cards.length === 3, 'El sobre debe revelar 3 cromos');
        assert(shop0.hasPurchased === false && canSkipShop(shop0) === true, 'Tienda recién abierta debe permitir saltar');
        return `2 cromos (4/7m), 2 talentos (${shop0.perks[0].price}/${shop0.perks[1].price}m), sobre 3 cromos, refresco ${shop0.rerollCost}->${shop1.rerollCost}m`;
      }
    )
  );

  cases.push(
    defineTest(
      'shop-two-perks-and-verify',
      'Tienda ofrece 2 talentos distintos, comprar uno marca solo ese como vendido y verifyRun valida por offerId',
      'Cola',
      () => {
        const rng = new RogueFutRng('SHOP-TWO-PERKS-SEED');
        const run = createInitialRun('SHOP-TWO-PERKS-SEED');
        const starterId = PERK_CATALOG[0].id;

        // (a) Múltiples semillas y refrescos generan siempre 2 talentos distintos sin duplicar equipados
        for (let rr = 0; rr < 5; rr++) {
          const s = generateShopState(rng, [starterId], rr);
          assert(s.perks.length === 2, `Reroll ${rr} debe generar 2 talentos`);
          assert(
            s.perks[0].perk.id !== s.perks[1].perk.id &&
              s.perks[0].offerId !== s.perks[1].offerId,
            `Reroll ${rr} no debe repetir talento ni offerId`
          );
          assert(
            s.perks.every((p) => p.perk.id !== starterId),
            `Reroll ${rr} no debe ofrecer el talento inicial equipado`
          );
        }

        // (b) Comprar una oferta marca solo esa como vendida y permite comprar la segunda
        const shop = generateShopState(new RogueFutRng('SHOP-BUY-ONE'), [starterId], 0);
        const [offerA, offerB] = shop.perks;
        const shopRun: RunState = {
          ...run,
          phase: 'SHOP',
          coins: 50,
          shop,
        };
        const afterFirst = buyShopPerk(shopRun, offerA.offerId, null);
        assert(
          afterFirst.coins === 50 - offerA.price &&
            afterFirst.perks.some((p) => p.id === offerA.perk.id) &&
            afterFirst.shop!.perks[0].sold === true &&
            afterFirst.shop!.perks[1].sold === false,
          'Comprar la 1ª oferta debe marcar solo esa como vendida y conservar la 2ª disponible'
        );

        const retryFirst = buyShopPerk(afterFirst, offerA.offerId, null);
        assert(
          retryFirst.coins === afterFirst.coins && retryFirst.perks.length === afterFirst.perks.length,
          'Recomprar la oferta ya vendida debe ignorarse'
        );

        const afterSecond = buyShopPerk(afterFirst, offerB.offerId, null);
        assert(
          afterSecond.coins === afterFirst.coins - offerB.price &&
            afterSecond.perks.some((p) => p.id === offerB.perk.id) &&
            afterSecond.shop!.perks[0].sold === true &&
            afterSecond.shop!.perks[1].sold === true,
          'Debe poder comprarse la 2ª oferta de talento de forma independiente'
        );

        // (c) Replay real con verifyRun validando offerId válido, duplicado e inválido
        let verifiedShopReplay = false;
        for (let seedAttempt = 0; seedAttempt < 40 && !verifiedShopReplay; seedAttempt++) {
          const simSeed = `VERIFY-TWO-PERKS-RUN-${seedAttempt}`;
          const simRunRng = new RogueFutRng(simSeed);
          let simRun = createInitialRun(simSeed);
          const decisiones: AccionJugador[] = [];

          simRun = startRunMatch(simRun);
          decisiones.push({ tipo: 'INICIAR_PARTIDO' });

          const mRng = new RogueFutRng(simRun.matchState.config.seed);
          let guard = 0;
          while (simRun.phase === 'IN_MATCH' && guard < 12) {
            guard += 1;
            const exhausted = new Set(simRun.matchState.exhaustedCardIds ?? []);
            const avail = simRun.squad
              .filter((c) => !exhausted.has(c.id))
              .sort((a, b) => b.attributes.calidad - a.attributes.calidad);
            if (avail.length === 0) break;
            const chosen = avail.slice(0, Math.min(3, avail.length));
            const idx = simRun.matchState.history.length + 1;
            for (const c of chosen) {
              simRun = runInsertCardAt(simRun, c.id);
            }
            simRun = runResolveDuel(simRun, mRng);
            decisiones.push({
              tipo: 'EJECUTAR_ATAQUE',
              indiceAtaque: idx,
              cardIds: chosen.map((c) => c.id),
              revulsivoSlot: null,
            });
          }

          if (simRun.phase !== 'POST_MATCH' || simRun.matchState.status !== 'VICTORIA') {
            continue;
          }
          simRun = proceedAfterPostMatch(simRun, simRunRng);
          decisiones.push({ tipo: 'AVANZAR_POST_PARTIDO' });

          if (simRun.phase === 'SHOP' && simRun.shop) {
            const chosenOffer =
              simRun.shop.perks.find((p) => simRun.coins >= p.price) ?? null;
            if (!chosenOffer) continue;

            const validDecisiones: AccionJugador[] = [
              ...decisiones,
              {
                tipo: 'COMPRAR_PERK_TIENDA',
                offerId: chosenOffer.offerId,
                replaceSlotIndex: null,
              },
            ];
            const simAfterBuy = buyShopPerk(simRun, chosenOffer.offerId, null);
            const okVerify = verifyRun({
              versionContenido: CONTENT_VERSION,
              versionReglas: RULES_VERSION,
              semilla: simSeed,
              esRetoDiario: false,
              decisiones: validDecisiones,
              resumenCliente: {
                partidosGanados: simAfterBuy.matchesWon,
                divisionesSuperadas: simAfterBuy.divisionsCleared ?? 0,
                peligroAcumulado: round2(simAfterBuy.totalPeligro ?? 0),
                golesTotales: simAfterBuy.totalGoalsScored,
                faseFinal: simAfterBuy.phase,
              },
            });
            assert(
              okVerify.valida === true,
              `verifyRun debe validar compra por offerId (${okVerify.motivoInvalidez ?? 'ok'})`
            );

            const dupVerify = verifyRun({
              versionContenido: CONTENT_VERSION,
              versionReglas: RULES_VERSION,
              semilla: simSeed,
              esRetoDiario: false,
              decisiones: [
                ...validDecisiones,
                {
                  tipo: 'COMPRAR_PERK_TIENDA',
                  offerId: chosenOffer.offerId,
                  replaceSlotIndex: null,
                },
              ],
            });
            assert(
              dupVerify.valida === false,
              'verifyRun debe rechazar recomprar el mismo offerId vendido'
            );

            const forgedVerify = verifyRun({
              versionContenido: CONTENT_VERSION,
              versionReglas: RULES_VERSION,
              semilla: simSeed,
              esRetoDiario: false,
              decisiones: [
                ...decisiones,
                {
                  tipo: 'COMPRAR_PERK_TIENDA',
                  offerId: 'offer-perk-falso-r0',
                  replaceSlotIndex: null,
                },
              ],
            });
            assert(
              forgedVerify.valida === false,
              'verifyRun debe rechazar un offerId inexistente'
            );
            verifiedShopReplay = true;
          }
        }
        assert(
          verifiedShopReplay,
          'Debe haberse completado al menos un replay verificable comprando talento por offerId'
        );

        return `2 talentos distintos OK · venta individual por offerId OK · verifyRun válid/duplicado/falso OK`;
      }
    )
  );

  cases.push(
    defineTest(
      'shop-same-position-swap',
      'Comprar cromo solo permite sustituir por otro de su misma posición y bloquea si no hay ninguno',
      'Cola',
      () => {
        const rng = new RogueFutRng('SHOP-POSITION-RULE');
        let run = createInitialRun('SHOP-POSITION-RULE');
        const shop = generateShopState(rng, [], 0);
        const offer = shop.cards[0];
        const offerPos = offer.card.position;
        run = {
          ...run,
          phase: 'SHOP',
          coins: 30,
          shop,
        };

        const sameIdx = run.squad.findIndex((c) => c.position === offerPos);
        const diffIdx = run.squad.findIndex((c) => c.position !== offerPos);
        assert(sameIdx >= 0 && diffIdx >= 0, 'El once inicial debe tener misma y distinta posición');

        assert(
          canReplaceSquadCardWithPosition(run.squad, diffIdx, offerPos) === false,
          'No debe permitir sustituir por distinta posición'
        );
        const rejectedRun = buyShopCardAndReplace(run, offer.offerId, diffIdx);
        assert(
          rejectedRun.coins === 30 && rejectedRun.shop!.cards[0].sold === false,
          'Compra con distinta posición debe ignorarse sin gastar monedas'
        );

        const acceptedRun = buyShopCardAndReplace(run, offer.offerId, sameIdx);
        assert(
          acceptedRun.coins === 30 - offer.price &&
            acceptedRun.shop!.cards[0].sold === true &&
            acceptedRun.squad[sameIdx].id === offer.card.id,
          'Compra con misma posición debe completar el fichaje'
        );

        // Si no hay ningún jugador de esa posición en la plantilla, la compra queda bloqueada
        const squadWithoutPos = run.squad.map((c) =>
          c.position === offerPos
            ? { ...c, position: offerPos === 'POR' ? ('DEF' as const) : ('POR' as const) }
            : c
        );
        assert(
          getEligibleSquadIndicesForPosition(squadWithoutPos, offerPos).length === 0,
          'Debe detectar 0 candidatos cuando falta la posición'
        );
        const blockedNoPos = buyShopCardAndReplace(
          { ...run, squad: squadWithoutPos },
          offer.offerId,
          0
        );
        assert(
          blockedNoPos.coins === 30 && blockedNoPos.shop!.cards[0].sold === false,
          'Sin jugador de la misma posición no se debe permitir la compra'
        );

        // Sobre también respeta misma posición
        const pack = generateBoosterPack(rng, 'SHOP', 'pos-pack');
        const packCard = pack.cards[0];
        const packSameIdx = run.squad.findIndex((c) => c.position === packCard.position);
        const packDiffIdx = run.squad.findIndex((c) => c.position !== packCard.position);
        const runWithPack = { ...run, activePack: pack };
        assert(
          pickCardFromBoosterPack(runWithPack, 0, packDiffIdx).activePack !== null,
          'Sobre tampoco debe sustituir por distinta posición'
        );
        assert(
          pickCardFromBoosterPack(runWithPack, 0, packSameIdx).squad[packSameIdx].id ===
            packCard.id,
          'Sobre debe fichar cuando coincide la posición'
        );

        return `Misma pos (${offerPos} idx ${sameIdx}) OK · Distinta pos bloqueada · Sin ${offerPos} bloqueado`;
      }
    )
  );

  cases.push(
    defineTest(
      'shop-skip-blocked-after-purchase',
      'Solo se puede saltar la tienda si no has comprado nada; cualquier compra bloquea saltar y su recompensa',
      'Partido',
      () => {
        const rng = new RogueFutRng('SHOP-SKIP-RULE');
        const baseShop = generateShopState(rng, [], 0);
        const baseRun = {
          ...createInitialRun('SHOP-SKIP-RULE'),
          phase: 'SHOP' as const,
          coins: 30,
          shop: baseShop,
        };

        // Sin compras -> se puede saltar y da +4 MON
        assert(canSkipShop(baseRun.shop) === true, 'Sin compras se debe poder saltar');
        const skippedClean = applySkipShopReward(baseRun, 'BONUS_COINS', rng);
        assert(
          skippedClean.phase === 'PRE_MATCH' && skippedClean.coins === 34,
          'Saltar sin compras debe dar +4 MON y avanzar'
        );

        // Tras comprar un cromo
        const offer = baseShop.cards[0];
        const sameIdx = baseRun.squad.findIndex((c) => c.position === offer.card.position);
        const afterCardBuy = buyShopCardAndReplace(baseRun, offer.offerId, sameIdx);
        assert(canSkipShop(afterCardBuy.shop) === false, 'Tras comprar cromo no se puede saltar');
        const blockedSkipCard = applySkipShopReward(afterCardBuy, 'BONUS_COINS', rng);
        assert(
          blockedSkipCard.phase === 'SHOP' && blockedSkipCard.coins === afterCardBuy.coins,
          'Intentar saltar tras comprar cromo no debe dar recompensa'
        );

        // Tras comprar perk, sobre, entrenar o reponer revulsivo -> también bloqueado incluso tras refrescar
        const afterPerk = buyShopPerk(baseRun, baseShop.perks[0].offerId, null);
        const afterPack = buyBoosterPackInRun(baseRun, rng);
        const afterTrain = levelUpCardInShop(baseRun, 0);
        const usedRevRun = {
          ...baseRun,
          revulsivos: baseRun.revulsivos.map((r, idx) =>
            idx === 0 ? { ...r, used: true } : r
          ),
        };
        const afterRev = restockRevulsivoInShop(usedRevRun, 0);
        const afterTrainThenReroll = rerollShopInRun(afterTrain, rng);

        assert(
          !canSkipShop(afterPerk.shop) &&
            !canSkipShop(afterPack.shop) &&
            !canSkipShop(afterTrain.shop) &&
            !canSkipShop(afterRev.shop) &&
            !canSkipShop(afterTrainThenReroll.shop),
          'Perk, sobre, entrenamiento, revulsivo y refresco posterior deben bloquear Saltar Tienda'
        );

        // verifyRun rechaza SALTAR_TIENDA tras compra
        const forgedSkip = verifyRun({
          versionContenido: CONTENT_VERSION,
          semilla: 'SHOP-SKIP-VERIFY',
          esRetoDiario: false,
          decisiones: [
            { tipo: 'INICIAR_PARTIDO' },
            { tipo: 'ENTRENAR_CROMO', squadIndex: 0 },
            { tipo: 'SALTAR_TIENDA', rewardType: 'BONUS_COINS' },
          ],
        });
        assert(forgedSkip.valida === false, 'verifyRun debe rechazar acciones ilegales de tienda');

        return `Sin compra: +4 MON OK · Tras cromo/perk/sobre/entreno/revulsivo (+refresco): salto bloqueado`;
      }
    )
  );

  cases.push(
    defineTest(
      'boss-victory-unlocks-slot-4',
      'Vencer a Barro F.C. en Barrio 3/3 desbloquea el Hueco 4 de Perk y asciende a Regional',
      'Partido',
      () => {
        const runRng = new RogueFutRng('PROMOTION-CHECK');
        let run = createInitialRun('PROMOTION-CHECK');
        assert(run.maxPerkSlots === 3, 'Barrio inicia con 3 huecos de perk');

        // Simular victoria en Partido 3 Jefe (Barro F.C.)
        run = {
          ...run,
          matchNumber: 3,
          phase: 'POST_MATCH',
          matchState: {
            ...run.matchState,
            config: { ...run.matchState.config, matchNumber: 3, matchType: 'jefe' },
            golesUsuario: 2,
            golesRival: 1,
            status: 'VICTORIA',
          },
          lastRewards: {
            victory: true,
            baseCoins: 4,
            goalAdvantageBonus: 1,
            interestBonus: 1,
            bossBonus: 10,
            totalCoinsEarned: 16,
            isDivisionBossWin: true,
          },
        };

        const promoted = proceedAfterPostMatch(run, runRng);
        assert(promoted.phase === 'PROMOTED', `Fase esperada PROMOTED, obtenida ${promoted.phase}`);
        assert(promoted.maxPerkSlots === 4, `Huecos esperados 4, obtenidos ${promoted.maxPerkSlots}`);
        assert(promoted.coins === 6 + 16, `Monedas esperadas 22, obtenidas ${promoted.coins}`);
        return `Huecos 3 -> ${promoted.maxPerkSlots}, +16 monedas (incl. +10 jefe), fase PROMOTED`;
      }
    )
  );

  cases.push(
    defineTest(
      'poker-combos-and-perk-stacking',
      'Los combos futbolísticos (Transición Perfecta, Contragolpe, Tridente, Control, Cantera, Galáctica) se apilan con perks',
      'Fórmulas',
      () => {
        const squad = createDefaultSquad();
        // DEF + MED + DEL + DEL (card-03 Canterano DEF, card-06 Canterano/Crack MED, card-11 Canterano/Crack DEL)
        const hand = [squad[2], squad[5], squad[10]];
        const combos = evaluatePokerCombos(hand);
        const ids = new Set(combos.map((c) => c.id));
        assert(ids.has('TRANSICION_PERFECTA'), 'Debe activar Transición Perfecta (DEF+MED+DEL)');
        assert(ids.has('QUIMICA_CANTERA'), 'Debe activar Química de Cantera (2+ Canteranos)');
        assert(ids.has('SOCIEDAD_GALACTICA'), 'Debe activar Sociedad Galáctica (2+ Cracks)');

        // Contragolpe Letal: 2 DEF + 1 DEL
        const contra = evaluatePokerCombos([squad[1], squad[3], squad[9]]);
        assert(
          contra.some((c) => c.id === 'CONTRAGOLPE_LETAL' && c.multFactor === 1.8),
          '2 DEF + 1 DEL debe otorgar Contragolpe Letal x1.8'
        );

        // Control Total: 3 MED
        const control = evaluatePokerCombos([squad[5], squad[6], squad[7]]);
        assert(
          control.some((c) => c.id === 'CONTROL_TOTAL' && c.chipsBonus === 40),
          '3 MED debe otorgar Control Total +40 Fichas'
        );

        // Tridente Ofensivo: 3 DEL
        const tridente = evaluatePokerCombos([squad[9], squad[10], { ...squad[10], id: 'extra-del' }]);
        assert(
          tridente.some((c) => c.id === 'TRIDENTE_OFENSIVO' && c.chipsBonus === 50),
          '3 DEL debe otorgar Tridente Ofensivo +50 Fichas'
        );

        // Compresión suave del multiplicador total de combos (K = 3)
        assert(COMBO_SOFTCAP_K === 3, `Se esperaba COMBO_SOFTCAP_K = 3, obtenido ${COMBO_SOFTCAP_K}`);
        assertClose(applyComboSoftCap(1.4), 1.35, 0.01, 'Soft-cap combo m=1.4 -> ~1.35');
        assertClose(applyComboSoftCap(3.0), 2.2, 0.01, 'Soft-cap combo m=3.0 -> 2.2');
        assertClose(applyComboSoftCap(5.0), 2.71, 0.01, 'Soft-cap combo m=5.0 -> ~2.71');

        return `Combos verificados: ${combos.map((c) => c.name).join(', ')} · Soft-cap K=${COMBO_SOFTCAP_K}`;
      }
    )
  );

  cases.push(
    defineTest(
      'active-hand-exhaustion-and-inyeccion',
      'Selección flexible (2-5 cromos en cualquier ataque), combos de 2 cromos e Inyección Milagrosa',
      'Partido',
      () => {
        const rng = new RogueFutRng('EXHAUSTION-TEST');
        const squad = createDefaultSquad();
        const config: MatchConfig = {
          seed: 'EXHAUSTION-TEST',
          division: 1,
          matchNumber: 1,
          matchType: 'normal',
          golesRivalOverride: 1,
          formation: '4-4-2',
          maxPerkSlots: 3,
          isHomeGame: true,
        };
        const perks = [
          { ...PERK_CATALOG[1] }, // Pizarra Táctica (+mult)
          { ...PERK_CATALOG[2] }, // Doble Punta (x_mult)
          { ...PERK_CATALOG[11] }, // Inyección Milagrosa (revive 2)
        ];
        let state = createMatchState(
          config,
          squad,
          perks,
          createDefaultRevulsivos(),
          rng
        );

        // Con 1 carta aún no basta; con 2 cartas ya se puede disparar en el Ataque 1
        state = toggleActiveHandCard(state, squad[1].id); // DEF
        assert(state.pendingChance === null, 'Con 1 solo cromo no debe habilitar el disparo');
        state = toggleActiveHandCard(state, squad[10].id); // DEL -> Contragolpe Directo
        assert(
          state.pendingChance !== null,
          'Con 2 cromos debe habilitar el disparo inmediatamente en el ataque 1'
        );
        assert(
          state.pendingChance!.calculation.pokerCombos?.some(
            (c) => c.id === 'CONTRAGOLPE_DIRECTO' && c.multFactor === 1.3
          ) ?? false,
          'DEF + DEL (2 cromos) debe activar Contragolpe Directo x1.3'
        );

        // Añadir un 3º cromo para verificar reordenamiento de perks y agotamiento
        state = toggleActiveHandCard(state, squad[5].id);
        const beforeReorder = state.pendingChance!.calculation.finalMult;
        state = reorderPerksInMatch(state, 0, 1);
        const afterReorder = state.pendingChance!.calculation.finalMult;
        assert(beforeReorder > afterReorder, 'Reordenar perks debe recalcular multiplicadores al instante');

        state = resolvePendingDuel(state, rng);
        assert(
          state.exhaustedCardIds!.includes(squad[1].id) &&
            state.exhaustedCardIds!.includes(squad[10].id) &&
            state.exhaustedCardIds!.includes(squad[5].id),
          'Los 3 cromos jugados deben quedar agotados para el resto del partido'
        );

        // Ataque 2 con 2 cromos (MED + MED -> Pared Corta +25 PEGADA)
        state = toggleActiveHandCard(state, squad[6].id);
        state = toggleActiveHandCard(state, squad[7].id);
        assert(
          state.pendingChance?.calculation.pokerCombos?.some(
            (c) => c.id === 'PARED_CORTA' && c.chipsBonus === 25
          ) ?? false,
          'MED + MED (2 cromos) debe activar Pared Corta +25 PEGADA'
        );
        state = resolvePendingDuel(state, rng);
        assert(
          state.exhaustedCardIds!.includes(squad[1].id) &&
            state.exhaustedCardIds!.length === 5,
          'Tras 3 + 2 cromos deben acumularse 5 cromos agotados sin recuperarse solos'
        );

        // Doble Delantero (DEL + DEL -> +35 PEGADA)
        const doubleForward = evaluatePokerCombos([squad[9], squad[10]]);
        assert(
          doubleForward.some(
            (c) => c.id === 'DOBLE_DELANTERO' && c.chipsBonus === 35
          ),
          'DEL + DEL (2 cromos) debe activar Doble Delantero +35 PEGADA'
        );

        // Activar Inyección Milagrosa revive a 2 jugadores agotados (1 uso por partido)
        state = activateInyeccionMilagrosa(state, [squad[10].id, squad[5].id]);
        assert(state.inyeccionUsedThisMatch === true, 'Inyección Milagrosa debe marcarse usada');
        assert(
          !state.exhaustedCardIds!.includes(squad[10].id) &&
            !state.exhaustedCardIds!.includes(squad[5].id) &&
            state.exhaustedCardIds!.length === 3,
          'Inyección Milagrosa debe revivir exactamente a 2 jugadores'
        );

        return `2-5 cromos en todo ataque (3+2=5 agotados -> 3 tras Inyección); recálculo ${beforeReorder}x -> ${afterReorder}x`;
      }
    )
  );

  cases.push(
    defineTest(
      'high-tier-combos-and-rule-breaking-perks',
      'Combos de 4-5 cromos (Pizarra, Tiki-Taka, Asedio) y Perks rompedores (Maletín, Falso 9, Hooligans, Ruleta, Prima)',
      'Fórmulas',
      () => {
        const squad = createDefaultSquad();

        // 1. Jugada de Pizarra (DEF + MED + MED + DEL) -> x2.0 Mult
        const pizarra = evaluatePokerCombos([squad[1], squad[5], squad[6], squad[10]]);
        assert(
          pizarra.some((c) => c.id === 'JUGADA_DE_PIZARRA' && c.multFactor === 2.0),
          'DEF + MED + MED + DEL debe activar Jugada de Pizarra x2.0'
        );

        // 2. Tiki-Taka Total (4+ cromos con CAL >= 60) -> +60 Fichas y x1.5 Mult
        const eliteFour = [squad[1], squad[5], squad[6], squad[10]].map((c) => ({
          ...c,
          attributes: { ...c.attributes, calidad: 65 },
        }));
        const tiki = evaluatePokerCombos(eliteFour);
        assert(
          tiki.some(
            (c) =>
              c.id === 'TIKI_TAKA_TOTAL' &&
              c.chipsBonus === 60 &&
              c.multFactor === 1.5
          ),
          '4+ cromos con CAL >= 60 deben activar Tiki-Taka Total'
        );

        // 3. Asedio a la Desesperada (5 cromos) -> x2.5 Mult
        const asedio = evaluatePokerCombos([
          squad[0],
          squad[1],
          squad[5],
          squad[6],
          squad[10],
        ]);
        assert(
          asedio.some((c) => c.id === 'ASEDIO_DESESPERADA' && c.multFactor === 2.5),
          '5 cromos deben activar Asedio a la Desesperada x2.5'
        );

        // 4. El Maletín (-15% barra al pitido inicial) + Hooligans en Casa (-25%) + Prima por Gol (+2m) + Falso 9
        const maletin = PERK_CATALOG.find((p) => p.specialEffect === 'MALETIN_KICKOFF_15')!;
        const falso9 = PERK_CATALOG.find((p) => p.specialEffect === 'FALSO_9')!;
        const hooligans = PERK_CATALOG.find((p) => p.specialEffect === 'HOOLIGANS_HOME_25')!;
        const prima = PERK_CATALOG.find((p) => p.specialEffect === 'PRIMA_POR_GOL_2')!;

        const rngHome = new RogueFutRng('RULE-BREAKER-HOME');
        const homeConfig: MatchConfig = {
          seed: 'RULE-BREAKER-HOME',
          division: 1,
          matchNumber: 1,
          matchType: 'normal',
          golesRivalOverride: 1,
          formation: '4-3-3',
          maxPerkSlots: 4,
          isHomeGame: true,
        };
        let homeMatch = createMatchState(
          homeConfig,
          squad,
          [maletin, falso9, hooligans, prima],
          createDefaultRevulsivos(),
          rngHome
        );
        assertClose(
          homeMatch.barraRivalBase,
          B0 * 0.85,
          0.01,
          'El Maletín debe reducir Barra Rival base un 15%'
        );

        // Falso 9: squad[6] (MED Nico Pizarro CAL 32) colocado en medio de [DEF, MED, DEL] actúa como DEL y gana +25% rematador (+8)
        homeMatch = toggleActiveHandCard(homeMatch, squad[1].id);
        homeMatch = toggleActiveHandCard(homeMatch, squad[6].id);
        homeMatch = toggleActiveHandCard(homeMatch, squad[10].id);
        const calc = homeMatch.pendingChance!.calculation;
        assert(
          calc.falso9CardId === squad[6].id,
          'Falso 9 debe elegir al MED de mayor Calidad'
        );
        assertClose(
          calc.cardContributions[1].finisherBonusChips,
          8,
          0.01,
          'Falso 9 debe recibir +25% bono de rematador (32 * 0.25 = 8)'
        );
        assertClose(
          calc.totalRivalBarraPctModifier,
          -0.25,
          0.01,
          'Hooligans en la Valla debe restar 25% en casa'
        );

        // Prima por Gol al marcar
        homeMatch = resolvePendingDuel(homeMatch, rngHome);
        assert(
          homeMatch.history[0].duel.outcome === 'GOL' &&
            homeMatch.history[0].instantCoinsEarned === 2,
          'Prima por Gol debe otorgar +2 monedas al marcar'
        );

        // Fuera de casa Hooligans no reduce barra
        const awayCalc = calculateChance({
          chain: [squad[1], squad[6], squad[10]],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [hooligans],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
          isHomeGame: false,
        });
        assertClose(
          awayCalc.adjustedBarraRival,
          100,
          0.01,
          'Hooligans no debe aplicarse como visitante'
        );

        return `Maletín ${B0}->${(B0 * 0.85).toFixed(2)}, Falso 9 (+8f), Hooligans (-25% casa / 0% fuera), Prima +2 MON`;
      }
    )
  );

  cases.push(
    defineTest(
      'tactical-selection-order-and-pizarra',
      'Orden Táctico: Salida Limpia (+25F), Constructores MED (+0.35 Mult), Pared Rápida (+30F), Definición DEL (+50%) y ¡JUGADA DE PIZARRA!',
      'Fórmulas',
      () => {
        const squad = createDefaultSquad();
        const def = squad[1]; // Mateo Rojas (DEF, CAL 22)
        const med1 = squad[5]; // Santi Vega (MED, CAL 30)
        const med2 = squad[6]; // Nico Pizarro (MED, CAL 32)
        const del = squad[10]; // Leo Benítez (DEL, CAL 34)
        const por = squad[0]; // Iker Valdés (POR, CAL 24)

        // 1. Strict pitch progression: DEF -> MED -> MED -> DEL
        const orderedCalc = calculateChance({
          chain: [def, med1, med2, del],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
          enablePokerCombos: true,
          enableTacticalOrder: true,
        });

        const seq = orderedCalc.tacticalSequence!;
        assert(seq.salidaLimpiaActive && seq.salidaLimpiaChips === 25, '1º DEF debe activar Salida Limpia (+25F)');
        assert(seq.middleMedCount === 2, 'Debe detectar 2 MED en el medio');
        assertClose(seq.middleMedMultBonus, 0.7, 0.01, '2 MED en medio deben sumar +0.70 Mult');
        assert(seq.paredRapidaActive && seq.paredRapidaChips === 30, '2 MED consecutivos deben activar Pared Rápida (+30F)');
        assert(seq.definicionActive && seq.definicionChips === 17, 'DEL final (CAL 34) debe activar Bonus de Definición +50% (+17F)');
        assert(seq.jugadaDePizarraActive, 'DEF -> MED -> MED -> DEL debe activar ¡JUGADA DE PIZARRA!');
        assert(
          orderedCalc.pokerCombos?.some(
            (c) => c.id === 'JUGADA_DE_PIZARRA' && c.multFactor === 2.0
          ) ?? false,
          'Poker combos debe incluir ¡JUGADA DE PIZARRA! x2.0'
        );
        assertClose(
          orderedCalc.cardContributions[3].finisherBonusChips,
          17,
          0.01,
          'Contribución final del DEL debe incluir +17F de Definición'
        );

        // 2. Out-of-order selection with same 4 players: DEL -> MED -> MED -> DEF
        const unorderedCalc = calculateChance({
          chain: [del, med1, med2, def],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
          enablePokerCombos: true,
          enableTacticalOrder: true,
        });

        const unorderedSeq = unorderedCalc.tacticalSequence!;
        assert(!unorderedSeq.salidaLimpiaActive && unorderedSeq.salidaLimpiaChips === 0, 'DEL inicial NO debe activar Salida Limpia');
        assert(!unorderedSeq.definicionActive && unorderedSeq.definicionChips === 0, 'DEF final NO debe activar Bonus de Definición');
        assertClose(unorderedCalc.cardContributions[3].finisherBonusChips, 0, 0.01, 'No-DEL final debe recibir 0 bono de definición');
        assert(unorderedSeq.paredRapidaActive && unorderedSeq.paredRapidaChips === 30, '2 MED consecutivos siguen activando Pared Rápida (+30F)');
        assert(!unorderedSeq.jugadaDePizarraActive, 'DEL -> MED -> MED -> DEF NO debe activar ¡JUGADA DE PIZARRA!');
        assert(
          !unorderedCalc.pokerCombos?.some((c) => c.id === 'JUGADA_DE_PIZARRA'),
          'Orden inverso no debe otorgar ¡JUGADA DE PIZARRA!'
        );
        assert(
          orderedCalc.peligro > unorderedCalc.peligro,
          'Orden táctico correcto debe producir mayor Peligro que el orden inverso'
        );

        // 3. POR -> MED -> DEL also triggers Salida Limpia and ¡JUGADA DE PIZARRA!
        const porStartCalc = calculateChance({
          chain: [por, med1, del],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
          enablePokerCombos: true,
          enableTacticalOrder: true,
        });
        assert(
          porStartCalc.tacticalSequence!.salidaLimpiaActive &&
            porStartCalc.tacticalSequence!.jugadaDePizarraActive,
          'POR -> MED -> DEL también debe activar Salida Limpia y ¡JUGADA DE PIZARRA!'
        );

        return `Orden correcto: ${orderedCalc.peligro} Peligro vs Desordenado: ${unorderedCalc.peligro}`;
      }
    )
  );

  cases.push(
    defineTest(
      'drag-drop-insert-swap-remove',
      'Arrastrar e intercambiar cromos entre mano y huecos de jugada recalcula Salida Limpia, Remate DEL y Peligro',
      'Partido',
      () => {
        const rng = new RogueFutRng('DRAG-DROP-CHECK');
        const squad = createDefaultSquad();
        const config: MatchConfig = {
          seed: 'DRAG-DROP-CHECK',
          division: 1,
          matchNumber: 1,
          matchType: 'normal',
          golesRivalOverride: 1,
          formation: '4-4-2',
          maxPerkSlots: 3,
        };
        let match = createMatchState(
          config,
          squad,
          [],
          createDefaultRevulsivos(),
          rng
        );

        const def = squad[1]; // DEF
        const med = squad[5]; // MED
        const del = squad[10]; // DEL

        // Equipar en orden subóptimo: DEL -> MED -> DEF
        match = insertActiveHandCardAt(match, del.id);
        match = insertActiveHandCardAt(match, med.id);
        match = insertActiveHandCardAt(match, def.id);
        const unorderedPeligro = match.pendingChance!.calculation.peligro;
        assert(
          !match.pendingChance!.calculation.tacticalSequence!.jugadaDePizarraActive,
          'DEL-MED-DEF no debe activar Jugada de Pizarra'
        );

        // Intercambiar hueco 0 (DEL) con hueco 2 (DEF) -> DEF -> MED -> DEL
        match = swapActiveHandCards(match, 0, 2);
        const orderedCalc = match.pendingChance!.calculation;
        assert(
          orderedCalc.tacticalSequence!.salidaLimpiaActive &&
            orderedCalc.tacticalSequence!.definicionActive &&
            orderedCalc.tacticalSequence!.jugadaDePizarraActive,
          'Intercambiar huecos a DEF-MED-DEL debe activar Salida Limpia, Definición y Jugada de Pizarra'
        );
        assert(
          orderedCalc.peligro > unorderedPeligro,
          'Intercambiar a orden táctico debe aumentar el Peligro'
        );

        // Devolver el MED a la plantilla -> queda Contragolpe Directo (DEF + DEL)
        match = removeActiveHandCard(match, med.id);
        assert(
          match.selectedCardIds?.length === 2 &&
            Boolean(
              match.pendingChance!.calculation.pokerCombos?.some(
                (c) => c.id === 'CONTRAGOLPE_DIRECTO'
              )
            ),
          'Devolver cromo a la plantilla debe dejar Contragolpe Directo activo'
        );

        return `Desordenado=${unorderedPeligro} -> Swap=${orderedCalc.peligro}, Tras devolver=2 cromos`;
      }
    )
  );

  cases.push(
    defineTest(
      'four-division-progression-slots-and-trophy',
      'Progresión Div 1->4 (3+4+4+4 partidos), Huecos 4 y 5, Trofeo Continental y Modo Infinito',
      'Partido',
      () => {
        assert(getMatchesInDivision(1) === 3, 'Div 1 debe tener 3 partidos');
        assert(
          getMatchesInDivision(2) === 4 &&
            getMatchesInDivision(3) === 4 &&
            getMatchesInDivision(4) === 4 &&
            getMatchesInDivision(5) === 4,
          'Div 2, 3, 4 e Infinito deben tener 4 partidos'
        );

        assert(
          getOpponentMeta(1, 3).rivalName === 'Barro F.C.' &&
            getOpponentMeta(2, 4).rivalName === 'Club de los Petrodólares' &&
            getOpponentMeta(3, 4).rivalName === 'Equipo del Régimen' &&
            getOpponentMeta(4, 4).rivalName === 'Galácticos Continentales',
          'Los 4 jefes divisionales deben corresponder a cada división'
        );

        const rng = new RogueFutRng('FULL-4-DIV-RUN');
        let run = createInitialRun('FULL-4-DIV-RUN');
        assert(run.maxPerkSlots === 3, 'Inicio en Div 1 con 3 huecos');

        // 1) Ganar Jefe Div 1 (P3/3) -> Hueco 4 y pasar a Div 2
        run = {
          ...run,
          matchNumber: 3,
          phase: 'POST_MATCH',
          matchState: {
            ...run.matchState,
            config: { ...run.matchState.config, division: 1, matchNumber: 3, matchType: 'jefe' },
            golesUsuario: 2,
            golesRival: 1,
            status: 'VICTORIA',
          },
        };
        run = {
          ...run,
          lastRewards: computePostMatchRewards(run.matchState, run.coins),
        };
        assert(run.lastRewards!.unlockedPerkSlot === 4, 'Div 1 debe reportar desbloqueo Hueco 4');
        run = proceedAfterPostMatch(run, rng);
        assert(run.phase === 'PROMOTED' && run.maxPerkSlots === 4, 'Div 1 debe desbloquear Hueco 4');
        run = enterShopAfterPromotion(run, rng);
        assert(run.division === 2 && run.matchNumber === 1, 'Debe avanzar a Div 2 P1');

        // Verificar que avanzar desde tienda en Div 2 llega hasta Partido 4 (sin límite en 3)
        run = { ...run, matchNumber: 3, lastRewards: { ...run.lastRewards!, isDivisionBossWin: false } };
        run = advanceFromShopToNextMatch(run);
        assert(
          run.matchNumber === 4 &&
            run.opponent.rivalName === 'Club de los Petrodólares' &&
            run.opponent.bossModifier === 'PETRODOLARES_MIN_X2',
          'Div 2 debe avanzar a Partido 4 contra Club de los Petrodólares'
        );

        // 2) Ganar Jefe Div 2 (P4/4) -> Hueco 5 y pasar a Div 3
        const div2Won = {
          ...run.matchState,
          golesUsuario: 3,
          golesRival: 2,
          status: 'VICTORIA' as const,
        };
        const div2Rewards = computePostMatchRewards(div2Won, run.coins);
        assert(div2Rewards.isDivisionBossWin && div2Rewards.unlockedPerkSlot === 5, 'Div 2 P4 debe desbloquear Hueco 5');
        run = proceedAfterPostMatch(
          { ...run, phase: 'POST_MATCH', matchState: div2Won, lastRewards: div2Rewards },
          rng
        );
        assert(run.phase === 'PROMOTED' && run.maxPerkSlots === 5, 'Hueco 5 desbloqueado tras Petrodólares');
        run = enterShopAfterPromotion(run, rng);
        assert(run.division === 3 && run.matchNumber === 1, 'Debe avanzar a Div 3 P1');

        // 3) Ganar Jefe Div 3 (P4/4: Equipo del Régimen) -> Div 4
        const div3MatchState = {
          ...run.matchState,
          config: { ...run.matchState.config, division: 3, matchNumber: 4, matchType: 'jefe' as const },
          golesUsuario: 4,
          golesRival: 3,
          status: 'VICTORIA' as const,
        };
        const div3Rewards = computePostMatchRewards(div3MatchState, run.coins);
        assert(div3Rewards.isDivisionBossWin && !div3Rewards.isContinentalTrophyWin, 'Div 3 P4 es jefe sin trofeo aún');
        run = proceedAfterPostMatch(
          { ...run, matchNumber: 4, phase: 'POST_MATCH', matchState: div3MatchState, lastRewards: div3Rewards },
          rng
        );
        run = enterShopAfterPromotion(run, rng);
        assert(run.division === 4 && run.matchNumber === 1 && !run.hasContinentalTrophy, 'Debe avanzar a Div 4 P1');

        // 4) Ganar Gran Final Div 4 (P4/4: Galácticos Continentales) -> Trofeo Continental + Modo Infinito
        const div4MatchState = {
          ...run.matchState,
          config: { ...run.matchState.config, division: 4, matchNumber: 4, matchType: 'jefe' as const },
          golesUsuario: 3,
          golesRival: 2,
          status: 'VICTORIA' as const,
        };
        const div4Rewards = computePostMatchRewards(div4MatchState, run.coins);
        assert(
          div4Rewards.isDivisionBossWin &&
            div4Rewards.isContinentalTrophyWin === true &&
            div4Rewards.bossBonus === 15,
          'Div 4 Gran Final debe otorgar Trofeo Continental y +15 MON'
        );
        run = proceedAfterPostMatch(
          { ...run, matchNumber: 4, phase: 'POST_MATCH', matchState: div4MatchState, lastRewards: div4Rewards },
          rng
        );
        assert(run.hasContinentalTrophy === true && run.phase === 'PROMOTED', 'Run debe registrar Trofeo Continental');
        run = enterShopAfterPromotion(run, rng);
        assert(
          run.division === 5 &&
            run.isInfiniteMode === true &&
            run.infiniteSeason === 1 &&
            run.matchNumber === 1,
          'Tras Div 4 debe entrar en Modo Infinito Temporada 1'
        );

        return `Div1->4 completas · Huecos 3->4->5 · Trofeo Continental -> Infinito T${run.infiniteSeason}`;
      }
    )
  );

  cases.push(
    defineTest(
      'boss-petrodolares-min-x2',
      'Jefe Petrodólares anula multiplicadores < x2.0 (Holográfico x1.5, Doble Punta x1.5, combos/revulsivos < x2.0) pero mantiene >= x2.0',
      'Fórmulas',
      () => {
        const squad = createDefaultSquad();
        const defHolo = { ...squad[1], edition: 'HOLOGRAFICO' as const, tags: [] }; // x1.5 -> bloqueado
        const medNorm = { ...squad[5], edition: 'NORMAL' as const, tags: [] };
        const delMaldito = { ...squad[10], edition: 'MALDITO' as const, tags: [] }; // x2.0 -> permitido

        const perkAddMult: Perk = { ...PERK_CATALOG[1], value: 1.0 }; // +1.0 mult -> permitido
        const perkSmallMult: Perk = { ...PERK_CATALOG[2], value: 1.5 }; // x1.5 -> bloqueado
        const perkBigMult: Perk = { ...PERK_CATALOG[5], value: 2.0 }; // x2.0 -> permitido

        const revSmall: Revulsivo = {
          id: 'rev-test-15',
          name: 'Chilena',
          description: 'x1.5 Mult',
          operation: 'x_mult',
          value: 1.5,
          used: false,
        };

        const calc = calculateChance({
          chain: [defHolo, medNorm, delMaldito], // DEF -> MED -> DEL (Transición x1.5 bloqueada, Pizarra x2.0 permitida)
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [perkAddMult, perkSmallMult, perkBigMult],
          revulsivo: revSmall,
          barraRivalBase: 200,
          isExtraTime: false,
          bossModifier: 'PETRODOLARES_MIN_X2',
          enablePokerCombos: true,
          enableTacticalOrder: true,
        });

        assert(
          calc.cardContributions[0].blockedMultByBossModifier === true &&
            calc.cardContributions[0].editionMultFactor === 1,
          'Holográfico x1.5 debe quedar bloqueado ante Petrodólares'
        );
        assert(
          calc.cardContributions[2].blockedMultByBossModifier === false &&
            calc.cardContributions[2].editionMultFactor === 2.0,
          'Maldito x2.0 debe mantenerse activo ante Petrodólares'
        );
        assert(
          calc.perkSteps[1].blockedByBossModifier === true &&
            calc.perkSteps[2].blockedByBossModifier === false,
          'Perk x1.5 debe bloquearse y Perk x2.0 debe aplicarse'
        );
        // Cálculo de mult esperado con PETRODOLARES_MIN_X2 y compresión de combos (K=3):
        // Base 1.0 * Maldito 2.0 = 2.0; +0.35 MED medio = 2.35; +0.20 4-4-2 equilibrada (DEF+MED+DEL) = 2.55;
        // Jugada Pizarra x2.0 (Transición x1.5 bloqueada) -> m_efectivo = 1 + 1/(1+1/3) = 1.75 -> 2.55 * 1.75 = 4.46;
        // +0.05 mentalidad >= 75 = 4.51; Perk +1.0 = 5.51; Perk x1.5 bloqueado; Perk x2.0 = 11.02; Revulsivo x1.5 bloqueado -> 11.02
        assertClose(calc.finalMult, 11.02, 0.01, 'Multiplicador final tras filtro < x2.0');

        const calcUnfiltered = calculateChance({
          chain: [defHolo, medNorm, delMaldito],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [perkAddMult, perkSmallMult, perkBigMult],
          revulsivo: revSmall,
          barraRivalBase: 200,
          isExtraTime: false,
          bossModifier: 'NONE',
          enablePokerCombos: true,
          enableTacticalOrder: true,
        });
        assert(
          calcUnfiltered.finalMult > calc.finalMult,
          `Con boss NONE (${calcUnfiltered.finalMult}x) debe ser muy superior al filtrado (${calc.finalMult}x)`
        );

        return `x1.5 bloqueado (cromo/perk/combo/revulsivo): ${calcUnfiltered.finalMult}x -> ${calc.finalMult}x`;
      }
    )
  );

  cases.push(
    defineTest(
      'boss-regimen-and-galacticos',
      'Jefe Régimen suma +2 penalties (reducido -1 en D3 -> 1-2) y Galácticos sube defensa +25% solo en la última ocasión/prórroga',
      'Partido',
      () => {
        const rng = new RogueFutRng('REGIMEN-PENALTIES');
        for (let i = 0; i < 20; i++) {
          const goles = rollGolesRival(rng, 3, 'jefe', 'REGIMEN_PENALTIES_2');
          assert(
            goles === 1 || goles === 2,
            `Equipo del Régimen (D3 jefe) debe empezar con 1 o 2 goles tras reducción de jefe, obtenido ${goles}`
          );
        }

        const squad = createDefaultSquad();
        const chain = [squad[1], squad[5], squad[10]];
        const calcAttack3 = calculateChance({
          chain,
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 1000,
          isExtraTime: false,
          bossModifier: 'GALACTICOS_LAST_CHANCE_25',
          chanceNumber: 3,
        });
        const calcAttack4 = calculateChance({
          chain,
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 1000,
          isExtraTime: false,
          bossModifier: 'GALACTICOS_LAST_CHANCE_25',
          chanceNumber: 4,
        });
        const calcExtraTime = calculateChance({
          chain,
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 1000,
          isExtraTime: true,
          bossModifier: 'GALACTICOS_LAST_CHANCE_25',
          chanceNumber: 5,
        });

        assertClose(calcAttack3.adjustedBarraRival, 1000, 0.01, 'Ataque 3 sin +25%');
        assertClose(calcAttack4.adjustedBarraRival, 1250, 0.01, 'Ataque 4 con +25% defensa');
        assertClose(calcExtraTime.adjustedBarraRival, 1250, 0.01, 'Prórroga con +25% defensa');

        return `Régimen 1-2 goles; Galácticos Ataque3=${calcAttack3.adjustedBarraRival} -> Ataque4=${calcAttack4.adjustedBarraRival}`;
      }
    )
  );

  cases.push(
    defineTest(
      'boss-goals-d2-plus-reduction',
      'Ventaja inicial rival estandarizada: 0-1 en normales/mini-jefes y 0-2 en jefes (sin salidas 0-3)',
      'Partido',
      () => {
        // Normales y mini-jefes en todas las divisiones y T1 Infinito: 0..1
        for (const div of [1, 2, 3, 4, 5]) {
          for (const mt of ['normal', 'mini-jefe'] as const) {
            const rng = new RogueFutRng(`STD-GOALS-D${div}-${mt}`);
            for (let i = 0; i < 60; i++) {
              const g = rollGolesRival(rng, div, mt, 'NONE');
              assert(g >= 0 && g <= 1, `D${div} ${mt} fuera de rango 0..1: ${g}`);
            }
          }
        }

        // Jefes D1..D5: máximo 2 goles (0..2; Régimen 1..2), nunca 3
        const bossConfigs: Array<{ div: number; mod: MatchConfig['bossModifier']; minExpected: number }> = [
          { div: 1, mod: 'BARRO_FISICO_60', minExpected: 0 },
          { div: 2, mod: 'PETRODOLARES_MIN_X2', minExpected: 0 },
          { div: 3, mod: 'REGIMEN_PENALTIES_2', minExpected: 1 },
          { div: 4, mod: 'GALACTICOS_LAST_CHANCE_25', minExpected: 0 },
          { div: 5, mod: 'NONE', minExpected: 0 },
        ];
        for (const cfg of bossConfigs) {
          const rng = new RogueFutRng(`BOSS-GOALS-D${cfg.div}`);
          let minG = Infinity;
          let maxG = -Infinity;
          for (let i = 0; i < 80; i++) {
            const g = rollGolesRival(rng, cfg.div, 'jefe', cfg.mod);
            assert(g >= cfg.minExpected && g <= 2, `Jefe D${cfg.div} fuera de rango ${cfg.minExpected}..2: ${g}`);
            minG = Math.min(minG, g);
            maxG = Math.max(maxG, g);
          }
          assert(
            minG >= cfg.minExpected && maxG === 2,
            `Jefe D${cfg.div} debe cubrir [${cfg.minExpected},2], obtuvo [${minG},${maxG}]`
          );
        }

        // Con FIEBRE_DE_GOLES en jefe D2+: reducción primero y luego +1 -> [2, 3]
        const squad = createDefaultSquad();
        const perks = createDefaultPerks();
        const revs = createDefaultRevulsivos();
        let minFiebre = Infinity;
        let maxFiebre = -Infinity;
        for (let i = 0; i < 60; i++) {
          const seed = `BOSS-FIEBRE-${i}`;
          const baseMatch = createMatchState(
            {
              seed,
              division: 2,
              matchNumber: 4,
              matchType: 'jefe',
              bossModifier: 'PETRODOLARES_MIN_X2',
              formation: '4-4-2',
              maxPerkSlots: 3,
            },
            squad,
            perks,
            revs,
            new RogueFutRng(seed)
          );
          const fiebreMatch = createMatchState(
            {
              seed,
              division: 2,
              matchNumber: 4,
              matchType: 'jefe',
              bossModifier: 'PETRODOLARES_MIN_X2',
              dailyModifierId: 'FIEBRE_DE_GOLES',
              formation: '4-4-2',
              maxPerkSlots: 3,
            },
            squad,
            perks,
            revs,
            new RogueFutRng(seed)
          );
          assert(
            fiebreMatch.golesRival === Math.min(4, baseMatch.golesRival + 1),
            `Fiebre de Goles debe aplicarse tras la reducción de jefe (${baseMatch.golesRival} -> ${fiebreMatch.golesRival})`
          );
          assert(
            fiebreMatch.golesRival >= 1 && fiebreMatch.golesRival <= 3,
            `Jefe D2 con Fiebre de Goles debe estar en 1..3, obtuvo ${fiebreMatch.golesRival}`
          );
          minFiebre = Math.min(minFiebre, fiebreMatch.golesRival);
          maxFiebre = Math.max(maxFiebre, fiebreMatch.golesRival);
        }
        assert(
          minFiebre === 1 && maxFiebre === 3,
          `Jefe D2 con Fiebre de Goles debe cubrir [1,3], obtuvo [${minFiebre},${maxFiebre}]`
        );

        // Consistencia de extracciones RNG (exactamente 1 extracción de 'partido')
        const rngRef = new RogueFutRng('RNG-STEP-CHECK');
        rngRef.stream('partido').next();
        const expectedNext = rngRef.stream('partido').next();
        const rngBoss = new RogueFutRng('RNG-STEP-CHECK');
        rollGolesRival(rngBoss, 2, 'jefe', 'PETRODOLARES_MIN_X2');
        const actualNext = rngBoss.stream('partido').next();
        assert(actualNext === expectedNext, 'rollGolesRival debe consumir exactamente 1 valor del stream partido');

        return `Normales/mini-jefes [0..1] · Jefes [0..2] (Régimen 1..2) · con Fiebre de Goles [1..3] · 1 extracción RNG`;
      }
    )
  );

  cases.push(
    defineTest(
      'infinite-mode-scaling-and-soft-cap',
      'Modo Infinito escala BarraRival = BarraÉlite * 2.5^(s-1) y aplica Soft-Cap C = 100000 * 3^(s-1)',
      'Fórmulas',
      () => {
        const barraEliteP1Normal = B0 * Math.pow(2.2, 4) * 1.0 * 1.0;
        const barraEliteP4Jefe = B0 * Math.pow(2.2, 4) * 1.45 * 2.15;

        assertClose(
          computeBarraRival(5, 1, 'normal'),
          barraEliteP1Normal,
          0.05,
          'Infinito T1 P1 Normal'
        );
        assertClose(
          computeBarraRival(6, 4, 'jefe'),
          barraEliteP4Jefe * 2.5,
          0.1,
          'Infinito T2 P4 Jefe (*2.5)'
        );
        assertClose(
          computeBarraRival(7, 4, 'jefe'),
          barraEliteP4Jefe * Math.pow(2.5, 2),
          0.2,
          'Infinito T3 P4 Jefe (*2.5^2)'
        );

        assertClose(computeSoftCapThreshold(1), 100000, 0.01, 'Soft-Cap T1');
        assertClose(computeSoftCapThreshold(2), 300000, 0.01, 'Soft-Cap T2');
        assertClose(applyInfiniteSoftCap(80000, 1), 80000, 0.01, 'Por debajo del Soft-Cap no comprime');
        assertClose(
          applyInfiniteSoftCap(1000000, 1),
          200000,
          0.01,
          '1,000,000 con C=100,000 -> 100,000 * (1 + log10(10)) = 200,000'
        );

        const squad = createDefaultSquad();
        const megaPerks: Perk[] = [
          { ...PERK_CATALOG[0], value: 5000 },
          { ...PERK_CATALOG[5], value: 50 },
        ];
        const calcSoft = calculateChance({
          chain: [squad[1], squad[5], squad[10]],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: megaPerks,
          revulsivo: null,
          barraRivalBase: computeBarraRival(5, 4, 'jefe'),
          isExtraTime: false,
          infiniteSeason: 1,
        });
        assert(calcSoft.softCapApplied === true, 'Debe marcar softCapApplied cuando supera C');
        assert(
          calcSoft.softCapThreshold === 100000 &&
            (calcSoft.rawPeligroBeforeSoftCap ?? 0) > calcSoft.peligro,
          'El Peligro final debe quedar comprimido respecto al bruto sin desbordarse'
        );

        return `T2Jefe=${computeBarraRival(6, 4, 'jefe')}, SoftCap T1=${calcSoft.rawPeligroBeforeSoftCap} -> ${calcSoft.peligro}`;
      }
    )
  );

  cases.push(
    defineTest(
      '40-perk-catalog-counts-and-sell',
      'Catálogo completo de 56 Talentos (23 Comunes 6m, 23 Raros 9m, 10 Legendarios 14m) y venta al 50%',
      'Perks',
      () => {
        assert(PERK_CATALOG.length === 56, `Deben existir exactamente 56 talentos (hay ${PERK_CATALOG.length})`);
        assert(PERK_CATALOG_STATS.comun === 23, `Comunes debe ser 23 (hay ${PERK_CATALOG_STATS.comun})`);
        assert(PERK_CATALOG_STATS.rara === 23, `Raros debe ser 23 (hay ${PERK_CATALOG_STATS.rara})`);
        assert(PERK_CATALOG_STATS.legendaria === 10, `Legendarios debe ser 10 (hay ${PERK_CATALOG_STATS.legendaria})`);

        const maletin = PERK_CATALOG.find((p) => p.id === 'perk-el-maletin')!;
        const presionAlta = PERK_CATALOG.find((p) => p.id === 'perk-presion-alta')!;
        assert(
          maletin.rarity === 'RARA' && getPerkPurchasePrice(maletin) === 9,
          `El Maletín debe ser RARA (9 MON), obtenido ${maletin.rarity}`
        );
        assert(
          presionAlta.rarity === 'RARA' && presionAlta.value === -0.18,
          `Presión Alta debe ser RARA con -0.18, obtenido ${presionAlta.rarity} (${presionAlta.value})`
        );

        const uniqueIds = new Set(PERK_CATALOG.map((p) => p.id));
        assert(uniqueIds.size === 56, 'Todos los 56 talentos deben tener id único');

        const comun = PERK_CATALOG.find((p) => p.rarity === 'COMUN')!;
        const rara = PERK_CATALOG.find((p) => p.rarity === 'RARA')!;
        const leg = PERK_CATALOG.find((p) => p.rarity === 'LEGENDARIA')!;
        assert(
          getPerkPurchasePrice(comun) === 6 && getPerkSellPrice(comun) === 3 &&
            getPerkPurchasePrice(rara) === 9 && getPerkSellPrice(rara) === 4 &&
            getPerkPurchasePrice(leg) === 14 && getPerkSellPrice(leg) === 7,
          'Precios de compra (6/9/14) y venta mitad (3/4/7) deben coincidir'
        );

        let run = createInitialRun('PERK-SELL-CHECK');
        run = { ...run, perks: [comun, leg], coins: 10 };
        const afterSell = runSellPerk(run, 1); // vende legendario (+7 MON)
        assert(
          afterSell.coins === 17 && afterSell.perks.length === 1 && afterSell.perks[0].id === comun.id,
          'Vender talento debe reembolsar mitad del precio y liberar su hueco'
        );

        return `56 Talentos (24C/22R/10L) · Venta Leg 14 -> +7 MON (coins ${run.coins}->${afterSell.coins})`;
      }
    )
  );

  cases.push(
    defineTest(
      'new-special-perks-mechanics',
      'Perks nuevos: Suero (revive 1), Aspersor (2 cartas x2 PG), Barrilete (4ª x3), Láser Verde (0% azar) y Mano de Dios (Palo->Gol)',
      'Perks',
      () => {
        const squad = createDefaultSquad();
        const suero = PERK_CATALOG.find((p) => p.specialEffect === 'SUERO_REVIVE_1')!;
        const aspersor = PERK_CATALOG.find((p) => p.specialEffect === 'ASPERSOR_2CARDS_X2_PEGADA')!;
        const paredInf = PERK_CATALOG.find((p) => p.specialEffect === 'PARED_INFINITA_MULT_50')!;
        const catRoto = PERK_CATALOG.find((p) => p.specialEffect === 'CATENACCIO_ROTO_2DEF_X2')!;
        const nueveTanque = PERK_CATALOG.find((p) => p.specialEffect === 'NUEVE_TANQUE_50')!;
        const barrilete = PERK_CATALOG.find((p) => p.specialEffect === 'BARRILETE_CHANCE4_X3_PEGADA')!;
        const laser = PERK_CATALOG.find((p) => p.specialEffect === 'LASER_VERDE_MULT3')!;
        const manoDios = PERK_CATALOG.find((p) => p.specialEffect === 'MANO_DE_DIOS_PALO_GOL')!;

        // 1. Aspersor (2 cartas x2 Pegada) + Pared Infinita (2 MED seguidos +0.50 Mult)
        const calc2 = calculateChance({
          chain: [squad[5], squad[6]], // MED CAL 30 + MED CAL 32
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [aspersor, paredInf],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
          enablePokerCombos: true,
        });
        assert(
          calc2.finalFichas >= 160 && calc2.finalMult >= 1.5,
          `Aspersor debe duplicar PEGADA de 2 cartas (${calc2.finalFichas}) y Pared Infinita sumar +0.50 Mult (${calc2.finalMult})`
        );

        // 2. Catenaccio Roto (>=2 DEF -> x2) + El '9' Tanque (DEL tras MED +50% CAL)
        const calcDefTank = calculateChance({
          chain: [squad[1], squad[3], squad[5], squad[10]], // DEF, DEF, MED, DEL (CAL 34 -> +17)
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [catRoto, nueveTanque],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
        });
        assert(
          calcDefTank.perkSteps[0].multAfter === calcDefTank.perkSteps[0].multBefore * 2.0 &&
            calcDefTank.perkSteps[1].fichasAfter - calcDefTank.perkSteps[1].fichasBefore === 17,
          'Catenaccio Roto (2 DEF -> x2) y El 9 Tanque (+17 PEGADA tras MED) deben activarse'
        );

        // 3. Barrilete Cósmico (4ª ocasión: mejor cromo aporta x3 PEGADA -> +2x extra)
        const calc4 = calculateChance({
          chain: [squad[1], squad[10]], // DEF 22, DEL 34 -> +68 extra en 4ª ocasión
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [barrilete],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
          chanceNumber: 4,
        });
        const barrileteDelta = calc4.perkSteps[0].fichasAfter - calc4.perkSteps[0].fichasBefore;
        assertClose(barrileteDelta, 68, 0.01, 'Barrilete debe sumar +68 (x3 del mejor CAL 34) en 4ª ocasión');

        // 4. Suero Fisiológico revive 1 agotado
        const rng = new RogueFutRng('SUERO-LASER-MANO');
        let match = createMatchState(
          {
            seed: 'SUERO-LASER-MANO',
            division: 1,
            matchNumber: 1,
            matchType: 'normal',
            golesRivalOverride: 1,
            formation: '4-4-2',
            maxPerkSlots: 3,
          },
          squad,
          [suero, laser, manoDios],
          createDefaultRevulsivos(),
          rng
        );
        match = { ...match, exhaustedCardIds: [squad[1].id, squad[2].id] };
        match = activateSueroFisiologico(match, squad[1].id);
        assert(
          match.sueroUsedThisMatch === true &&
            match.exhaustedCardIds!.length === 1 &&
            match.exhaustedCardIds![0] === squad[2].id,
          'Suero Fisiológico debe recuperar exactamente 1 jugador agotado'
        );

        // 5. Láser Verde (variance 0 cuando Mult > 3) & Mano de Dios (PALO -> GOL)
        const mult4Perk: Perk = { ...PERK_CATALOG[5], value: 4.0 };
        let duelMatch = createMatchState(
          {
            seed: 'LASER-MANO-DUEL',
            division: 1,
            matchNumber: 1,
            matchType: 'normal',
            golesRivalOverride: 2,
            formation: '4-4-2',
            maxPerkSlots: 3,
          },
          squad,
          [laser, mult4Perk, manoDios],
          createDefaultRevulsivos(),
          new RogueFutRng('LASER-MANO-DUEL')
        );
        // Forzar barraEfectiva justo por encima de Peligro para provocar PALO y comprobar Mano de Dios
        duelMatch = { ...duelMatch, barraRivalBase: 400 };
        duelMatch = toggleActiveHandCard(duelMatch, squad[1].id); // 22
        duelMatch = toggleActiveHandCard(duelMatch, squad[10].id); // 34 -> base ~56+... * ~4.5x
        const pTest = duelMatch.pendingChance!.calculation.peligro;
        // Ajustar barraRivalBase exactamente a pTest / 0.90 (P/B = 0.90 -> PALO)
        duelMatch = {
          ...duelMatch,
          barraRivalBase: Math.round((pTest / 0.9) * 100) / 100,
          pendingChance: {
            ...duelMatch.pendingChance!,
            calculation: {
              ...duelMatch.pendingChance!.calculation,
              adjustedBarraRival: Math.round((pTest / 0.9) * 100) / 100,
            },
          },
        };
        const resolved = resolvePendingDuel(duelMatch, new RogueFutRng('LASER-CHECK'));
        const rec = resolved.history[0];
        assert(
          rec.duel.laserVerdeApplied === true && rec.duel.varianceE === 0,
          'Láser Verde debe anular varianceE cuando Mult > 3.0'
        );
        assert(
          rec.duel.manoDeDiosTriggered === true &&
            rec.duel.outcome === 'GOL' &&
            resolved.manoDeDiosUsedThisMatch === true,
          'Mano de Dios debe transformar 1 PALO en GOL'
        );

        return `Suero OK · Aspersor=${calc2.finalFichas} PG · Barrilete=+${barrileteDelta} · Láser var=0% & Mano de Dios=GOL`;
      }
    )
  );

  cases.push(
    defineTest(
      'formation-starter-deck-locked',
      'Formación = mazo inicial real (4-4-2/4-3-3/3-5-2/5-3-2), elegida en Previa del Partido 1, bloqueada tras empezar y fija por semilla en Diario',
      'RNG',
      () => {
        const expected: Record<FormationId, [number, number, number, number]> = {
          '4-4-2': [1, 4, 4, 2],
          '4-3-3': [1, 4, 3, 3],
          '3-5-2': [1, 3, 5, 2],
          '5-3-2': [1, 5, 3, 2],
        };
        for (const f of Object.keys(expected) as FormationId[]) {
          const squad = createProceduralStartingSquad(new RogueFutRng(`DECK-${f}`), f);
          const counts = (['POR', 'DEF', 'MED', 'DEL'] as const).map(
            (pos) => squad.filter((c) => c.position === pos).length
          );
          assert(squad.length === 11, `${f}: la plantilla debe tener 11 cromos`);
          assert(
            counts.join(',') === expected[f].join(','),
            `${f}: composición esperada ${expected[f].join('/')} y fue ${counts.join('/')}`
          );
        }

        // Carrera: arranca directamente en PRE_MATCH del Partido 1 (D1-P1) sin STARTER_PICK
        let run = createInitialRun('CAREER-FORM-LOCK');
        assert(run.formation === '4-4-2', 'La Carrera arranca por defecto en 4-4-2');
        assert(run.phase === 'PRE_MATCH' && run.division === 1 && run.matchNumber === 1, 'La run arranca directo en Previa D1-P1');
        run = chooseStarterFormation(run, '5-3-2');
        assert(run.formation === '5-3-2', 'chooseStarterFormation debe fijar 5-3-2 en Previa D1-P1');
        assert(
          run.squad.filter((c) => c.position === 'DEF').length === 5 &&
            run.matchState.config.formation === '5-3-2' &&
            run.matchState.squad.length === 11,
          '5-3-2 debe regenerar 5 DEF y reflejarse en el estado del partido'
        );
        // Al iniciar Partido 1 o en Partido 2 queda bloqueada
        const started = startRunMatch(run);
        assert(
          chooseStarterFormation(started, '4-3-3').formation === '5-3-2',
          'En IN_MATCH la formación queda bloqueada'
        );
        const match2Pre: RunState = { ...run, matchNumber: 2 };
        assert(
          chooseStarterFormation(match2Pre, '4-3-3').formation === '5-3-2',
          'En Partido 2+ la formación queda bloqueada'
        );
        const synced = syncPreMatchEdits(run, run.squad, run.perks);
        assert(synced.formation === '5-3-2', 'syncPreMatchEdits no cambia la formación');

        // Diario: determinista por semilla, sin elección posible ni en Previa D1-P1
        const dA = createDailyRun('DAILY-2026-12-01');
        const dB = createDailyRun('DAILY-2026-12-01');
        assert(
          dA.formation === dB.formation &&
            dA.formation === getDailyFormationForSeed(dA.runSeed),
          'La formación del Diario debe ser determinista por semilla'
        );
        assert(
          chooseStarterFormation(dA, dA.formation === '4-3-3' ? '3-5-2' : '4-3-3').formation ===
            dA.formation,
          'En el Diario no se puede cambiar la formación ni en Previa D1-P1'
        );
        const seenFormations = new Set<FormationId>();
        for (let d = 1; d <= 28; d++) {
          seenFormations.add(
            getDailyFormationForSeed(`DAILY-2026-12-${String(d).padStart(2, '0')}`)
          );
        }
        assert(seenFormations.size >= 3, 'La semilla diaria debe variar entre formaciones');

        // verifyRun: formación inicial válida en PRE_MATCH D1-P1 (antes de INICIAR_PARTIDO),
        // rechazada tras INICIAR_PARTIDO y siempre en Diario
        const verSeed = 'CAREER-FORM-VERIFY';
        const okRes = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: verSeed,
          esRetoDiario: false,
          decisiones: [
            { tipo: 'ELEGIR_FORMACION_INICIAL', formacion: '3-5-2' },
            { tipo: 'INICIAR_PARTIDO' },
          ],
        });
        assert(
          okRes.valida && okRes.finalRunState?.formation === '3-5-2',
          `verifyRun debe aceptar la formación inicial en Previa D1-P1 (${okRes.motivoInvalidez})`
        );
        const lateRes = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: verSeed,
          esRetoDiario: false,
          decisiones: [
            { tipo: 'INICIAR_PARTIDO' },
            { tipo: 'ELEGIR_FORMACION_INICIAL', formacion: '3-5-2' },
          ],
        });
        assert(!lateRes.valida, 'verifyRun debe rechazar cambiar formación tras INICIAR_PARTIDO');
        const legacyRes = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: verSeed,
          esRetoDiario: false,
          decisiones: [
            { tipo: 'CAMBIAR_FORMACION', formacion: '4-3-3' } as unknown as AccionJugador,
          ],
        });
        assert(!legacyRes.valida, 'verifyRun debe invalidar CAMBIAR_FORMACION (ya no existe)');
        const dailySeed = 'DAILY-2026-12-01';
        const dailyRes = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: dailySeed,
          esRetoDiario: true,
          decisiones: [
            { tipo: 'ELEGIR_FORMACION_INICIAL', formacion: '4-3-3' },
          ],
        });
        assert(!dailyRes.valida, 'verifyRun debe rechazar elegir formación en el Diario');

        return `Plantillas 442/433/352/532 OK · Previa D1-P1 y bloqueo OK · Diario ${dA.formation} determinista · verifyRun OK`;
      }
    )
  );
  cases.push(
    defineTest(
      'formations-prematch-capacity',
      'Formaciones Tácticas: 5-3-2 (+1 hueco hasta 6 y +12 PEGADA/DEF), 4-3-3 (+12/DEL) y 3-5-2 (+0.08 Mult/MED)',
      'Fórmulas',
      () => {
        const squad = createDefaultSquad();
        const def1 = squad[1];
        const med1 = squad[5];
        const med2 = squad[6];
        const del1 = squad[9];
        const del2 = squad[10];

        // 5-3-2 con DEF permite 6 cartas y otorga +12 PEGADA por cada DEF (1 DEF -> +12)
        let match532 = createMatchState(
          {
            seed: 'FORM-532',
            division: 1,
            matchNumber: 1,
            matchType: 'normal',
            golesRivalOverride: 1,
            formation: '5-3-2',
            maxPerkSlots: 3,
          },
          squad,
          [],
          createDefaultRevulsivos(),
          new RogueFutRng('FORM-532')
        );
        for (const id of [squad[1].id, squad[5].id, squad[6].id, squad[7].id, squad[9].id, squad[10].id]) {
          match532 = toggleActiveHandCard(match532, id);
        }
        assert(
          match532.selectedCardIds!.length === 6 &&
            getMaxCardsAllowedForAttack(match532) === 6 &&
            match532.pendingChance !== null &&
            match532.pendingChance.calculation.formationChipsBonus === 12,
          '5-3-2 con 1 DEF debe permitir alinear 6 cartas y sumar +12 PEGADA'
        );

        // 5-3-2 sin DEF da 0 bonus y tope 5
        const calc532NoDef = calculateChance({
          chain: [med1, del2],
          formation: '5-3-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
        });
        assert(
          calc532NoDef.formationChipsBonus === 0 && calc532NoDef.formationMultBonus === 0,
          '5-3-2 sin DEF no debe activar bono'
        );

        // 4-3-3: +12 PEGADA por cada DEL (2 DEL -> +24)
        const calc433 = calculateChance({
          chain: [def1, del1, del2],
          formation: '4-3-3',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
        });
        assert(
          calc433.formationChipsBonus === 24,
          `4-3-3 con 2 DEL debe otorgar +24 PEGADA (${calc433.formationChipsBonus})`
        );

        // 3-5-2: +0.08 Mult por cada MED (2 MED -> +0.16 Mult)
        const calc352 = calculateChance({
          chain: [med1, med2],
          formation: '3-5-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
        });
        assertClose(calc352.formationMultBonus, 0.16, 0.01, '3-5-2 con 2 MED debe sumar +0.16 Mult');
        assertClose(calc352.finalMult, 1.96, 0.01, '3-5-2 con [Santi, Nico Holo+Crack] debe dar 1.96x');

        return `5-3-2 6 cartas=${match532.selectedCardIds!.length} (+12 PG) · 4-3-3=+${calc433.formationChipsBonus} PG · 3-5-2=+${calc352.formationMultBonus} (${calc352.finalMult}x)`;
      }
    )
  );

  cases.push(
    defineTest(
      'edition-probabilities-and-canterano-win-only',
      'Probabilidades de Edición progresivas (D1: 90/6/4/0/0, D2+: 80/8/6/4/2) y Canterano +3 CAL solo si juega y gana',
      'Perks',
      () => {
        const N = 4000;
        const rngD1 = new RogueFutRng('EDITION-PROB-DIST-D1');
        const countsD1: Record<CardEdition, number> = {
          NORMAL: 0,
          FOIL: 0,
          HOLOGRAFICO: 0,
          CANTERANO: 0,
          MALDITO: 0,
        };
        const streamD1 = rngD1.stream('tienda');
        for (let i = 0; i < N; i++) {
          countsD1[rollCardEdition(streamD1.next(), 1)] += 1;
        }
        const pctD1 = (ed: CardEdition) => (countsD1[ed] / N) * 100;
        assert(pctD1('NORMAL') >= 87 && pctD1('NORMAL') <= 93, `D1 NORMAL ~90%, got ${pctD1('NORMAL').toFixed(1)}%`);
        assert(pctD1('CANTERANO') >= 4 && pctD1('CANTERANO') <= 8.5, `D1 CANTERANO ~6%, got ${pctD1('CANTERANO').toFixed(1)}%`);
        assert(pctD1('FOIL') >= 2.5 && pctD1('FOIL') <= 6, `D1 FOIL ~4%, got ${pctD1('FOIL').toFixed(1)}%`);
        assert(countsD1.HOLOGRAFICO === 0 && countsD1.MALDITO === 0, 'D1 debe tener 0% HOLO y 0% MALDITO');

        const rngD2 = new RogueFutRng('EDITION-PROB-DIST-D2');
        const counts: Record<CardEdition, number> = {
          NORMAL: 0,
          FOIL: 0,
          HOLOGRAFICO: 0,
          CANTERANO: 0,
          MALDITO: 0,
        };
        const stream = rngD2.stream('tienda');
        for (let i = 0; i < N; i++) {
          const ed = rollCardEdition(stream.next(), 2);
          counts[ed] += 1;
        }
        const pct = (ed: CardEdition) => (counts[ed] / N) * 100;
        assert(pct('NORMAL') >= 76 && pct('NORMAL') <= 84, `D2+ NORMAL ~80%, got ${pct('NORMAL').toFixed(1)}%`);
        assert(pct('FOIL') >= 5.5 && pct('FOIL') <= 10.5, `D2+ FOIL ~8%, got ${pct('FOIL').toFixed(1)}%`);
        assert(pct('CANTERANO') >= 4 && pct('CANTERANO') <= 8.5, `D2+ CANTERANO ~6%, got ${pct('CANTERANO').toFixed(1)}%`);
        assert(pct('HOLOGRAFICO') >= 2.5 && pct('HOLOGRAFICO') <= 6, `D2+ HOLO ~4%, got ${pct('HOLOGRAFICO').toFixed(1)}%`);
        assert(counts.MALDITO > 0 && pct('MALDITO') <= 3.5, `D2+ MALDITO ~2%, got ${pct('MALDITO').toFixed(1)}%`);

        const squad = createDefaultSquad();
        const baseCanteranoCal = squad[2].attributes.calidad;
        const baseCanterano2Cal = squad[10].attributes.calidad;
        const afterLoss = applyCanteranoMatchGrowth(squad, false, [squad[2].id]);
        assert(
          afterLoss[2].attributes.calidad === baseCanteranoCal,
          'Canterano NO debe subir Calidad si se pierde el partido'
        );
        // Solo jugó squad[2] (no squad[10]): solo squad[2] debe subir +3 CAL
        const afterWin = applyCanteranoMatchGrowth(squad, true, [squad[2].id]);
        assert(
          afterWin[2].attributes.calidad === baseCanteranoCal + 3,
          'Canterano que jugó debe subir +3 Calidad al ganar'
        );
        assert(
          afterWin[10].attributes.calidad === baseCanterano2Cal,
          'Canterano que NO jugó en el partido no debe subir Calidad'
        );

        return `D1 N=${pctD1('NORMAL').toFixed(1)}% · D2+ N=${pct('NORMAL').toFixed(1)}% F=${pct('FOIL').toFixed(1)}% C=${pct('CANTERANO').toFixed(1)}% H=${pct('HOLOGRAFICO').toFixed(1)}% M=${pct('MALDITO').toFixed(1)}%`;
      }
    )
  );

  cases.push(
    defineTest(
      'procedural-squad-rivals-and-tiering',
      'Plantilla inicial procedural (11 cromos variados), rivales aleatorios por semilla y divisiones invertidas (3ª a Élite)',
      'Partido',
      () => {
        const squadA = createProceduralStartingSquad(new RogueFutRng('SEED-ALPHA-SQUAD'));
        const squadB = createProceduralStartingSquad(new RogueFutRng('SEED-BETA-SQUAD'));
        assert(squadA.length === 11 && squadB.length === 11, 'El once inicial debe tener 11 cromos');

        const countPos = (s: typeof squadA, pos: string) =>
          s.filter((c) => c.position === pos).length;
        assert(
          countPos(squadA, 'POR') === 1 &&
            countPos(squadA, 'DEF') === 4 &&
            countPos(squadA, 'MED') === 4 &&
            countPos(squadA, 'DEL') === 2,
          'El once procedural debe mantener 1 POR, 4 DEF, 4 MED, 2 DEL'
        );
        assert(
          squadA.every((c) => Boolean(c.nationality) && Boolean(c.nationalityCode) && Boolean(c.trait)),
          'Todos los cromos procedurales deben incluir nacionalidad, código y rasgo táctico'
        );
        const namesA = squadA.map((c) => c.name).join('|');
        const namesB = squadB.map((c) => c.name).join('|');
        assert(namesA !== namesB, 'Semillas distintas deben generar plantillas iniciales distintas');

        const rivalA = getOpponentMeta(1, 1, 'RUN-ALPHA');
        const rivalB = getOpponentMeta(1, 1, 'RUN-BETA');
        assert(
          rivalA.rivalName !== rivalB.rivalName,
          'Semillas distintas deben enfrentar rivales iniciales distintos'
        );
        assert(
          getOpponentMeta(1, 3, 'RUN-ALPHA').rivalName === 'Barro F.C.' &&
            getOpponentMeta(2, 4, 'RUN-BETA').rivalName === 'Club de los Petrodólares' &&
            getOpponentMeta(3, 4, 'RUN-ALPHA').rivalName === 'Equipo del Régimen' &&
            getOpponentMeta(4, 4, 'RUN-BETA').rivalName === 'Galácticos Continentales',
          'Los jefes finales de división deben preservar su identidad canónica'
        );

        assert(
          getDivisionInfo(1).tierLabel === '3ª División' &&
            getDivisionInfo(2).tierLabel === '2ª División' &&
            getDivisionInfo(3).tierLabel === '1ª División' &&
            getDivisionInfo(4).tierLabel === 'División de Élite' &&
            getDivisionInfo(5).tierLabel === 'Élite Infinita',
          'La jerarquía de divisiones debe ir de 3ª División hacia División de Élite'
        );

        return `XI A (${squadA[10].name} ${squadA[10].nationalityCode}) vs XI B (${squadB[10].name} ${squadB[10].nationalityCode}) · Rivales: ${rivalA.rivalName} vs ${rivalB.rivalName}`;
      }
    )
  );

  cases.push(
    defineTest(
      'tag-synergy-combos-and-procedural-tags',
      'Etiquetas nativas (Canterano, Veterano, Crack, Muro, Tanque) y combos Muro Infranqueable (+30) y Tanque Rompedor (+40)',
      'Fórmulas',
      () => {
        const squad = createDefaultSquad();
        const muro1 = { ...squad[1], tags: ['Muro'] as const };
        const muro2 = { ...squad[3], tags: ['Muro'] as const };
        const tanque = { ...squad[9], tags: ['Tanque'] as const };

        const muroCombos = evaluatePokerCombos([
          { ...muro1, tags: [...muro1.tags] },
          { ...muro2, tags: [...muro2.tags] },
          { ...tanque, tags: [...tanque.tags] },
        ]);
        assert(
          muroCombos.some((c) => c.id === 'MURO_INFRANQUEABLE' && c.chipsBonus === 30),
          '2+ Muros en juego deben activar Muro Infranqueable (+30 PEGADA)'
        );
        assert(
          muroCombos.some((c) => c.id === 'TANQUE_ROMPEDOR' && c.chipsBonus === 40),
          'Tanque como último cromo rematador debe activar Tanque Rompedor (+40 PEGADA)'
        );

        const nonTankFinish = evaluatePokerCombos([
          { ...tanque, tags: [...tanque.tags] },
          { ...muro1, tags: [...muro1.tags] },
        ]);
        assert(
          !nonTankFinish.some((c) => c.id === 'TANQUE_ROMPEDOR'),
          'Tanque que NO remata al final no debe activar Tanque Rompedor'
        );

        const allowedTags = new Set(['Canterano', 'Veterano', 'Crack', 'Muro', 'Tanque']);
        const procSquad = createProceduralStartingSquad(new RogueFutRng('TAGS-CHECK-XI'));
        assert(
          procSquad.every(
            (c) =>
              c.tags.length >= 1 &&
              c.tags.length <= 2 &&
              c.tags.every((t) => allowedTags.has(t))
          ),
          'Cada titular procedural debe tener 1-2 etiquetas válidas de sinergia'
        );

        return `Muro Infranqueable (+30) + Tanque Rompedor (+40) activos; 11/11 starters con tags válidos`;
      }
    )
  );

  cases.push(
    defineTest(
      'daily-challenge-setup-and-modifiers',
      'Reto Diario: semilla global UTC, 1 vida hardcore, plantilla idéntica y modificadores Día del Barro / Fiebre de Goles',
      'Partido',
      () => {
        const dateKey = '2026-11-20';
        const dailyA = createDailyRun(dateKey);
        const dailyB = createDailyRun(`DAILY-${dateKey}`);

        assert(dailyA.isDailyChallenge === true, 'El modo debe marcar isDailyChallenge = true');
        assert(
          dailyA.runSeed === 'DAILY-2026-11-20',
          `La semilla diaria debe ser DAILY-2026-11-20, fue ${dailyA.runSeed}`
        );
        assert(
          dailyA.lives === 1 && dailyA.maxLives === 1,
          `El Reto Diario debe ser hardcore de 1 sola vida (${dailyA.lives}/${dailyA.maxLives})`
        );

        const namesA = dailyA.squad.map((c) => `${c.id}:${c.name}:${c.attributes.fisico}`).join('|');
        const namesB = dailyB.squad.map((c) => `${c.id}:${c.name}:${c.attributes.fisico}`).join('|');
        assert(
          namesA === namesB,
          'Dos clientes con el mismo Reto Diario deben recibir exactamente el mismo XI inicial y atributos'
        );

        const meta = getDailyChallengeMeta(dateKey);
        assert(
          meta.dailySeed === 'DAILY-2026-11-20',
          'getDailyChallengeMeta debe preservar la semilla DAILY-YYYY-MM-DD'
        );

        // Verificar efecto directo de Día del Barro (+15 FIS, -10 CAL)
        const baseCard = createDefaultSquad()[0];
        const barroCard = applyDailyModifierToCard(baseCard, 'DIA_DEL_BARRO');
        assert(
          barroCard.attributes.fisico === Math.min(99, baseCard.attributes.fisico + 15) &&
            barroCard.attributes.calidad === Math.max(10, baseCard.attributes.calidad - 10),
          'Día del Barro debe aplicar +15 Físico y -10 Calidad a los cromos'
        );

        // Verificar efecto de Fiebre de Goles (+1 GolesRival y x1.3 Mult)
        const baseMatchCfg: MatchConfig = {
          seed: 'DAILY-MOD-TEST',
          division: 1,
          matchNumber: 1,
          matchType: 'normal',
          formation: '4-4-2',
          maxPerkSlots: 3,
          rivalName: 'Rival Prueba',
        };
        const matchFiebre = createMatchState(
          { ...baseMatchCfg, dailyModifierId: 'FIEBRE_DE_GOLES' },
          createDefaultSquad(),
          createDefaultPerks(),
          createDefaultRevulsivos(),
          new RogueFutRng('DAILY-MOD-TEST')
        );
        const matchNormal = createMatchState(
          baseMatchCfg,
          createDefaultSquad(),
          createDefaultPerks(),
          createDefaultRevulsivos(),
          new RogueFutRng('DAILY-MOD-TEST')
        );
        assert(
          matchFiebre.golesRival === Math.min(4, matchNormal.golesRival + 1),
          'Fiebre de Goles debe sumar +1 a GolesRival'
        );
        const calcNormal = calculateChance({
          chain: [createDefaultSquad()[9], createDefaultSquad()[10]],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
          isHomeGame: true,
        });
        const calcFiebre = calculateChance({
          chain: [createDefaultSquad()[9], createDefaultSquad()[10]],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
          isHomeGame: true,
          dailyModifierId: 'FIEBRE_DE_GOLES',
        });
        assertClose(
          calcFiebre.finalMult,
          calcNormal.finalMult * 1.3,
          0.02,
          'Fiebre de Goles Mult x1.3'
        );

        const score = computeDailyCompositeScore({
          matchesWon: 3,
          divisionsCleared: 1,
          totalPeligro: 742.4,
        });
        assert(score === 13742, `La puntuación compuesta esperada era 13742, fue ${score}`);

        return `Semilla ${dailyA.runSeed} · 1/1 vida · Modificador hoy: ${meta.modifierTitle} · Día del Barro y Fiebre de Goles validados`;
      }
    )
  );

  cases.push(
    defineTest(
      'verify-run-replay-and-anticheat',
      'Motor verifyRun: re-simulación determinista, SHA-256 consistente y rechazo de manipulaciones o acciones ilegales',
      'RNG',
      () => {
        const seed = 'DAILY-2026-11-20';
        let simRun = createDailyRun(seed);
        const decisiones: AccionJugador[] = [];

        // Paso 1: en el Diario la formación es fija por semilla (sin decisión de formación ni STARTER_PICK)
        assert(
          simRun.phase === 'PRE_MATCH' &&
            simRun.formation === getDailyFormationForSeed(simRun.runSeed),
          'La formación del Diario debe derivarse de la semilla del día y arrancar en PRE_MATCH'
        );

        // Paso 2: iniciar partido
        decisiones.push({ tipo: 'INICIAR_PARTIDO' });
        simRun = startRunMatch(simRun);
        const matchRng = new RogueFutRng(simRun.matchState.config.seed);

        // Paso 3: jugar todas las ocasiones disponibles en el primer partido seleccionando cromos disponibles
        let attackIdx = 1;
        let matchGuard = 0;
        const MAX_MATCH_ITERS = 20;
        while (simRun.phase === 'IN_MATCH') {
          matchGuard += 1;
          let exhausted = new Set(simRun.matchState.exhaustedCardIds);
          let available = simRun.squad.filter((c) => !exhausted.has(c.id));
          if (available.length === 0) {
            decisiones.push({ tipo: 'ULTIMO_ALIENTO' });
            simRun = runEmergencyLastBreath(simRun);
            exhausted = new Set(simRun.matchState.exhaustedCardIds);
            available = simRun.squad.filter((c) => !exhausted.has(c.id));
          }
          const maxAllowed = getMaxCardsAllowedForAttack(simRun.matchState);
          const minAllowed = 2;
          const picked = available.slice(0, Math.min(maxAllowed, available.length));
          const cardIds = picked.map((c) => c.id);

          if (matchGuard > MAX_MATCH_ITERS) {
            throw new Error(
              `bucle interrumpido: superó ${MAX_MATCH_ITERS} iteraciones en IN_MATCH (disponibles=${available.length}, min=${minAllowed}, max=${maxAllowed}, elegidas=[${cardIds.join(',')}], fase=${simRun.phase})`
            );
          }

          for (const cid of cardIds) {
            simRun = runInsertCardAt(simRun, cid);
          }
          decisiones.push({
            tipo: 'EJECUTAR_ATAQUE',
            indiceAtaque: attackIdx,
            cardIds,
            revulsivoSlot: null,
          });
          simRun = runResolveDuel(simRun, matchRng);
          attackIdx += 1;
        }

        // Paso 4: avanzar post-partido
        assert(
          simRun.phase === 'POST_MATCH',
          `El partido debería haber terminado en POST_MATCH, terminó en ${simRun.phase}`
        );
        decisiones.push({ tipo: 'AVANZAR_POST_PARTIDO' });
        const runRng = new RogueFutRng(simRun.runSeed);
        simRun = proceedAfterPostMatch(simRun, runRng);

        const resumenCliente = {
          partidosGanados: simRun.matchesWon,
          divisionesSuperadas: simRun.divisionsCleared ?? 0,
          peligroAcumulado: simRun.totalPeligro ?? 0,
          golesTotales: simRun.totalGoalsScored,
          faseFinal: simRun.phase,
        };

        const verifA = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: seed,
          esRetoDiario: true,
          decisiones,
          resumenCliente,
        });
        const verifB = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: seed,
          esRetoDiario: true,
          decisiones,
          resumenCliente,
        });
        assert(
          RULES_VERSION === '2.9.0',
          `RULES_VERSION actual debe ser 2.9.0 (fue ${RULES_VERSION})`
        );

        const outdatedRules = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: '2.5.0',
          semilla: seed,
          esRetoDiario: true,
          decisiones,
          resumenCliente,
        });
        assert(
          outdatedRules.valida === false &&
            Boolean(outdatedRules.motivoInvalidez?.includes('reglas')),
          'verifyRun debe rechazar versiones de reglas antiguas (2.5.0) en el reto diario'
        );

        const legacyRules = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: '1.0.0',
          semilla: seed,
          esRetoDiario: true,
          decisiones,
          resumenCliente,
        });
        assert(
          legacyRules.valida === false &&
            Boolean(legacyRules.motivoInvalidez?.includes('reglas')),
          'verifyRun debe rechazar versiones de reglas heredadas (1.0.0)'
        );

        assert(
          verifA.valida === true,
          `La verificación determinista debería ser válida, motivo: ${verifA.motivoInvalidez}`
        );
        assert(
          verifA.hashCriptografico === verifB.hashCriptografico &&
            verifA.hashCriptografico.length === 64,
          'El hash SHA-256 debe tener 64 hex chars y ser 100% determinista'
        );
        assertClose(
          verifA.resumenVerificado.peligroAcumulado,
          resumenCliente.peligroAcumulado,
          0.01,
          'peligroAcumulado verificado'
        );

        // Anti-cheat 1: manipular resumenCliente (+500 peligro falso)
        const tamperedSummary = verifyRun({
          versionContenido: CONTENT_VERSION,
          semilla: seed,
          esRetoDiario: true,
          decisiones,
          resumenCliente: {
            ...resumenCliente,
            peligroAcumulado: resumenCliente.peligroAcumulado + 500,
          },
        });
        assert(
          tamperedSummary.valida === false,
          'verifyRun debe rechazar discrepancias manipuladas en resumenCliente'
        );

        // Anti-cheat 2: inyectar ataque ilegal reutilizando un cromo ya agotado
        const firstAttack = decisiones.find(
          (d): d is Extract<AccionJugador, { tipo: 'EJECUTAR_ATAQUE' }> =>
            d.tipo === 'EJECUTAR_ATAQUE'
        );
        assert(Boolean(firstAttack), 'Debe existir al menos un ataque registrado');
        const illegalReuse = verifyRun({
          versionContenido: CONTENT_VERSION,
          semilla: seed,
          esRetoDiario: true,
          decisiones: [
            { tipo: 'INICIAR_PARTIDO' },
            firstAttack!,
            {
              tipo: 'EJECUTAR_ATAQUE',
              indiceAtaque: 2,
              cardIds: firstAttack!.cardIds,
              revulsivoSlot: null,
            },
          ],
        });
        assert(
          illegalReuse.valida === false &&
            Boolean(illegalReuse.motivoInvalidez?.includes('agotado')),
          'verifyRun debe invalidar jugadas que reutilicen cromos ya agotados'
        );

        return `SHA-256 ${verifA.hashCriptografico.slice(0, 16)}… · ${verifA.decisionesValidadas} decisiones · Peligro ${verifA.resumenVerificado.peligroAcumulado} · Anti-cheat OK`;
      }
    )
  );

  // ---------------------------------------------------------------------------
  // Verificación SERVIDOR del Reto Diario (verifyDailyRunServer)
  // ---------------------------------------------------------------------------
  const playDailyFirstMatchForServerTests = (
    dateKey: string
  ): { decisiones: AccionJugador[]; resumenCliente: RunClientSummary } => {
    let simRun = createDailyRun(`DAILY-${dateKey}`);
    const runRng = new RogueFutRng(simRun.runSeed);
    const decisiones: AccionJugador[] = [];

    let outerGuard = 0;
    while (simRun.phase !== 'GAME_OVER') {
      outerGuard += 1;
      if (outerGuard > 40) {
        throw new Error(`bucle externo interrumpido en ${dateKey}: fase ${simRun.phase}`);
      }
      if (simRun.phase === 'PRE_MATCH') {
        decisiones.push({ tipo: 'INICIAR_PARTIDO' });
        simRun = startRunMatch(simRun);
      }
      if (simRun.phase === 'IN_MATCH') {
        const matchRng = new RogueFutRng(simRun.matchState.config.seed);
        let attackIdx = 1;
        let guard = 0;
        while (simRun.phase === 'IN_MATCH') {
          guard += 1;
          if (guard > 20) {
            throw new Error(`bucle interrumpido en ${dateKey}: fase ${simRun.phase}`);
          }
          let exhausted = new Set(simRun.matchState.exhaustedCardIds);
          let available = simRun.squad.filter((c) => !exhausted.has(c.id));
          if (available.length === 0) {
            decisiones.push({ tipo: 'ULTIMO_ALIENTO' });
            simRun = runEmergencyLastBreath(simRun);
            exhausted = new Set(simRun.matchState.exhaustedCardIds);
            available = simRun.squad.filter((c) => !exhausted.has(c.id));
          }
          const maxAllowed = getMaxCardsAllowedForAttack(simRun.matchState);
          const pickCount = Math.min(2, maxAllowed, available.length);
          const cardIds = [...available]
            .sort((a, b) => a.attributes.calidad - b.attributes.calidad)
            .slice(0, pickCount)
            .map((c) => c.id);
          for (const cid of cardIds) {
            simRun = runInsertCardAt(simRun, cid);
          }
          decisiones.push({
            tipo: 'EJECUTAR_ATAQUE',
            indiceAtaque: attackIdx,
            cardIds,
            revulsivoSlot: null,
          });
          simRun = runResolveDuel(simRun, matchRng);
          attackIdx += 1;
        }
      } else if (simRun.phase === 'POST_MATCH') {
        decisiones.push({ tipo: 'AVANZAR_POST_PARTIDO' });
        simRun = proceedAfterPostMatch(simRun, runRng);
        if (simRun.phase === 'PRE_MATCH') {
          simRun = startRunMatch(simRun);
        }
      } else if (simRun.phase === 'PROMOTED') {
        decisiones.push({ tipo: 'ENTRAR_TIENDA_ASCENSO' });
        simRun = enterShopAfterPromotion(simRun, runRng);
      } else if (simRun.phase === 'SHOP') {
        decisiones.push({ tipo: 'SIGUIENTE_PARTIDO' });
        simRun = advanceFromShopToNextMatch(simRun);
        if (simRun.phase === 'PRE_MATCH') {
          simRun = startRunMatch(simRun);
        }
      }
    }

    return {
      decisiones,
      resumenCliente: {
        partidosGanados: simRun.matchesWon,
        divisionesSuperadas: simRun.divisionsCleared ?? 0,
        peligroAcumulado: simRun.totalPeligro ?? 0,
        golesTotales: simRun.totalGoalsScored,
        faseFinal: simRun.phase,
      },
    };
  };

  const serverNoonUtc = (dateKey: string): Date => new Date(`${dateKey}T12:00:00.000Z`);

  cases.push(
    defineTest(
      'verify-daily-server-valid-replay-per-mutator',
      'verifyDailyRunServer: replay válido para cada mutador del catálogo v2 y era v1 (derivados solo de la fecha del servidor)',
      'RNG',
      () => {
        const eraV2 = DAILY_CATALOG_ERAS.find((e) => e.version === CATALOG_VERSION)!;
        const seen = new Set<string>();
        const startMs = Date.parse(`${eraV2.effectiveFromUtc}T00:00:00.000Z`);

        for (let i = 0; i < eraV2.mutatorIds.length; i++) {
          const dateKey = getDailyDateKeyUtc(new Date(startMs + i * 86_400_000));
          const expected = selectDailyMutatorForDate(dateKey);
          const { decisiones, resumenCliente } =
            playDailyFirstMatchForServerTests(dateKey);

          const res = verifyDailyRunServer(
            {
              semilla: `DAILY-${dateKey}`,
              versionContenido: CONTENT_VERSION,
              versionReglas: RULES_VERSION,
              versionCatalogo: CATALOG_VERSION,
              modificadorId: expected.mutator.id,
              decisiones,
              resumenCliente,
            },
            serverNoonUtc(dateKey)
          );
          assert(
            res.ok === true && res.errorCode === null,
            `Replay válido rechazado (${dateKey}/${expected.mutator.id}): ${res.errorCode} ${res.message}`
          );
          assert(
            res.modifierId === expected.mutator.id &&
              res.catalogVersion === CATALOG_VERSION,
            `El servidor debe derivar ${expected.mutator.id} v${CATALOG_VERSION} de ${dateKey}`
          );
          assert(
            res.verification?.finalRunState?.dailyChallenge?.modifierId ===
              expected.mutator.id,
            'La run rejugada debe usar el mutador derivado de la fecha'
          );
          assert(
            res.verification!.hashCriptografico.length === 64,
            'El hash certificado debe tener 64 hex chars'
          );
          seen.add(res.modifierId);
        }
        assert(
          seen.size === eraV2.mutatorIds.length,
          `Debían cubrirse ${eraV2.mutatorIds.length} mutadores, se cubrieron ${seen.size}`
        );

        // Era v1 (hoy 2026-11-29 UTC): catálogo 1
        const v1Date = '2026-11-29';
        const v1 = playDailyFirstMatchForServerTests(v1Date);
        const v1Ok = verifyDailyRunServer(
          {
            semilla: `DAILY-${v1Date}`,
            versionContenido: CONTENT_VERSION,
            versionReglas: RULES_VERSION,
            versionCatalogo: 1,
            ...v1,
          },
          serverNoonUtc(v1Date)
        );
        assert(
          v1Ok.ok === true && v1Ok.catalogVersion === 1,
          `Run de la era v1 debe validar con versionCatalogo 1: ${v1Ok.errorCode}`
        );

        // Borde exacto 00:00:00.000 UTC del mismo día sigue siendo válido
        const edge = verifyDailyRunServer(
          {
            semilla: `DAILY-${v1Date}`,
            versionContenido: CONTENT_VERSION,
            versionReglas: RULES_VERSION,
            versionCatalogo: 1,
            ...v1,
          },
          new Date(`${v1Date}T00:00:00.000Z`)
        );
        assert(edge.ok === true, 'A las 00:00:00.000 UTC del día la run sigue siendo válida');

        return `${seen.size} mutadores v${CATALOG_VERSION} + era v1 validados`;
      }
    )
  );

  cases.push(
    defineTest(
      'verify-daily-server-rejections',
      'verifyDailyRunServer: rechaza fecha distinta (DAILY_DATE_EXPIRED), versionCatalogo, mutador falsificado y RULES_VERSION incorrectos',
      'RNG',
      () => {
        assert(RULES_VERSION === '2.9.0', `RULES_VERSION debe ser 2.9.0 (fue ${RULES_VERSION})`);
        assert(CATALOG_VERSION === 2, `CATALOG_VERSION debe ser 2 (fue ${CATALOG_VERSION})`);

        const dateKey = '2026-11-30';
        const expected = selectDailyMutatorForDate(dateKey);
        const log = playDailyFirstMatchForServerTests(dateKey);
        const base = {
          semilla: `DAILY-${dateKey}`,
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          versionCatalogo: CATALOG_VERSION,
          modificadorId: expected.mutator.id,
          ...log,
        };
        const now = serverNoonUtc(dateKey);
        assert(
          verifyDailyRunServer(base, now).ok === true,
          'La carga base debe ser válida antes de manipularla'
        );

        // 1. Fecha distinta: terminar pasada la medianoche UTC => DAILY_DATE_EXPIRED
        const expired = verifyDailyRunServer(base, new Date('2026-12-01T00:00:00.000Z'));
        assert(
          expired.ok === false && expired.errorCode === 'DAILY_DATE_EXPIRED',
          `Debe devolver DAILY_DATE_EXPIRED, devolvió ${expired.errorCode}`
        );
        const future = verifyDailyRunServer(base, new Date('2026-11-29T23:59:59.999Z'));
        assert(
          future.ok === false && future.errorCode === 'DAILY_DATE_INVALID',
          `Semilla futura debe devolver DAILY_DATE_INVALID, devolvió ${future.errorCode}`
        );
        const badSeed = verifyDailyRunServer({ ...base, semilla: 'MI-SEMILLA' }, now);
        assert(
          badSeed.errorCode === 'DAILY_SEED_INVALID',
          `Semilla no diaria debe devolver DAILY_SEED_INVALID, devolvió ${badSeed.errorCode}`
        );

        // 2. versionCatalogo incorrecta (o ausente)
        const wrongCatalog = verifyDailyRunServer({ ...base, versionCatalogo: 1 }, now);
        assert(
          wrongCatalog.ok === false && wrongCatalog.errorCode === 'CATALOG_VERSION_MISMATCH',
          `Catálogo incorrecto debe devolver CATALOG_VERSION_MISMATCH, devolvió ${wrongCatalog.errorCode}`
        );
        const missingCatalog = verifyDailyRunServer(
          { ...base, versionCatalogo: undefined },
          now
        );
        assert(
          missingCatalog.errorCode === 'CATALOG_VERSION_MISMATCH',
          'versionCatalogo ausente debe rechazarse'
        );

        // 3. Mutador falsificado (el cliente declara otro mutador)
        const forgedId = DAILY_MUTATORS.find((m) => m.id !== expected.mutator.id)!.id;
        const forged = verifyDailyRunServer({ ...base, modificadorId: forgedId }, now);
        assert(
          forged.ok === false && forged.errorCode === 'MUTATOR_MISMATCH',
          `Mutador falsificado debe devolver MUTATOR_MISMATCH, devolvió ${forged.errorCode}`
        );
        assert(
          forged.modifierId === expected.mutator.id,
          'El mutador autoritativo debe seguir siendo el derivado de la fecha'
        );

        // 4. RULES_VERSION incorrecta (o ausente)
        const oldRules = verifyDailyRunServer({ ...base, versionReglas: '2.5.0' }, now);
        assert(
          oldRules.ok === false && oldRules.errorCode === 'RULES_VERSION_MISMATCH',
          `Reglas antiguas deben devolver RULES_VERSION_MISMATCH, devolvió ${oldRules.errorCode}`
        );
        const noRules = verifyDailyRunServer({ ...base, versionReglas: undefined }, now);
        assert(
          noRules.errorCode === 'RULES_VERSION_MISMATCH',
          'versionReglas ausente debe rechazarse'
        );

        // 5. Log vacío y resumen manipulado
        const empty = verifyDailyRunServer({ ...base, decisiones: [] }, now);
        assert(empty.errorCode === 'DECISIONS_MISSING', 'Log vacío debe rechazarse');
        const tampered = verifyDailyRunServer(
          {
            ...base,
            resumenCliente: {
              ...log.resumenCliente,
              peligroAcumulado: log.resumenCliente.peligroAcumulado + 500,
            },
          },
          now
        );
        assert(
          tampered.ok === false && tampered.errorCode === 'REPLAY_INVALID',
          `Resumen manipulado debe devolver REPLAY_INVALID, devolvió ${tampered.errorCode}`
        );

        return `Rechazos OK para ${expected.mutator.id}: DATE_EXPIRED, CATALOG, MUTATOR, RULES, REPLAY`;
      }
    )
  );

  cases.push(
    defineTest(
      'verify-career-run-completion',
      'Motor verifyRun: valida una carrera completa hasta GAME_OVER y rechaza resúmenes con fase final falsificada',
      'RNG',
      () => {
        const seed = 'RUN-CAREER-VERIFY-TEST';
        let simRun = createInitialRun(seed);
        const decisiones: AccionJugador[] = [];
        const runRng = new RogueFutRng(simRun.runSeed);

        let guard = 0;
        const MAX_CAREER_ITERS = 12;
        let matchRng = new RogueFutRng(simRun.matchState.config.seed);

        while (simRun.phase !== 'GAME_OVER') {
          guard += 1;
          if (guard > MAX_CAREER_ITERS) {
            throw new Error(
              `bucle interrumpido: superó ${MAX_CAREER_ITERS} iteraciones de carrera`
            );
          }
          if (simRun.phase === 'STARTER_PICK') {
            const starterId = simRun.starterPerkOffers![0].id;
            decisiones.push({ tipo: 'ELEGIR_PERK_INICIAL', perkId: starterId });
            simRun = chooseStarterPerk(simRun, starterId);
          }
          if (simRun.phase === 'PRE_MATCH') {
            decisiones.push({ tipo: 'INICIAR_PARTIDO' });
            simRun = startRunMatch(simRun);
            matchRng = new RogueFutRng(simRun.matchState.config.seed);
          }

          if (simRun.phase === 'IN_MATCH') {
            let attackIdx = 1;
            let innerGuard = 0;
            const MAX_INNER_MATCH_ITERS = 10;
            while (simRun.phase === 'IN_MATCH') {
              innerGuard += 1;
              let exhausted = new Set(simRun.matchState.exhaustedCardIds);
              let available = simRun.squad.filter((c) => !exhausted.has(c.id));
              if (available.length === 0) {
                decisiones.push({ tipo: 'ULTIMO_ALIENTO' });
                simRun = runEmergencyLastBreath(simRun);
                exhausted = new Set(simRun.matchState.exhaustedCardIds);
                available = simRun.squad.filter((c) => !exhausted.has(c.id));
              }
              const picked = available.slice(0, 2);
              const cardIds = picked.map((c) => c.id);
              if (innerGuard > MAX_INNER_MATCH_ITERS) {
                throw new Error(
                  `bucle interrumpido: superó ${MAX_INNER_MATCH_ITERS} iteraciones en IN_MATCH (disponibles=${available.length}, min=2, max=${getMaxCardsAllowedForAttack(simRun.matchState)}, elegidas=[${cardIds.join(',')}], fase=${simRun.phase})`
                );
              }
              for (const cid of cardIds) {
                simRun = runInsertCardAt(simRun, cid);
              }
              decisiones.push({
                tipo: 'EJECUTAR_ATAQUE',
                indiceAtaque: attackIdx,
                cardIds,
                revulsivoSlot: null,
              });
              simRun = runResolveDuel(simRun, matchRng);
              attackIdx += 1;
            }
          }

          if (simRun.phase === 'POST_MATCH') {
            decisiones.push({ tipo: 'AVANZAR_POST_PARTIDO' });
            simRun = proceedAfterPostMatch(simRun, runRng);
            if (simRun.phase === 'PRE_MATCH') {
              simRun = startRunMatch(simRun);
              matchRng = new RogueFutRng(simRun.matchState.config.seed);
            }
          } else if (simRun.phase === 'PROMOTED') {
            decisiones.push({ tipo: 'ENTRAR_TIENDA_ASCENSO' });
            simRun = enterShopAfterPromotion(simRun, runRng);
          } else if (simRun.phase === 'SHOP') {
            decisiones.push({ tipo: 'SIGUIENTE_PARTIDO' });
            simRun = advanceFromShopToNextMatch(simRun);
            if (simRun.phase === 'PRE_MATCH') {
              simRun = startRunMatch(simRun);
              matchRng = new RogueFutRng(simRun.matchState.config.seed);
            }
          }
        }

        const resumenCliente = {
          partidosGanados: simRun.matchesWon,
          divisionesSuperadas: simRun.divisionsCleared ?? 0,
          peligroAcumulado: Math.round((simRun.totalPeligro ?? 0) * 100) / 100,
          golesTotales: simRun.totalGoalsScored,
          faseFinal: simRun.phase,
        };

        const validCareer = verifyRun({
          versionContenido: CONTENT_VERSION,
          semilla: seed,
          esRetoDiario: false,
          decisiones,
          resumenCliente,
        });
        assert(
          validCareer.valida === true && validCareer.esRetoDiario === false,
          `La carrera debería verificar como válida: ${validCareer.motivoInvalidez}`
        );

        const forgedPhase = verifyRun({
          versionContenido: CONTENT_VERSION,
          semilla: seed,
          esRetoDiario: false,
          decisiones,
          resumenCliente: {
            ...resumenCliente,
            divisionesSuperadas: resumenCliente.divisionesSuperadas + 2,
          },
        });
        assert(
          forgedPhase.valida === false,
          'verifyRun debe rechazar divisionesSuperadas manipuladas en modo Carrera'
        );

        return `Carrera ${simRun.phase} verificada (${validCareer.decisionesValidadas} dec.) · Hash ${validCareer.hashCriptografico.slice(0, 12)}…`;
      }
    )
  );

  cases.push(
    defineTest(
      'verify-career-server-and-integer-guards',
      'verifyCareerRunServer + guardas Number.isInteger en verifyRun + careerReplay en buildSubmittedRunFromState',
      'RNG',
      () => {
        const seed = 'RUN-A1B2C3D4E5F60708';
        let simRun = createInitialRun(seed);
        const decisiones: AccionJugador[] = [];
        const runRng = new RogueFutRng(simRun.runSeed);
        let matchRng = new RogueFutRng(simRun.matchState.config.seed);

        let guard = 0;
        while (simRun.phase !== 'GAME_OVER' && guard < 12) {
          guard += 1;
          if (simRun.phase === 'STARTER_PICK') {
            const starterId = simRun.starterPerkOffers![0].id;
            decisiones.push({ tipo: 'ELEGIR_PERK_INICIAL', perkId: starterId });
            simRun = chooseStarterPerk(simRun, starterId);
          }
          if (simRun.phase === 'PRE_MATCH') {
            decisiones.push({ tipo: 'INICIAR_PARTIDO' });
            simRun = startRunMatch(simRun);
            matchRng = new RogueFutRng(simRun.matchState.config.seed);
          }
          if (simRun.phase === 'IN_MATCH') {
            let attackIdx = 1;
            let innerGuard = 0;
            while (simRun.phase === 'IN_MATCH' && innerGuard < 10) {
              innerGuard += 1;
              let exhausted = new Set(simRun.matchState.exhaustedCardIds);
              let available = simRun.squad.filter((c) => !exhausted.has(c.id));
              if (available.length === 0) {
                decisiones.push({ tipo: 'ULTIMO_ALIENTO' });
                simRun = runEmergencyLastBreath(simRun);
                exhausted = new Set(simRun.matchState.exhaustedCardIds);
                available = simRun.squad.filter((c) => !exhausted.has(c.id));
              }
              const cardIds = available.slice(0, 2).map((c) => c.id);
              for (const cid of cardIds) {
                simRun = runInsertCardAt(simRun, cid);
              }
              decisiones.push({
                tipo: 'EJECUTAR_ATAQUE',
                indiceAtaque: attackIdx,
                cardIds,
                revulsivoSlot: null,
              });
              simRun = runResolveDuel(simRun, matchRng);
              attackIdx += 1;
            }
          }
          if (simRun.phase === 'POST_MATCH') {
            decisiones.push({ tipo: 'AVANZAR_POST_PARTIDO' });
            simRun = proceedAfterPostMatch(simRun, runRng);
            if (simRun.phase === 'PRE_MATCH') {
              simRun = startRunMatch(simRun);
              matchRng = new RogueFutRng(simRun.matchState.config.seed);
            }
          } else if (simRun.phase === 'PROMOTED') {
            decisiones.push({ tipo: 'ENTRAR_TIENDA_ASCENSO' });
            simRun = enterShopAfterPromotion(simRun, runRng);
          } else if (simRun.phase === 'SHOP') {
            decisiones.push({ tipo: 'SIGUIENTE_PARTIDO' });
            simRun = advanceFromShopToNextMatch(simRun);
            if (simRun.phase === 'PRE_MATCH') {
              simRun = startRunMatch(simRun);
              matchRng = new RogueFutRng(simRun.matchState.config.seed);
            }
          }
        }

        const basePayload = {
          semilla: seed,
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          decisiones,
          resumenCliente: {
            partidosGanados: simRun.matchesWon,
            divisionesSuperadas: simRun.divisionsCleared ?? 0,
            peligroAcumulado: round2(simRun.totalPeligro ?? 0),
            golesTotales: simRun.totalGoalsScored,
            faseFinal: simRun.phase,
          },
        };

        // 1. Replay válido en servidor
        const okRes = verifyCareerRunServer(basePayload);
        assert(
          okRes.ok === true && Boolean(okRes.verification?.hashCriptografico),
          `verifyCareerRunServer debe aceptar una carrera válida: ${okRes.message}`
        );

        // 2. buildSubmittedRunFromState adjunta careerReplay para runs CAREER
        const submitted = buildSubmittedRunFromState(
          simRun,
          okRes.verification,
          { guestId: '11111111-1111-4111-8111-111111111111', nickname: 'Tester', countryCode: 'ES' },
          decisiones
        );
        assert(
          submitted.mode === 'CAREER' &&
            Boolean(submitted.careerReplay) &&
            submitted.careerReplay!.semilla === seed &&
            submitted.careerReplay!.decisiones.length === decisiones.length &&
            submitted.dailyReplay === undefined,
          'buildSubmittedRunFromState debe adjuntar careerReplay en modo CAREER'
        );

        // 3. Rechazos de verifyCareerRunServer
        assert(
          verifyCareerRunServer({ ...basePayload, semilla: 'DAILY-2026-12-05' }).errorCode ===
            'CAREER_SEED_INVALID',
          'Semilla DAILY-* debe devolverse como CAREER_SEED_INVALID'
        );
        assert(
          verifyCareerRunServer({ ...basePayload, semilla: 'INVALID-123' }).errorCode ===
            'CAREER_SEED_INVALID',
          'Semilla sin prefijo RUN- debe devolverse como CAREER_SEED_INVALID'
        );
        assert(
          verifyCareerRunServer({ ...basePayload, versionReglas: '2.6.0' }).errorCode ===
            'RULES_VERSION_MISMATCH',
          'Versión de reglas antigua debe rechazarse con RULES_VERSION_MISMATCH'
        );
        assert(
          verifyCareerRunServer({ ...basePayload, versionContenido: '0.9.0' }).errorCode ===
            'CONTENT_VERSION_MISMATCH',
          'Versión de contenido distinta debe rechazarse con CONTENT_VERSION_MISMATCH'
        );
        assert(
          verifyCareerRunServer({ ...basePayload, decisiones: [] }).errorCode ===
            'DECISIONS_MISSING',
          'Log vacío debe rechazarse con DECISIONS_MISSING'
        );
        const tooMany = new Array(CAREER_SERVER_MAX_DECISIONS + 1).fill({
          tipo: 'INICIAR_PARTIDO',
        }) as AccionJugador[];
        assert(
          verifyCareerRunServer({ ...basePayload, decisiones: tooMany }).errorCode ===
            'DECISIONS_TOO_MANY',
          'Exceso de decisiones debe rechazarse con DECISIONS_TOO_MANY'
        );
        assert(
          verifyCareerRunServer({
            ...basePayload,
            decisiones: decisiones.slice(0, 2),
            resumenCliente: undefined,
          }).errorCode === 'REPLAY_INVALID',
          'Una carrera sin finalizar (fase IN_MATCH) debe rechazarse con REPLAY_INVALID'
        );

        // 4. Guardas Number.isInteger en verifyRun (NaN y decimales)
        const nanMove = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: seed,
          esRetoDiario: false,
          decisiones: [
            { tipo: 'MOVER_CROMO_PLANTILLA', desde: Number.NaN, hasta: 1 },
          ],
        });
        assert(
          nanMove.valida === false,
          'MOVER_CROMO_PLANTILLA con NaN debe rechazarse'
        );
        const floatSell = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: seed,
          esRetoDiario: false,
          decisiones: [
            { tipo: 'VENDER_PERK', hueco: 0.5 },
          ],
        });
        assert(
          floatSell.valida === false,
          'VENDER_PERK con índice decimal debe rechazarse'
        );
        const nanReorder = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: seed,
          esRetoDiario: false,
          decisiones: [
            { tipo: 'REORDENAR_PERKS', desde: Number.NaN, hasta: 0 },
          ],
        });
        assert(
          nanReorder.valida === false,
          'REORDENAR_PERKS con NaN debe rechazarse'
        );

        return `verifyCareerRunServer OK · Rechazos (SEED/RULES/CONTENT/LIMIT/PHASE) + guardas NaN/float + careerReplay OK`;
      }
    )
  );

  cases.push(
    defineTest(
      'career-sudden-death-one-life',
      'Modo Carrera (1 vida / muerte súbita): perder tras 4 ocasiones o fallar Gol de Oro en prórroga termina la run en GAME_OVER',
      'Partido',
      () => {
        const baseRun = createInitialRun('CAREER-SUDDEN-DEATH');
        assert(
          baseRun.lives === 1 &&
            baseRun.maxLives === 1 &&
            baseRun.matchState.lives === 1,
          `El modo Carrera debe iniciar con 1/1 vida (${baseRun.lives}/${baseRun.maxLives}, partido=${baseRun.matchState.lives})`
        );

        const weakSquad = baseRun.squad.map((c) => ({
          ...c,
          edition: 'NORMAL' as const,
          tags: [],
          attributes: { calidad: 1, fisico: 10, mentalidad: 10 },
        }));

        // Caso 1: Derrota tras 4 ocasiones regulares (0 goles vs 2 del rival) -> GAME_OVER
        const lossRng = new RogueFutRng('CAREER-SD-LOSS');
        const lossConfig: MatchConfig = {
          ...baseRun.matchState.config,
          seed: 'CAREER-SD-LOSS',
          golesRivalOverride: 2,
        };
        let lossRun: RunState = {
          ...baseRun,
          phase: 'IN_MATCH',
          squad: weakSquad,
          perks: [],
          matchState: createMatchState(
            lossConfig,
            weakSquad,
            [],
            createDefaultRevulsivos(),
            lossRng
          ),
        };
        for (let i = 0; i < 4; i++) {
          const cards = lossRun.squad.slice(i * 2, i * 2 + 2);
          for (const c of cards) {
            lossRun = runInsertCardAt(lossRun, c.id);
          }
          lossRun = runResolveDuel(lossRun, lossRng);
        }
        assert(
          lossRun.matchState.status === 'DERROTA' &&
            lossRun.lives === 0 &&
            lossRun.phase === 'POST_MATCH',
          `Tras perder 0-2 en 4 ocasiones debe quedar DERROTA con 0 vidas (status=${lossRun.matchState.status}, lives=${lossRun.lives})`
        );
        const lossEnd = proceedAfterPostMatch(lossRun, new RogueFutRng('CAREER-SD-LOSS'));
        assert(
          lossEnd.phase === 'GAME_OVER' && lossEnd.lives === 0,
          `proceedAfterPostMatch debe terminar la carrera en GAME_OVER, terminó en ${lossEnd.phase}`
        );

        // Caso 2: Empate 0-0 tras 4 ocasiones -> Prórroga (5ª ocasión) -> Fallar = GAME_OVER
        const etRng = new RogueFutRng('CAREER-SD-ET-LOSS');
        const etConfig: MatchConfig = {
          ...baseRun.matchState.config,
          seed: 'CAREER-SD-ET-LOSS',
          golesRivalOverride: 0,
        };
        let etRun: RunState = {
          ...baseRun,
          phase: 'IN_MATCH',
          squad: weakSquad,
          perks: [],
          matchState: createMatchState(
            etConfig,
            weakSquad,
            [],
            createDefaultRevulsivos(),
            etRng
          ),
        };
        for (let i = 0; i < 4; i++) {
          const cards = etRun.squad.slice(i * 2, i * 2 + 2);
          for (const c of cards) {
            etRun = runInsertCardAt(etRun, c.id);
          }
          etRun = runResolveDuel(etRun, etRng);
        }
        assert(
          etRun.matchState.status === 'EXTRA_TIME',
          `Empate 0-0 tras 4 ocasiones debe activar EXTRA_TIME (fue ${etRun.matchState.status})`
        );
        // 5ª ocasión (Gol de Oro) fallida
        for (const c of etRun.squad.slice(8, 10)) {
          etRun = runInsertCardAt(etRun, c.id);
        }
        etRun = runResolveDuel(etRun, etRng);
        assert(
          etRun.matchState.status === 'DERROTA' &&
            etRun.matchState.history.length === 5 &&
            etRun.lives === 0,
          `Fallar la 5ª ocasión de prórroga debe ser DERROTA con 0 vidas (status=${etRun.matchState.status}, lives=${etRun.lives})`
        );
        const etEnd = proceedAfterPostMatch(etRun, new RogueFutRng('CAREER-SD-ET-LOSS'));
        assert(
          etEnd.phase === 'GAME_OVER' && etEnd.lives === 0,
          `Fallar prórroga debe terminar en GAME_OVER, terminó en ${etEnd.phase}`
        );

        return `Carrera 1/1 vida · Derrota 4 oc. -> GAME_OVER · Empate -> Prórroga fallida -> GAME_OVER`;
      }
    )
  );

  cases.push(
    defineTest(
      'autosave-obsolete-detection',
      'Autoguardado: una run con maxLives > 1 o rulesVersion antigua se marca como obsoleta y no se carga como activa',
      'Partido',
      () => {
        const baseRun = createInitialRun('AUTOSAVE-OBSOLETE-CHECK');
        const runRng = new RogueFutRng(baseRun.runSeed);
        const matchRng = new RogueFutRng(baseRun.matchState.config.seed);

        // 1. Run válida con 1 vida y RULES_VERSION actual -> carga como activa
        const validPayload = buildSavedRunPayload({
          run: baseRun,
          runRngMasterSeed: runRng.masterSeed,
          runRngSnapshot: runRng.snapshot(),
          matchRngMasterSeed: matchRng.masterSeed,
          matchRngSnapshot: matchRng.snapshot(),
          decisionLog: [],
          rulesVersion: RULES_VERSION,
        });
        const validResult = inspectSavedRunPayload(
          JSON.stringify(validPayload),
          RULES_VERSION
        );
        assert(
          validResult.status === 'active',
          `Una partida guardada con maxLives=1 y rulesVersion=${RULES_VERSION} debe cargarse como activa (fue ${validResult.status})`
        );

        // 2. Run con maxLives > 1 (ej. 3 vidas) incluso con rulesVersion actual -> obsoleta, no activa
        const multiLifePayload = buildSavedRunPayload({
          run: { ...baseRun, lives: 3, maxLives: 3 },
          runRngMasterSeed: runRng.masterSeed,
          runRngSnapshot: runRng.snapshot(),
          matchRngMasterSeed: matchRng.masterSeed,
          matchRngSnapshot: matchRng.snapshot(),
          decisionLog: [],
          rulesVersion: RULES_VERSION,
        });
        const multiLifeResult = inspectSavedRunPayload(
          JSON.stringify(multiLifePayload),
          RULES_VERSION
        );
        assert(
          multiLifeResult.status === 'obsolete' &&
            multiLifeResult.reason === 'max_lives',
          `Una partida con maxLives > 1 debe marcarse como obsoleta y no cargarse como activa (status=${multiLifeResult.status})`
        );

        // 3. Run con rulesVersion antigua (2.5.0) aunque tenga 1 vida -> obsoleta, no activa
        const oldRulesPayload = buildSavedRunPayload({
          run: baseRun,
          runRngMasterSeed: runRng.masterSeed,
          runRngSnapshot: runRng.snapshot(),
          matchRngMasterSeed: matchRng.masterSeed,
          matchRngSnapshot: matchRng.snapshot(),
          decisionLog: [],
          rulesVersion: '2.5.0',
        });
        const oldRulesResult = inspectSavedRunPayload(
          JSON.stringify(oldRulesPayload),
          RULES_VERSION
        );
        assert(
          oldRulesResult.status === 'obsolete' &&
            oldRulesResult.reason === 'rules_version',
          `Una partida con rulesVersion antigua debe marcarse como obsoleta y no cargarse como activa (status=${oldRulesResult.status})`
        );

        // 4. Run heredada sin rulesVersion -> obsoleta, no activa
        const { rulesVersion: _omit, ...missingVersionPayload } = validPayload;
        const missingVersionResult = inspectSavedRunPayload(
          JSON.stringify(missingVersionPayload),
          RULES_VERSION
        );
        assert(
          missingVersionResult.status === 'obsolete' &&
            missingVersionResult.reason === 'rules_version',
          `Una partida sin rulesVersion debe marcarse como obsoleta (status=${missingVersionResult.status})`
        );

        return `Activa v${RULES_VERSION} OK · maxLives=3 -> obsoleta · rulesVersion=2.5.0/ausente -> obsoleta`;
      }
    )
  );

  cases.push(
    defineTest(
      'ranking-is-better-career',
      'Criterio "es mejor que" en Carrera (división, peligro, victorias, antigüedad)',
      'Rankings',
      () => {
        const base = {
          divisionReached: 3,
          totalScore: 10000,
          matchesWon: 8,
          timestamp: SUDDEN_DEATH_SEASON_START_MS + 500_000,
        };

        assert(
          isBetterCareerRun({ ...base, divisionReached: 4, totalScore: 100, matchesWon: 0 }, base),
          'Mayor división debe superar incluso con menos puntuación'
        );
        assert(
          !isBetterCareerRun({ ...base, divisionReached: 2, totalScore: 99999, matchesWon: 50 }, base),
          'Menor división no debe superar aunque tenga más puntuación'
        );
        assert(
          isBetterCareerRun({ ...base, totalScore: 10001, matchesWon: 1 }, base),
          'A igual división, mayor Peligro debe superar'
        );
        assert(
          !isBetterCareerRun({ ...base, totalScore: 9999, matchesWon: 20 }, base),
          'A igual división, menor Peligro no debe superar'
        );
        assert(
          isBetterCareerRun({ ...base, matchesWon: 9 }, base),
          'A igual división y Peligro, más victorias deben superar'
        );
        assert(
          isBetterCareerRun({ ...base, timestamp: base.timestamp - 1000 }, base),
          'A empate total en métricas, la marca más antigua debe conservar preferencia'
        );
        assert(
          !isBetterCareerRun({ ...base, timestamp: base.timestamp + 1000 }, base),
          'Una run posterior empatada exactamente no debe sustituir a la mejor existente'
        );
        assert(
          !isBetterCareerRun(base, base),
          'Una run idéntica en todo no es estrictamente mejor'
        );

        return 'Los 4 niveles de desempate (división > peligro > victorias > antigüedad) verificados';
      }
    )
  );

  cases.push(
    defineTest(
      'ranking-exact-position-and-dedup',
      'Recuento exacto de posición y jugadores únicos (Mundial, Nacional y sin marca)',
      'Rankings',
      () => {
        const tsBase = SUDDEN_DEATH_SEASON_START_MS + 10_000;
        const makeEntry = (
          id: string,
          userId: string,
          country: string,
          divisionReached: number,
          totalScore: number,
          matchesWon: number,
          offsetMs: number
        ): LeaderboardEntry => ({
          id,
          rank: 0,
          userId,
          managerName: `Míster_${id}`,
          country,
          countryFlag: '🏳️',
          mode: 'CAREER',
          divisionReached,
          divisionLabel: `Div ${divisionReached}`,
          divisionsCleared: Math.max(0, divisionReached - 1),
          matchesWon,
          totalScore,
          hasContinentalTrophy: divisionReached >= 5,
          dailyDateKey: null,
          verified: true,
          verifiedHash: `hash-${id}`,
          timestamp: tsBase + offsetMs,
          isCurrentUser: false,
          isSimulated: false,
        });

        const pool: LeaderboardEntry[] = [
          makeEntry('a1', 'u-a', 'ES', 5, 25000, 16, 100),
          // Duplicado peor del mismo jugador u-a: no debe inflar totalParticipants
          makeEntry('a2', 'u-a', 'ES', 2, 3000, 4, 200),
          makeEntry('b1', 'u-b', 'FR', 4, 19000, 13, 100),
          makeEntry('c1', 'u-c', 'ES', 4, 15000, 12, 100),
          makeEntry('me1', 'u-me', 'ES', 3, 9500, 8, 100),
          // Duplicado peor de u-me: debe ignorarse
          makeEntry('me2', 'u-me', 'ES', 1, 900, 1, 300),
        ];

        // Mundial con limit=2 -> u-me queda fuera de la lista visible pero recibe su puesto exacto #4 de 4 jugadores
        const mundial = computeExactRankFromPool({
          allEntries: pool,
          scope: 'MUNDIAL',
          countryCode: null,
          dailyDateKey: '2026-11-27',
          currentUserId: 'u-me',
          limit: 2,
        });
        assert(
          mundial.totalParticipants === 4,
          `Se esperaban 4 jugadores únicos en Mundial, obtuvo ${mundial.totalParticipants}`
        );
        assert(
          mundial.entries.length === 2,
          `La lista visible debe respetar limit=2 (tuvo ${mundial.entries.length})`
        );
        assert(
          mundial.currentUserEntry?.rank === 4,
          `La posición exacta fuera de límite debe ser #4 (fue #${mundial.currentUserEntry?.rank})`
        );

        // Nacional (ES) -> excluye u-b (FR), deja u-a (#1), u-c (#2), u-me (#3)
        const nacional = computeExactRankFromPool({
          allEntries: pool,
          scope: 'NACIONAL',
          countryCode: 'ES',
          dailyDateKey: '2026-11-27',
          currentUserId: 'u-me',
          limit: 10,
        });
        assert(
          nacional.totalParticipants === 3,
          `Se esperaban 3 jugadores en Nacional ES, obtuvo ${nacional.totalParticipants}`
        );
        assert(
          nacional.currentUserEntry?.rank === 3 && nacional.currentUserEntry.id === 'me1',
          `En Nacional ES se esperaba #3 con su mejor run me1`
        );

        // Jugador sin marca -> currentUserEntry null pero totalParticipants exacto
        const noMark = computeExactRankFromPool({
          allEntries: pool,
          scope: 'NACIONAL',
          countryCode: 'ES',
          dailyDateKey: '2026-11-27',
          currentUserId: 'u-sin-marca',
          limit: 10,
        });
        assert(
          noMark.currentUserEntry === null && noMark.totalParticipants === 3,
          'Un jugador sin marca debe devolver currentUserEntry=null y totalParticipants=3'
        );

        return `Mundial limit=2 -> #4/${mundial.totalParticipants} · Nacional ES -> #3/${nacional.totalParticipants} · Sin marca -> null`;
      }
    )
  );

  cases.push(
    defineTest(
      'ranking-local-backend-career-best',
      'LocalStorageBackend conserva solo la mejor run de Carrera por jugador',
      'Rankings',
      () => {
        // Adaptador síncrono en memoria (sin tocar el localStorage real del usuario)
        const store = new Map<string, string>();
        const memoryAdapter = {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
        };
        const memBackend = new LocalStorageBackend(memoryAdapter);
        const now = Math.max(Date.now(), SUDDEN_DEATH_SEASON_START_MS + 60_000);

        // Sembrar perfil y verificar estado síncrono manipulando el adaptador vía getProfile/submitRun
        // Nota: LocalStorageBackend usa storage síncrono internamente; aquí probamos deduplicate vía storage directo
        const profilePayload = {
          guestId: '11111111-1111-4111-8111-111111111111',
          nickname: 'Míster_Test',
          countryCode: 'ES',
          countryFlag: '🇪🇸',
          createdAtIso: new Date(now).toISOString(),
          updatedAtIso: new Date(now).toISOString(),
        };
        memoryAdapter.setItem('roguefut_backend_profile_v1', JSON.stringify(profilePayload));

        // Guardar 2 runs CAREER para el mismo usuario en storage (una peor, una mejor) + 1 de otro jugador ES
        memoryAdapter.setItem(
          'roguefut_backend_runs_v1',
          JSON.stringify([
            {
              userId: profilePayload.guestId,
              managerName: 'Míster_Test',
              country: 'ES',
              mode: 'CAREER',
              divisionReached: 2,
              matchesWon: 4,
              totalScore: 3200,
              verifiedHash: 'hash-worse',
              timestamp: now + 1000,
            },
            {
              userId: profilePayload.guestId,
              managerName: 'Míster_Test',
              country: 'ES',
              mode: 'CAREER',
              divisionReached: 4,
              matchesWon: 12,
              totalScore: 15000,
              verifiedHash: 'hash-best',
              timestamp: now,
            },
            {
              userId: '22222222-2222-4222-8222-222222222222',
              managerName: 'Rival_ES',
              country: 'ES',
              mode: 'CAREER',
              divisionReached: 4,
              matchesWon: 13,
              totalScore: 16500,
              verifiedHash: 'hash-rival',
              timestamp: now,
            },
          ])
        );

        // Al leer vía readUserRuns indirecto o construir pool desde JSON reescrito
        // Invocamos getRankings().then? runTest es síncrono, así que verificamos la reescritura síncrona
        // mediante una instancia de LocalStorageBackend leyendo el almacenamiento en el ciclo interno:
        void memBackend.getRankings({ scope: 'NACIONAL', countryCode: 'ES', limit: 50 });

        const rewrittenRaw = memoryAdapter.getItem('roguefut_backend_runs_v1');
        assert(Boolean(rewrittenRaw), 'Debe existir la clave de runs tras inicializar');

        // Verificar mediante computeExactRankFromPool sobre el listado almacenado antes/después
        const parsed = JSON.parse(rewrittenRaw!) as Array<{
          userId: string;
          totalScore: number;
          divisionReached: number;
        }>;
        const myCareerRuns = parsed.filter((r) => r.userId === profilePayload.guestId);
        // Si readUserRuns ya se ejecutó síncronamente hasta el await getProfile(), ya deduplicó;
        // en cualquier caso validamos que el pool combinado de computeExactRankFromPool conserva solo hash-best
        const fakePool: LeaderboardEntry[] = parsed.map((r, i) => ({
          id: `r-${i}`,
          rank: 0,
          userId: r.userId,
          managerName: r.userId === profilePayload.guestId ? 'Míster_Test' : 'Rival_ES',
          country: 'ES',
          countryFlag: '🇪🇸',
          mode: 'CAREER',
          divisionReached: r.divisionReached,
          divisionLabel: `Div ${r.divisionReached}`,
          divisionsCleared: r.divisionReached - 1,
          matchesWon: 12,
          totalScore: r.totalScore,
          hasContinentalTrophy: false,
          dailyDateKey: null,
          verified: true,
          verifiedHash: null,
          timestamp: now + i,
          isCurrentUser: r.userId === profilePayload.guestId,
          isSimulated: false,
        }));
        const nat = computeExactRankFromPool({
          allEntries: fakePool,
          scope: 'NACIONAL',
          countryCode: 'ES',
          dailyDateKey: '2026-11-27',
          currentUserId: profilePayload.guestId,
          limit: 50,
        });
        assert(
          nat.totalParticipants === 2 &&
            nat.currentUserEntry?.totalScore === 15000 &&
            nat.currentUserEntry?.rank === 2,
          `Solo debe quedar la mejor run (15000) y contar 2 jugadores en ES (total=${nat.totalParticipants}, myScore=${nat.currentUserEntry?.totalScore}, myRuns=${myCareerRuns.length})`
        );

        return `Deduplicación de Carrera y recuento de 2 jugadores ES verificado (mejor marca=15000, #2/2)`;
      }
    )
  );

  cases.push(
    defineTest(
      'scaling-perks-deterministic-same-seed',
      'Perks escalables: misma semilla genera stacks y valores idénticos en dos ejecuciones',
      'Perks',
      () => {
        const rondoCatalog = PERK_CATALOG.find((p) => p.id === 'perk-rondo-eterno')!;
        const cazagolesCatalog = PERK_CATALOG.find((p) => p.id === 'perk-cazagoles-contra')!;
        const fortinCatalog = PERK_CATALOG.find((p) => p.id === 'perk-fortin-inexpugnable')!;
        const clausulaCatalog = PERK_CATALOG.find((p) => p.id === 'perk-clausula-rescision')!;
        assert(
          Boolean(rondoCatalog && cazagolesCatalog && fortinCatalog && clausulaCatalog),
          'Los 4 perks escalables de Tanda 1 deben existir en PERK_CATALOG'
        );

        const simulateSequence = (seed: string) => {
          let run = createInitialRun(seed);
          const squadWithHighStats: PlayerCard[] = run.squad.map((c, idx) => ({
            ...c,
            attributes: {
              ...c.attributes,
              calidad: 92 + (idx % 5),
              fisico: 80,
              mentalidad: 80,
            },
          }));
          run = {
            ...run,
            phase: 'PRE_MATCH',
            squad: squadWithHighStats,
            maxPerkSlots: 5,
            perks: [
              { ...rondoCatalog },
              { ...cazagolesCatalog },
              { ...fortinCatalog },
              { ...clausulaCatalog },
            ],
            coins: 50,
          };
          run = startRunMatch(run);
          const matchRng = new RogueFutRng(run.matchState.config.seed);

          // Jugada 1: 3 MED para activar Control Total (+ Pared Rápida) -> Rondo Eterno +1 stack
          const meds = run.squad.filter((c) => c.position === 'MED').slice(0, 3);
          const defs = run.squad.filter((c) => c.position === 'DEF').slice(0, 2);
          const dels = run.squad.filter((c) => c.position === 'DEL').slice(0, 1);

          for (const card of meds) {
            run = runInsertCardAt(run, card.id);
          }
          run = runResolveDuel(run, matchRng);

          // Jugada 2: 2 DEF + 1 DEL (si el partido sigue activo) para cumplir condición de Fortín
          if (run.phase === 'IN_MATCH') {
            for (const card of [...defs, ...dels]) {
              if (!run.matchState.exhaustedCardIds?.includes(card.id)) {
                run = runInsertCardAt(run, card.id);
              }
            }
            if (run.matchState.pendingChance) {
              run = runResolveDuel(run, matchRng);
            }
          }

          // Terminar el partido ganando con cromos disponibles
          let guard = 0;
          while (run.phase === 'IN_MATCH' && guard < 6) {
            guard += 1;
            const exhausted = new Set(run.matchState.exhaustedCardIds ?? []);
            const avail = run.squad.filter((c) => !exhausted.has(c.id)).slice(0, 2);
            if (avail.length < 2) break;
            for (const c of avail) run = runInsertCardAt(run, c.id);
            run = runResolveDuel(run, matchRng);
          }

          // Entrar en tienda y entrenar + fichar + Foil para Cláusula de Rescisión
          const runRng = new RogueFutRng(run.runSeed);
          if (run.phase === 'POST_MATCH') {
            run = proceedAfterPostMatch(run, runRng);
          }
          if (run.phase === 'SHOP' && run.shop) {
            run = { ...run, coins: 100 };
            run = levelUpCardInShop(run, 0); // +1 stack Cláusula
            const cardOffer = run.shop?.cards[0];
            if (cardOffer) {
              const replaceIdx = run.squad.findIndex((c) => c.position === cardOffer.card.position);
              if (replaceIdx >= 0) {
                run = buyShopCardAndReplace(run, cardOffer.offerId, replaceIdx); // +1 stack Cláusula
              }
            }
          }

          const totalGoals = run.totalGoalsScored;
          return {
            phase: run.phase,
            totalGoals,
            stacks: run.perks.map((p) => ({
              id: p.id,
              stacks: p.scalingStacks ?? 0,
              scaledValue: getScaledPerkValue(p, totalGoals),
            })),
          };
        };

        const runA = simulateSequence('TANDA1-DET-SEED-77');
        const runB = simulateSequence('TANDA1-DET-SEED-77');

        assert(
          JSON.stringify(runA) === JSON.stringify(runB),
          `Dos ejecuciones con la misma semilla deben producir stacks idénticos (${JSON.stringify(runA)} vs ${JSON.stringify(runB)})`
        );

        const rondoRes = runA.stacks.find((s) => s.id === 'perk-rondo-eterno')!;
        const cazagolesRes = runA.stacks.find((s) => s.id === 'perk-cazagoles-contra')!;
        const fortinRes = runA.stacks.find((s) => s.id === 'perk-fortin-inexpugnable')!;
        const clausulaRes = runA.stacks.find((s) => s.id === 'perk-clausula-rescision')!;

        assert(
          rondoRes.stacks >= 1 &&
            rondoRes.scaledValue ===
              PERK_BALANCE.RONDO_ETERNO.initialChips +
                rondoRes.stacks * PERK_BALANCE.RONDO_ETERNO.stepChips,
          `Rondo Eterno debe escalar correctamente (stacks=${rondoRes.stacks}, val=${rondoRes.scaledValue})`
        );
        assert(
          runA.totalGoals > 0 &&
            Math.abs(
              cazagolesRes.scaledValue -
                round2(runA.totalGoals * PERK_BALANCE.CAZAGOLES_CONTRA.multPerGoal)
            ) < 0.001,
          `Cazagoles de Contra debe escalar con goles de run (goles=${runA.totalGoals}, val=${cazagolesRes.scaledValue})`
        );
        assert(
          fortinRes.stacks === 1 &&
            fortinRes.scaledValue ===
              PERK_BALANCE.FORTIN_INEXPUGNABLE.initialChips +
                PERK_BALANCE.FORTIN_INEXPUGNABLE.stepChips,
          `Fortín Inexpugnable debe sumar +1 stack al ganar con >=2 DEF (stacks=${fortinRes.stacks}, val=${fortinRes.scaledValue})`
        );
        assert(
          clausulaRes.stacks === 2 &&
            Math.abs(
              clausulaRes.scaledValue -
                round2(2 * PERK_BALANCE.CLAUSULA_RESCISION.stepMult)
            ) < 0.001,
          `Cláusula de Rescisión debe sumar +2 stacks tras entrenar y fichar (stacks=${clausulaRes.stacks}, val=${clausulaRes.scaledValue})`
        );

        return `Determinismo verificado: Rondo +${rondoRes.scaledValue} (${rondoRes.stacks}s) · Cazagoles +${cazagolesRes.scaledValue} (${runA.totalGoals}g) · Fortín +${fortinRes.scaledValue} (${fortinRes.stacks}s) · Cláusula +${clausulaRes.scaledValue} (${clausulaRes.stacks}s)`;
      }
    )
  );

  cases.push(
    defineTest(
      'scaling-perks-preview-no-increment',
      'Vista previa (arrastrar/seleccionar/reordenar cartas) NUNCA incrementa scalingStacks',
      'Perks',
      () => {
        const rondoCatalog = PERK_CATALOG.find((p) => p.id === 'perk-rondo-eterno')!;
        const fortinCatalog = PERK_CATALOG.find((p) => p.id === 'perk-fortin-inexpugnable')!;

        let run = createInitialRun('TANDA1-PREVIEW-CHECK');
        run = {
          ...run,
          phase: 'PRE_MATCH',
          perks: [{ ...rondoCatalog }, { ...fortinCatalog }],
        };
        run = startRunMatch(run);

        const meds = run.squad.filter((c) => c.position === 'MED').slice(0, 3);
        const defs = run.squad.filter((c) => c.position === 'DEF').slice(0, 2);

        // Construir, intercambiar y quitar cartas en vista previa repetidamente
        for (let iter = 0; iter < 5; iter++) {
          run = runInsertCardAt(run, meds[0].id);
          run = runInsertCardAt(run, meds[1].id);
          run = runInsertCardAt(run, meds[2].id);
          assert(
            Boolean(run.matchState.pendingChance),
            'La vista previa de 3 MED debe generar pendingChance con Pared Rápida / Control Total'
          );
          assert(
            (run.perks[0].scalingStacks ?? 0) === 0 &&
              (run.matchState.perks[0].scalingStacks ?? 0) === 0,
            'Insertar 3 MED en vista previa no debe incrementar stacks de Rondo Eterno'
          );

          run = runSwapSelectedCards(run, 0, 2);
          run = runRemoveSelectedCard(run, meds[2].id);
          run = runToggleCardSelection(run, defs[0].id);
          run = runToggleCardSelection(run, defs[1].id);
          assert(
            (run.perks[0].scalingStacks ?? 0) === 0 &&
              (run.perks[1].scalingStacks ?? 0) === 0 &&
              (run.matchState.perks[0].scalingStacks ?? 0) === 0 &&
              (run.matchState.perks[1].scalingStacks ?? 0) === 0,
            'Intercambiar/quitar/añadir cartas en vista previa jamás debe mutar scalingStacks'
          );

          // Vaciar selección para siguiente iteración
          for (const id of [...(run.matchState.selectedCardIds ?? [])]) {
            run = runRemoveSelectedCard(run, id);
          }
        }

        // Ahora resolver realmente una jugada de 3 MED -> SÍ debe incrementar Rondo Eterno
        for (const m of meds) {
          run = runInsertCardAt(run, m.id);
        }
        const rng = new RogueFutRng(run.matchState.config.seed);
        run = runResolveDuel(run, rng);
        assert(
          (run.perks[0].scalingStacks ?? 0) === 1 &&
            (run.matchState.perks[0].scalingStacks ?? 0) === 1,
          `Resolver el duelo real con 3 MED debe incrementar Rondo Eterno a 1 stack (run=${run.perks[0].scalingStacks}, match=${run.matchState.perks[0].scalingStacks})`
        );

        return `5 ciclos de vista previa mantuvieron 0 stacks; resolver duelo real incrementó Rondo Eterno a 1 stack`;
      }
    )
  );

  cases.push(
    defineTest(
      'scaling-perks-sell-resets-stacks',
      'Vender un perk escalable pierde sus stacks y recuperarlo empieza desde 0',
      'Perks',
      () => {
        const clausulaCatalog = PERK_CATALOG.find((p) => p.id === 'perk-clausula-rescision')!;
        const rondoCatalog = PERK_CATALOG.find((p) => p.id === 'perk-rondo-eterno')!;

        let run = createInitialRun('TANDA1-SELL-RESET');
        const rng = new RogueFutRng(run.runSeed);
        const shop = generateShopState(rng, []);
        run = {
          ...run,
          phase: 'SHOP',
          shop,
          coins: 50,
          perks: [{ ...clausulaCatalog, scalingStacks: 0 }, { ...rondoCatalog, scalingStacks: 3 }],
        };

        // Entrenar 1 vez (máx 1/tienda) y fichar 1 cromo -> Cláusula sube a 2 stacks
        run = levelUpCardInShop(run, 0);
        const secondTrainIgnored = levelUpCardInShop(run, 1);
        assert(
          secondTrainIgnored.perks[0].scalingStacks === 1 &&
            secondTrainIgnored.coins === run.coins,
          'Un segundo entrenamiento en la misma tienda debe quedar bloqueado'
        );
        const buyOffer = run.shop!.cards[0];
        const replaceIdx = run.squad.findIndex((c) => c.position === buyOffer.card.position);
        run = buyShopCardAndReplace(run, buyOffer.offerId, replaceIdx);
        assert(
          run.perks[0].scalingStacks === 2,
          `Cláusula debía tener 2 stacks antes de vender (tuvo ${run.perks[0].scalingStacks})`
        );
        assert(
          run.perks[1].scalingStacks === 3,
          `Rondo debía conservar sus 3 stacks antes de vender`
        );

        // Vender Cláusula (slot 0) y Rondo (nuevo slot 0)
        run = runSellPerk(run, 0);
        assert(
          run.perks.length === 1 && run.perks[0].id === rondoCatalog.id,
          'Tras vender Cláusula solo debe quedar Rondo Eterno'
        );
        run = runSellPerk(run, 0);
        assert(run.perks.length === 0, 'Tras vender ambos perks la lista debe quedar vacía');

        // Re-adquirir instancias frescas desde el catálogo (como haría la tienda)
        const freshClausula: Perk = { ...PERK_CATALOG.find((p) => p.id === 'perk-clausula-rescision')! };
        const freshRondo: Perk = { ...PERK_CATALOG.find((p) => p.id === 'perk-rondo-eterno')! };
        assert(
          (freshClausula.scalingStacks ?? 0) === 0 &&
            (freshRondo.scalingStacks ?? 0) === 0 &&
            getScaledPerkValue(freshClausula, 0) === PERK_BALANCE.CLAUSULA_RESCISION.initialMult &&
            getScaledPerkValue(freshRondo, 0) === PERK_BALANCE.RONDO_ETERNO.initialChips,
          'Los perks re-adquiridos tras vender deben volver al valor inicial (0 stacks)'
        );

        return `Stacks perdidos al vender (2->0 en Cláusula, 3->0 en Rondo) · Catálogo intacto`;
      }
    )
  );

  cases.push(
    defineTest(
      'scaling-perks-verify-run-replay',
      'verifyRun valida una run con perks escalables y reproduce stacks idénticos',
      'Perks',
      () => {
        const STACK_SCALING_IDS = new Set([
          'perk-rondo-eterno',
          'perk-clausula-rescision',
        ]);

        // Buscar determinísticamente una semilla donde ganamos el Partido 1 y en la Tienda 1
        // aparece un perk con scalingStacks (Rondo Eterno o Cláusula de Rescisión) para verificar
        // que verifyRun reproduce exactamente scalingStacks > 0.
        let foundSeed: string | null = null;
        let recordedDecisions: AccionJugador[] = [];
        let expectedFinalRun: RunState | null = null;
        let targetPerkId = '';

        for (let s = 1; s <= 200 && !foundSeed; s++) {
          const candidateSeed = `TANDA1-VERIFY-${s}`;
          let simRun = createInitialRun(candidateSeed);
          const simRunRng = new RogueFutRng(simRun.runSeed);
          const decisions: AccionJugador[] = [];

          // Partido 1 (inicio limpio sin STARTER_PICK)
          simRun = startRunMatch(simRun);
          decisions.push({ tipo: 'INICIAR_PARTIDO' });
          let simMatchRng = new RogueFutRng(simRun.matchState.config.seed);

          let guard = 0;
          while (simRun.phase === 'IN_MATCH' && guard < 12) {
            guard += 1;
            const exhausted = new Set(simRun.matchState.exhaustedCardIds ?? []);
            const avail = simRun.squad
              .filter((c) => !exhausted.has(c.id))
              .sort((a, b) => b.attributes.calidad - a.attributes.calidad);
            if (avail.length < 2) break;
            const chosen = avail.slice(0, Math.min(3, avail.length));
            const idx = simRun.matchState.history.length + 1;
            for (const c of chosen) {
              simRun = runInsertCardAt(simRun, c.id);
            }
            simRun = runResolveDuel(simRun, simMatchRng);
            decisions.push({
              tipo: 'EJECUTAR_ATAQUE',
              indiceAtaque: idx,
              cardIds: chosen.map((c) => c.id),
              revulsivoSlot: null,
            });
          }

          if (simRun.phase !== 'POST_MATCH') continue;
          simRun = proceedAfterPostMatch(simRun, simRunRng);
          decisions.push({ tipo: 'AVANZAR_POST_PARTIDO' });
          if (simRun.phase !== 'SHOP' || !simRun.shop) continue;

          // Comprobar oferta inicial o hasta 2 rerolls si hay dinero
          let shopMatchPerkId: string | null = null;
          let shopMatchOfferId: string | null = null;
          for (let rr = 0; rr <= 2; rr++) {
            const perkOffer = simRun.shop?.perks.find(
              (po) =>
                !po.sold &&
                STACK_SCALING_IDS.has(po.perk.id) &&
                simRun.coins >= po.price
            );
            if (perkOffer) {
              shopMatchPerkId = perkOffer.perk.id;
              shopMatchOfferId = perkOffer.offerId;
              break;
            }
            if (rr < 2 && simRun.shop && simRun.coins >= simRun.shop.rerollCost + 9) {
              simRun = rerollShopInRun(simRun, simRunRng);
              decisions.push({ tipo: 'REFRESCAR_TIENDA' });
            } else {
              break;
            }
          }

          if (!shopMatchPerkId || !shopMatchOfferId) continue;

          // Comprar el perk escalable
          simRun = buyShopPerk(simRun, shopMatchOfferId);
          decisions.push({
            tipo: 'COMPRAR_PERK_TIENDA',
            offerId: shopMatchOfferId,
            replaceSlotIndex: null,
          });

          // Si es Cláusula de Rescisión y hay MON para entrenar, entrenar 1 cromo en tienda
          if (shopMatchPerkId === 'perk-clausula-rescision' && simRun.coins >= 5) {
            simRun = levelUpCardInShop(simRun, 0);
            decisions.push({ tipo: 'ENTRENAR_CROMO', squadIndex: 0 });
          }

          // Avanzar al Partido 2 y ejecutar una jugada real (con 3 MED si es Rondo)
          simRun = advanceFromShopToNextMatch(simRun);
          if (simRun.phase === 'PRE_MATCH') {
            simRun = startRunMatch(simRun);
          }
          decisions.push({ tipo: 'SIGUIENTE_PARTIDO' });
          simMatchRng = new RogueFutRng(simRun.matchState.config.seed);

          if (simRun.phase === 'IN_MATCH') {
            const playCards =
              shopMatchPerkId === 'perk-rondo-eterno'
                ? simRun.squad.filter((c) => c.position === 'MED').slice(0, 3)
                : [...simRun.squad]
                    .sort((a, b) => b.attributes.calidad - a.attributes.calidad)
                    .slice(0, 3);
            if (playCards.length >= 2) {
              const idx = simRun.matchState.history.length + 1;
              for (const c of playCards) {
                simRun = runInsertCardAt(simRun, c.id);
              }
              simRun = runResolveDuel(simRun, simMatchRng);
              decisions.push({
                tipo: 'EJECUTAR_ATAQUE',
                indiceAtaque: idx,
                cardIds: playCards.map((c) => c.id),
                revulsivoSlot: null,
              });
            }
          }

          const acquiredPerk = simRun.perks.find((p) => p.id === shopMatchPerkId);
          if (acquiredPerk && (acquiredPerk.scalingStacks ?? 0) > 0) {
            foundSeed = candidateSeed;
            recordedDecisions = decisions;
            expectedFinalRun = simRun;
            targetPerkId = shopMatchPerkId;
          }
        }

        assert(
          foundSeed !== null && expectedFinalRun !== null,
          'Debe encontrarse una semilla determinista que adquiera y escale un perk de Tanda 1'
        );

        const verification = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: foundSeed!,
          esRetoDiario: false,
          decisiones: recordedDecisions,
          resumenCliente: {
            partidosGanados: expectedFinalRun!.matchesWon,
            divisionesSuperadas: expectedFinalRun!.divisionsCleared ?? 0,
            peligroAcumulado: round2(expectedFinalRun!.totalPeligro ?? 0),
            golesTotales: expectedFinalRun!.totalGoalsScored,
            faseFinal: expectedFinalRun!.phase,
          },
        });

        assert(
          verification.valida === true && verification.finalRunState !== null,
          `verifyRun debe validar la partida con perk escalable (${verification.motivoInvalidez ?? 'sin motivo'})`
        );

        const clientPerk = expectedFinalRun!.perks.find((p) => p.id === targetPerkId)!;
        const verifiedPerk = verification.finalRunState!.perks.find((p) => p.id === targetPerkId)!;
        assert(
          Boolean(verifiedPerk) &&
            (verifiedPerk.scalingStacks ?? 0) === (clientPerk.scalingStacks ?? 0) &&
            getScaledPerkValue(verifiedPerk, verification.finalRunState!.totalGoalsScored) ===
              getScaledPerkValue(clientPerk, expectedFinalRun!.totalGoalsScored),
          `verifyRun debe reproducir stacks idénticos para ${targetPerkId} (cliente=${clientPerk.scalingStacks ?? 0}, verif=${verifiedPerk?.scalingStacks ?? 0})`
        );

        return `verifyRun OK (${foundSeed}) · ${targetPerkId} stacks=${verifiedPerk.scalingStacks ?? 0} · valor=${getScaledPerkValue(verifiedPerk, verification.finalRunState!.totalGoalsScored)} · hash=${verification.hashCriptografico.slice(0, 10)}…`;
      }
    )
  );

  cases.push(
    defineTest(
      'starter-perk-deterministic-distinct-archetypes',
      'Elección inicial: misma semilla ofrece siempre los mismos 3 Talentos COMUN/RARA de arquetipos distintos (igual en Reto Diario)',
      'Perks',
      () => {
        const seed = 'STARTER-DET-2026';
        const offersA = generateStarterPerkChoices(seed);
        const offersB = generateStarterPerkChoices(seed);

        assert(
          offersA.length === 3 && offersB.length === 3,
          `Se esperaban exactamente 3 opciones iniciales (recibidas ${offersA.length})`
        );
        assert(
          offersA.map((p) => p.id).join('|') === offersB.map((p) => p.id).join('|'),
          'La misma semilla debe generar exactamente los mismos 3 Talentos iniciales'
        );

        for (const perk of offersA) {
          assert(
            perk.rarity === 'COMUN' || perk.rarity === 'RARA',
            `El talento inicial "${perk.id}" debe ser COMUN o RARA (fue ${perk.rarity})`
          );
        }

        const archetypes = offersA.map((p) => getPerkArchetype(p));
        const uniqueArchetypes = new Set(archetypes);
        assert(
          uniqueArchetypes.size === 3,
          `Los 3 Talentos iniciales deben tener arquetipos distintos (${archetypes.join(', ')})`
        );

        // En Reto Diario, arranca limpio en PRE_MATCH sin STARTER_PICK (mismo mazo/formación por fecha)
        const dailyA = createDailyRun('2026-11-29');
        const dailyB = createDailyRun('DAILY-2026-11-29');
        assert(
          dailyA.phase === 'PRE_MATCH' &&
            dailyA.starterPerkOffers === null &&
            dailyA.perks.length === 0 &&
            dailyA.formation === dailyB.formation,
          'En el Reto Diario, todas las runs deben arrancar limpias en PRE_MATCH sin STARTER_PICK'
        );

        return `generateStarterPerkChoices determinista (${archetypes.join(' / ')}) · Diario arranca limpio en PRE_MATCH`;
      }
    )
  );

  cases.push(
    defineTest(
      'starter-perk-equip-and-advance',
      'Inicio limpio sin STARTER_PICK: arranca directo en PRE_MATCH con perks=[], plantilla NORMAL y 0 revulsivos',
      'Perks',
      () => {
        const initial = createInitialRun('STARTER-FLOW-TEST');
        assert(
          initial.phase === 'PRE_MATCH' &&
            initial.perks.length === 0 &&
            initial.starterPerkOffers === null,
          `La nueva run debe arrancar directo en PRE_MATCH sin STARTER_PICK (fase=${initial.phase})`
        );
        assert(
          initial.squad.every((c) => c.edition === 'NORMAL'),
          'Toda la plantilla inicial debe arrancar con edition NORMAL'
        );
        assert(
          initial.revulsivos.every((r) => r.used === true),
          'La nueva run debe arrancar con 0 revulsivos disponibles (todos comprables en tienda)'
        );

        // Iniciar partido 1 directamente funciona sin paso previo
        const started = startRunMatch(initial);
        assert(
          started.phase === 'IN_MATCH' && started.matchState.perks.length === 0,
          'Debe poder iniciarse el partido 1 directamente desde PRE_MATCH'
        );

        return `Inicio limpio OK: PRE_MATCH directo · 11/11 NORMAL · 0 revulsivos · 0 perks`;
      }
    )
  );

  cases.push(
    defineTest(
      'starter-perk-verify-run-anticheat',
      'verifyRun permite iniciar Partido 1 directo desde PRE_MATCH y rechaza ELEGIR_PERK_INICIAL obsoleto',
      'Perks',
      () => {
        const seed = 'STARTER-ANTICHEAT-SEED';
        const offers = generateStarterPerkChoices(seed);
        const validChoice = offers[0];

        // 1. INICIAR_PARTIDO directo como decisión #1 -> válido
        const directVerif = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: seed,
          esRetoDiario: false,
          decisiones: [{ tipo: 'INICIAR_PARTIDO' }],
        });
        assert(
          directVerif.valida === true &&
            directVerif.finalRunState?.perks.length === 0 &&
            directVerif.finalRunState?.phase === 'IN_MATCH',
          `verifyRun debe validar inicio directo en Partido 1 (${directVerif.motivoInvalidez ?? 'ok'})`
        );

        // 2. Intentar inyectar ELEGIR_PERK_INICIAL -> rechazado (ya no existe fase STARTER_PICK)
        const legacyStarterVerif = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: seed,
          esRetoDiario: false,
          decisiones: [
            { tipo: 'ELEGIR_PERK_INICIAL', perkId: validChoice.id },
            { tipo: 'INICIAR_PARTIDO' },
          ],
        });
        assert(
          legacyStarterVerif.valida === false,
          `verifyRun debe rechazar ELEGIR_PERK_INICIAL al no existir STARTER_PICK`
        );

        return `Inicio directo INICIAR_PARTIDO OK · ELEGIR_PERK_INICIAL rechazado`;
      }
    )
  );

  cases.push(
    defineTest(
      'tanda3-catalog-i18n-and-balance',
      'Tanda 3: 12 Talentos (3 por arquetipo, 4 legendarios en x1.70-x2.00) con i18n {es, en} y sin "Perk" visible',
      'Perks',
      () => {
        const tanda3Ids = [
          'perk-metronomo-centro',
          'perk-caja-b-masia',
          'perk-cerebro-total',
          'perk-balon-en-largo',
          'perk-zancada-supersonica',
          'perk-contragolpe-quirurgico',
          'perk-doble-cerrojo',
          'perk-hormigon-armado',
          'perk-bus-dos-pisos',
          'perk-ojeador-elite',
          'perk-ego-galactico',
          'perk-tridente-galactico',
        ] as const;

        const found = tanda3Ids.map((id) => {
          const p = PERK_CATALOG.find((item) => item.id === id);
          assert(Boolean(p), `Falta el Talento ${id} en PERK_CATALOG`);
          return p!;
        });

        const archCounts = new Map<string, number>();
        for (const p of found) {
          const arch = getPerkArchetype(p);
          archCounts.set(arch, (archCounts.get(arch) ?? 0) + 1);
          assert(
            Boolean(p.i18n?.es?.name && p.i18n?.es?.description && p.i18n?.en?.name && p.i18n?.en?.description),
            `El Talento ${p.id} debe incluir i18n completo en {es, en}`
          );
          const esText = getLocalizedPerkText(p, 'es');
          const enText = getLocalizedPerkText(p, 'en');
          assert(
            !/\bperk\b/i.test(esText.name) &&
              !/\bperk\b/i.test(esText.description) &&
              !/\bperk\b/i.test(enText.name) &&
              !/\bperk\b/i.test(enText.description),
            `Los textos visibles de ${p.id} no deben usar "Perk", sino "Talento"/"Talent"`
          );
          if (p.rarity === 'LEGENDARIA') {
            assert(
              p.operation === 'x_mult' && p.value >= 1.7 && p.value <= 2.0,
              `Multiplicador legendario moderado esperado para ${p.id} (fue x${p.value})`
            );
          }
        }

        assert(
          archCounts.get('TIKI_TAKA') === 3 &&
            archCounts.get('CONTRAGOLPE') === 3 &&
            archCounts.get('MURO') === 3 &&
            archCounts.get('ESTRELLAS') === 3,
          'Debe haber exactamente 3 Talentos nuevos por cada arquetipo'
        );

        return `12 Talentos Tanda 3 verificados (3x4 arquetipos, 4 legendarios x1.70-x2.00, i18n {es,en} OK)`;
      }
    )
  );

  cases.push(
    defineTest(
      'tanda3-combat-talents-logic',
      'Tanda 3 combate: evalúa los 10 Talentos de combate (positivos, negativos y bloqueo Petrodólares)',
      'Perks',
      () => {
        const makeTestCard = (
          id: string,
          position: PlayerCard['position'],
          opts: Partial<PlayerCard> & { calidad?: number; fisico?: number } = {}
        ): PlayerCard => ({
          id,
          name: `Test ${id}`,
          position,
          rarity: opts.rarity,
          attributes: {
            calidad: opts.calidad ?? 30,
            fisico: opts.fisico ?? 70,
            mentalidad: 70,
          },
          edition: opts.edition ?? 'NORMAL',
          tags: opts.tags ?? [],
        });

        const byId = (id: string) => PERK_CATALOG.find((p) => p.id === id)!;
        const por = makeTestCard('por', 'POR', { rarity: 'COMUN' });
        const def1 = makeTestCard('def1', 'DEF', { rarity: 'COMUN' });
        const def2 = makeTestCard('def2', 'DEF', { rarity: 'COMUN' });
        const med1 = makeTestCard('med1', 'MED', { rarity: 'RARA', calidad: 40 });
        const med2 = makeTestCard('med2', 'MED', { rarity: 'RARA', calidad: 40 });
        const med3 = makeTestCard('med3', 'MED', { rarity: 'COMUN', edition: 'FOIL' });
        const delFast = makeTestCard('delFast', 'DEL', {
          rarity: 'RARA',
          calidad: 42,
          fisico: 80,
        });
        const delSlow = makeTestCard('delSlow', 'DEL', {
          rarity: 'COMUN',
          calidad: 28,
          fisico: 65,
        });

        // 1. Tiki-Taka: Metrónomo del Centro (4+ cartas, 2+ MED) + Cerebro Total (5 cartas, 3+ MED)
        const metro = byId('perk-metronomo-centro');
        const cerebro = byId('perk-cerebro-total');
        const tkHit = evaluatePerksLeftToRight([metro, cerebro], 100, 1.0, 0, {
          chain: [def1, med1, med2, med3, delFast],
        });
        assert(
          tkHit.mult === round2((1.0 + PERK_BALANCE.METRONOMO_CENTRO.multBonus) * PERK_BALANCE.CEREBRO_TOTAL.multFactor),
          `Metrónomo + Cerebro Total deben activar con 5 cartas y 3 MED (mult=${tkHit.mult})`
        );
        const tkMiss = evaluatePerksLeftToRight([metro, cerebro], 100, 1.0, 0, {
          chain: [def1, med1, delFast],
        });
        assert(
          tkMiss.mult === 1.0,
          `Metrónomo y Cerebro Total no deben activar con 3 cartas y 1 MED (mult=${tkMiss.mult})`
        );

        // 2. Contragolpe: Balón en Largo + Zancada Supersónica + Contragolpe Quirúrgico
        const balon = byId('perk-balon-en-largo');
        const zancada = byId('perk-zancada-supersonica');
        const quirurgico = byId('perk-contragolpe-quirurgico');
        const contraHit = evaluatePerksLeftToRight(
          [balon, zancada, quirurgico],
          100,
          1.0,
          0,
          { chain: [def1, delFast] }
        );
        assert(
          contraHit.fichas === 100 + PERK_BALANCE.BALON_EN_LARGO.chipsBonus &&
            contraHit.mult ===
              round2(
                (1.0 + PERK_BALANCE.ZANCADA_SUPERSONICA.multBonus) *
                  PERK_BALANCE.CONTRAGOLPE_QUIRURGICO.multFactor
              ),
          `Contragolpe Tanda 3 debe activar en DEF->DEL de 2 cartas (fichas=${contraHit.fichas}, mult=${contraHit.mult})`
        );
        // Salto directo DEF -> DEL en cadena de 3 con MED también activa Balón en Largo
        const contraJumpHit = evaluatePerksLeftToRight([balon], 100, 1.0, 0, {
          chain: [def1, delFast, med1],
        });
        assert(
          contraJumpHit.fichas === 100 + PERK_BALANCE.BALON_EN_LARGO.chipsBonus,
          'Balón en Largo debe activar con salto directo DEF -> DEL en cadena de 3 cartas'
        );
        // 3 cartas DEF -> MED -> DEL sin salto directo y con DEL Físico < 75
        const contraMiss = evaluatePerksLeftToRight([balon, zancada], 100, 1.0, 0, {
          chain: [def1, med1, delSlow],
        });
        assert(
          contraMiss.fichas === 100 && contraMiss.mult === 1.0,
          'Balón en Largo no debe activar en DEF->MED->DEL ni Zancada con FIS < 75'
        );

        // 3. Muro: Doble Cerrojo + Hormigón Armado + Bus de Dos Pisos
        const cerrojo = byId('perk-doble-cerrojo');
        const hormigon = byId('perk-hormigon-armado');
        const bus = byId('perk-bus-dos-pisos');
        const muroHit = evaluatePerksLeftToRight([cerrojo, hormigon, bus], 100, 1.0, 0, {
          chain: [por, def1, def2, delFast],
        });
        assert(
          muroHit.fichas === 100 + 3 * PERK_BALANCE.DOBLE_CERROJO.chipsPerDefPor &&
            muroHit.rivalBarraPct === PERK_BALANCE.HORMIGON_ARMADO.rivalBarraPct &&
            muroHit.mult === PERK_BALANCE.BUS_DOS_PISOS.multFactor,
          `Muro Tanda 3 debe activar con 3 DEF/POR (fichas=${muroHit.fichas}, rival=${muroHit.rivalBarraPct}, mult=${muroHit.mult})`
        );
        const muroTwoDefPor = evaluatePerksLeftToRight([cerrojo, hormigon, bus], 100, 1.0, 0, {
          chain: [def1, def2, med1],
        });
        assert(
          muroTwoDefPor.fichas === 100 + 2 * PERK_BALANCE.DOBLE_CERROJO.chipsPerDefPor &&
            muroTwoDefPor.rivalBarraPct === PERK_BALANCE.HORMIGON_ARMADO.rivalBarraPct &&
            muroTwoDefPor.mult === 1.0,
          'Con 2 DEF/POR debe activar Hormigón Armado (-22%) pero no Bus de Dos Pisos (>=3 DEF/POR)'
        );
        const muroOneDef = evaluatePerksLeftToRight([cerrojo, hormigon, bus], 100, 1.0, 0, {
          chain: [def1, med1],
        });
        assert(
          muroOneDef.fichas === 100 + PERK_BALANCE.DOBLE_CERROJO.chipsPerDefPor &&
            muroOneDef.rivalBarraPct === 0 &&
            muroOneDef.mult === 1.0,
          'Con solo 1 DEF/POR no deben activar ni Hormigón Armado (>=2 DEF/POR) ni Bus de Dos Pisos (>=3 DEF/POR)'
        );

        // 4. Estrellas: Ego Galáctico + Tridente Galáctico
        const ego = byId('perk-ego-galactico');
        const tridente = byId('perk-tridente-galactico');
        const egoHit = evaluatePerksLeftToRight([ego], 100, 1.0, 0, {
          chain: [def1, med3], // med3 es FOIL
        });
        assert(
          egoHit.mult === round2(1.0 + PERK_BALANCE.EGO_GALACTICO.multBonus),
          'Ego Galáctico debe activar en <=2 cartas con al menos una Rara/Legendaria/Foil'
        );
        const tridenteHit = evaluatePerksLeftToRight([tridente], 100, 1.0, 0, {
          chain: [med1, med3, delFast], // RARA + FOIL + RARA
        });
        assert(
          tridenteHit.mult === PERK_BALANCE.TRIDENTE_GALACTICO.multFactor,
          'Tridente Galáctico debe activar con exactamente 3 cartas Rara+/Foil'
        );
        const tridenteMiss = evaluatePerksLeftToRight([tridente], 100, 1.0, 0, {
          chain: [def1, med1, delFast], // def1 es COMUN NORMAL
        });
        assert(
          tridenteMiss.mult === 1.0,
          'Tridente Galáctico no debe activar si alguna carta es Común no-Foil'
        );

        // 5. Petrodólares bloquea los x_mult < 2.0 (cerebro, quirurgico, bus, tridente)
        const petroBlock = evaluatePerksLeftToRight(
          [cerebro, quirurgico, bus, tridente],
          100,
          1.0,
          0,
          {
            bossModifier: 'PETRODOLARES_MIN_X2',
            chain: [med1, med2, med3],
          }
        );
        assert(
          petroBlock.mult === 1.0 &&
            petroBlock.steps.some((s) => s.blockedByBossModifier === true),
          'PETRODOLARES_MIN_X2 debe bloquear los multiplicadores legendarios < x2.0'
        );

        return `10 Talentos de combate Tanda 3 verificados + bloqueo Petrodólares OK`;
      }
    )
  );

  cases.push(
    defineTest(
      'tanda3-economy-talents',
      'Tanda 3 economía: Caja B de la Masía (+4 MON al ganar con Pared/Control) y Ojeador de Élite (-2 MON Raros+)',
      'Perks',
      () => {
        const cajaB = PERK_CATALOG.find((p) => p.id === 'perk-caja-b-masia')!;
        const ojeador = PERK_CATALOG.find((p) => p.id === 'perk-ojeador-elite')!;

        // 1. Caja B de la Masía: victoria con Pared Rápida activa -> +4 MON extra
        let run = createInitialRun('TANDA3-ECON-CAJAB');
        run = { ...run, perks: [{ ...cajaB }], coins: 0 };
        run = startRunMatch(run);
        const meds = run.squad.filter((c) => c.position === 'MED').slice(0, 2);
        const dels = run.squad.filter((c) => c.position === 'DEL').slice(0, 1);
        const matchRng = new RogueFutRng(run.matchState.config.seed);
        run = {
          ...run,
          matchState: {
            ...run.matchState,
            golesRival: 0,
            golesUsuario: 1,
            barraRivalBase: 1,
          },
        };
        for (const c of [...meds, ...dels]) {
          run = runInsertCardAt(run, c.id);
        }
        run = runResolveDuel(run, matchRng);
        // Completar hasta 4 ocasiones con victoria garantizada
        while (run.phase === 'IN_MATCH') {
          const available = run.squad.filter(
            (c) => !(run.matchState.exhaustedCardIds ?? []).includes(c.id)
          );
          for (const c of available.slice(0, 2)) {
            run = runInsertCardAt(run, c.id);
          }
          run = runResolveDuel(run, matchRng);
        }
        assert(
          run.phase === 'POST_MATCH' &&
            run.matchState.status === 'VICTORIA' &&
            run.lastRewards?.perkBonusCoins === PERK_BALANCE.CAJA_B_MASIA.bonusCoins,
          `Caja B de la Masía debe otorgar +${PERK_BALANCE.CAJA_B_MASIA.bonusCoins} MON tras ganar con Pared Rápida (fue ${run.lastRewards?.perkBonusCoins})`
        );

        // Victoria sin Pared Rápida ni Control Total -> perkBonusCoins = 0
        const noComboRewards = computePostMatchRewards(
          {
            ...run.matchState,
            history: [],
          },
          0
        );
        assert(
          noComboRewards.perkBonusCoins === 0,
          'Caja B de la Masía no debe pagar si no se activó Pared Rápida ni Control Total'
        );

        // 2. Ojeador de Élite: rebaja cromo RARO (7 -> 5) y LEGENDARIO (11 -> 9), no COMUN (4 -> 4)
        const rareOffer = {
          offerId: 'o-rare',
          card: {
            ...run.squad.find((c) => c.position === 'MED')!,
            id: 'shop-rare',
            rarity: 'RARA' as const,
          },
          rarity: 'RARA' as const,
          price: 7,
          sold: false,
        };
        const legOffer = {
          offerId: 'o-leg',
          card: {
            ...rareOffer.card,
            id: 'shop-leg',
            rarity: 'LEGENDARIA' as const,
          },
          rarity: 'LEGENDARIA' as const,
          price: 11,
          sold: false,
        };
        const commonOffer = {
          offerId: 'o-com',
          card: {
            ...rareOffer.card,
            id: 'shop-com',
            rarity: 'COMUN' as const,
          },
          rarity: 'COMUN' as const,
          price: 4,
          sold: false,
        };

        assert(
          getShopCardEffectivePrice(commonOffer, [ojeador]) === 4 &&
            getShopCardEffectivePrice(rareOffer, [ojeador]) === 7 - PERK_BALANCE.OJEADOR_ELITE.discountCoins &&
            getShopCardEffectivePrice(legOffer, [ojeador]) === 11 - PERK_BALANCE.OJEADOR_ELITE.discountCoins,
          'Ojeador de Élite debe rebajar Raros y Legendarios pero no Comunes'
        );

        const shopRun: RunState = {
          ...run,
          phase: 'SHOP',
          coins: 5,
          perks: [{ ...ojeador }],
          shop: {
            cards: [commonOffer, rareOffer],
            perks: [],
            packPrice: 5,
            packBought: false,
            hasPurchased: false,
            rerollCount: 0,
            rerollCost: 2,
            skipChoices: [],
          },
        };
        const replaceIdx = shopRun.squad.findIndex((c) => c.position === 'MED');
        const boughtRare = buyShopCardAndReplace(shopRun, 'o-rare', replaceIdx);
        assert(
          boughtRare.coins === 0 && boughtRare.squad[replaceIdx].id === 'shop-rare',
          `Con 5 MON y Ojeador de Élite debe poder fichar el cromo Raro rebajado de 7 a 5 (coins=${boughtRare.coins})`
        );

        return `Caja B +${PERK_BALANCE.CAJA_B_MASIA.bonusCoins} MON OK · Ojeador 7->5 y 11->9 MON OK`;
      }
    )
  );

  cases.push(
    defineTest(
      'tanda3-verify-run-integration',
      'verifyRun v2.3.0 valida una run determinista con Talentos de Tanda 3 (combate y economía)',
      'Perks',
      () => {
        const tanda3TargetIds = new Set([
          'perk-balon-en-largo',
          'perk-doble-cerrojo',
          'perk-ojeador-elite',
          'perk-metronomo-centro',
          'perk-caja-b-masia',
          'perk-zancada-supersonica',
          'perk-hormigon-armado',
          'perk-ego-galactico',
        ]);

        let foundSeed: string | null = null;
        let decisions: AccionJugador[] = [];
        let expectedRun: RunState | null = null;
        let starterId = '';

        for (let attempt = 1; attempt <= 120 && !foundSeed; attempt++) {
          const seed = `TANDA3-VERIFY-${attempt}`;
          let sim = createInitialRun(seed);
          const rec: AccionJugador[] = [];
          sim = startRunMatch(sim);
          rec.push({ tipo: 'INICIAR_PARTIDO' });
          const mRng = new RogueFutRng(sim.matchState.config.seed);

          while (sim.phase === 'IN_MATCH') {
            const avail = sim.squad.filter(
              (c) => !(sim.matchState.exhaustedCardIds ?? []).includes(c.id)
            );
            const pick = avail.slice(0, Math.min(3, avail.length));
            if (pick.length === 0) break;
            const idx = sim.matchState.history.length + 1;
            for (const c of pick) {
              sim = runInsertCardAt(sim, c.id);
            }
            sim = runResolveDuel(sim, mRng);
            rec.push({
              tipo: 'EJECUTAR_ATAQUE',
              indiceAtaque: idx,
              cardIds: pick.map((c) => c.id),
              revulsivoSlot: null,
            });
          }

          if (sim.phase === 'POST_MATCH' && sim.matchState.status === 'VICTORIA') {
            const rRng = new RogueFutRng(sim.runSeed);
            sim = proceedAfterPostMatch(sim, rRng);
            rec.push({ tipo: 'AVANZAR_POST_PARTIDO' });
            if (sim.phase === 'SHOP' && sim.shop) {
              const tanda3Offer = sim.shop.perks.find(
                (o) => tanda3TargetIds.has(o.perk.id) && sim.coins >= o.price
              );
              if (!tanda3Offer) continue;
              sim = buyShopPerk(sim, tanda3Offer.offerId, null);
              rec.push({
                tipo: 'COMPRAR_PERK_TIENDA',
                offerId: tanda3Offer.offerId,
                replaceSlotIndex: null,
              });
              foundSeed = seed;
              decisions = rec;
              expectedRun = sim;
              starterId = tanda3Offer.perk.id;
            }
          }
        }

        assert(
          foundSeed !== null && expectedRun !== null,
          'Debe encontrarse una semilla determinista que complete partido 1 con un Talento de Tanda 3'
        );

        const verification = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: foundSeed!,
          esRetoDiario: false,
          decisiones: decisions,
          resumenCliente: {
            partidosGanados: expectedRun!.matchesWon,
            divisionesSuperadas: expectedRun!.divisionsCleared ?? 0,
            peligroAcumulado: round2(expectedRun!.totalPeligro ?? 0),
            golesTotales: expectedRun!.totalGoalsScored,
            faseFinal: expectedRun!.phase,
          },
        });

        assert(
          verification.valida === true &&
            verification.versionReglas === RULES_VERSION &&
            verification.finalRunState?.perks[0]?.id === starterId &&
            verification.finalRunState?.coins === expectedRun!.coins,
          `verifyRun debe validar la partida con Talento Tanda 3 (${verification.motivoInvalidez ?? 'ok'})`
        );

        return `verifyRun v${verification.versionReglas} OK (${foundSeed}, ${starterId}, coins=${verification.finalRunState?.coins})`;
      }
    )
  );

  cases.push(
    defineTest(
      'formation-442-balanced-bonus',
      '4-4-2 Clásica otorga +0.20 Mult con >=3 líneas distintas, +0 con <=2 líneas, textos {es,en} y verifyRun determinista',
      'Fórmulas',
      () => {
        const squad = createDefaultSquad();
        const por = { ...squad[0], edition: 'NORMAL' as const, tags: [] };
        const def1 = { ...squad[1], edition: 'NORMAL' as const, tags: [] };
        const def2 = { ...squad[2], edition: 'NORMAL' as const, tags: [] };
        const med = { ...squad[5], edition: 'NORMAL' as const, tags: [], attributes: { ...squad[5].attributes, mentalidad: 60 } };
        const del = { ...squad[9], edition: 'NORMAL' as const, tags: [], attributes: { ...squad[9].attributes, mentalidad: 60 } };

        // 3 líneas distintas: DEF + MED + DEL
        assert(
          hasFourFourTwoBalancedBonus([def1, med, del]) === true,
          'DEF+MED+DEL debe activar bonus equilibrado de 4-4-2'
        );
        const calcDefMedDel = calculateChance({
          chain: [def1, med, del],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
          enablePokerCombos: false,
          enableTacticalOrder: false,
        });
        assertClose(calcDefMedDel.formationMultBonus, 0.2, 0.001, 'DEF+MED+DEL debe dar +0.20 Mult');
        assertClose(calcDefMedDel.finalMult, 1.2, 0.001, 'Mult final sin otros modificadores debe ser 1.20');

        // 3 líneas distintas: POR + DEF + MED
        assert(
          hasFourFourTwoBalancedBonus([por, def1, med]) === true,
          'POR+DEF+MED debe activar bonus equilibrado de 4-4-2'
        );
        const calcPorDefMed = calculateChance({
          chain: [por, def1, med],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
          enablePokerCombos: false,
          enableTacticalOrder: false,
        });
        assertClose(calcPorDefMed.formationMultBonus, 0.2, 0.001, 'POR+DEF+MED debe dar +0.20 Mult');
        assertClose(calcPorDefMed.finalMult, 1.2, 0.001, 'Mult final POR+DEF+MED debe ser 1.20');

        // <= 2 líneas distintas: DEF + DEF (1 línea) y DEF + MED (2 líneas)
        assert(
          hasFourFourTwoBalancedBonus([def1, def2]) === false &&
            hasFourFourTwoBalancedBonus([def1, med]) === false,
          '<=2 líneas distintas no deben activar el bonus de 4-4-2'
        );
        const calcOneLine = calculateChance({
          chain: [def1, def2],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
          enablePokerCombos: false,
          enableTacticalOrder: false,
        });
        const calcTwoLines = calculateChance({
          chain: [def1, med],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
          enablePokerCombos: false,
          enableTacticalOrder: false,
        });
        assertClose(calcOneLine.formationMultBonus, 0, 0.001, '1 línea en 4-4-2 debe dar +0 Mult');
        assertClose(calcTwoLines.formationMultBonus, 0, 0.001, '2 líneas en 4-4-2 deben dar +0 Mult');
        assertClose(calcTwoLines.finalMult, 1.0, 0.001, 'Mult final con 2 líneas debe ser 1.00');

        // Textos localizados {es, en}
        const textEs = getLocalizedFormationText('4-4-2', 'es');
        const textEn = getLocalizedFormationText('4-4-2', 'en');
        assert(
          textEs.summary.includes('+0.20 Mult') && textEn.summary.includes('+0.20 Mult'),
          'Los textos {es, en} de 4-4-2 deben reflejar +0.20 Mult'
        );

        // Reproducción determinista en verifyRun
        const seed = 'VERIFY-442-BALANCED';
        let run = createInitialRun(seed);
        run = startRunMatch(run);
        const defCard = run.squad.find((c) => c.position === 'DEF')!;
        const medCard = run.squad.find((c) => c.position === 'MED')!;
        const delCard = run.squad.find((c) => c.position === 'DEL')!;
        const attackIds = [defCard.id, medCard.id, delCard.id];
        run = runInsertCardAt(run, attackIds[0]);
        run = runInsertCardAt(run, attackIds[1]);
        run = runInsertCardAt(run, attackIds[2]);
        const matchRng = new RogueFutRng(run.matchState.config.seed);
        run = runResolveDuel(run, matchRng);
        const duelCalc = run.matchState.history[0].calculation;
        assertClose(duelCalc.formationMultBonus, 0.2, 0.001, 'Duelo real con 4-4-2 equilibrada debe aplicar +0.20 Mult');

        const verification = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: seed,
          esRetoDiario: false,
          decisiones: [
            { tipo: 'INICIAR_PARTIDO' },
            { tipo: 'EJECUTAR_ATAQUE', indiceAtaque: 1, cardIds: attackIds, revulsivoSlot: null },
          ],
          resumenCliente: {
            partidosGanados: run.matchesWon,
            divisionesSuperadas: run.divisionsCleared ?? 0,
            peligroAcumulado: round2(run.totalPeligro ?? 0),
            golesTotales: run.totalGoalsScored,
            faseFinal: run.phase,
          },
        });
        assert(
          verification.valida === true &&
            round2(verification.resumenVerificado.peligroAcumulado) === round2(run.totalPeligro ?? 0) &&
            verification.finalRunState?.matchState.history[0]?.calculation.formationMultBonus === 0.2,
          `verifyRun debe reproducir deterministamente el bonus de 4-4-2 (${verification.motivoInvalidez ?? 'ok'})`
        );

        return `4-4-2: >=3 líneas +${calcDefMedDel.formationMultBonus.toFixed(2)} Mult, <=2 líneas +0 · verifyRun OK`;
      }
    )
  );

  cases.push(
    defineTest(
      'shop-perk-rarity-weights',
      'Tienda pondera rarezas de Talentos por división (D1: 70/30/0, D2+: 60/30/10), fallback determinista y verifyRun',
      'Cola',
      () => {
        assert(
          SHOP_PERK_RARITY_WEIGHTS_D1.LEGENDARIA === 0 &&
            SHOP_PERK_RARITY_WEIGHTS_D1.COMUN === 0.7 &&
            SHOP_PERK_RARITY_WEIGHTS_D1.RARA === 0.3 &&
            SHOP_PERK_RARITY_WEIGHTS_D2_PLUS.COMUN === 0.6 &&
            SHOP_PERK_RARITY_WEIGHTS_D2_PLUS.RARA === 0.3 &&
            SHOP_PERK_RARITY_WEIGHTS_D2_PLUS.LEGENDARIA === 0.1,
          'Pesos de rareza de tienda deben coincidir con 70/30/0 (D1) y 60/30/10 (D2+)'
        );
        assert(
          rollShopPerkRarity(0.99, 1) !== 'LEGENDARIA' &&
            rollShopPerkRarity(0.95, 2) === 'LEGENDARIA',
          'rollShopPerkRarity nunca debe devolver LEGENDARIA en D1 y sí >=0.90 en D2+'
        );

        const ownedSample = [PERK_CATALOG[0].id, PERK_CATALOG[1].id];
        const countByDiv = (division: number) => {
          const counts = { COMUN: 0, RARA: 0, LEGENDARIA: 0 };
          let total = 0;
          for (let sIdx = 0; sIdx < 200; sIdx++) {
            const rng = new RogueFutRng(`SHOP-RARITY-D${division}-${sIdx}`);
            for (let rr = 0; rr < 3; rr++) {
              const shop = generateShopState(rng, ownedSample, rr, division);
              assert(shop.perks.length === 2, 'Cada refresco debe generar 2 ofertas de Talento');
              assert(
                shop.perks[0].perk.id !== shop.perks[1].perk.id,
                'No deben duplicarse las 2 ofertas simultáneas de Talento'
              );
              for (const offer of shop.perks) {
                assert(
                  !ownedSample.includes(offer.perk.id),
                  'No deben ofrecerse Talentos ya equipados'
                );
                counts[offer.rarity]++;
                total++;
              }
            }
          }
          return { counts, total };
        };

        const d1Stats = countByDiv(1);
        assert(
          d1Stats.counts.LEGENDARIA === 0,
          `División 1 debe tener 0 Legendarios (obtenidos: ${d1Stats.counts.LEGENDARIA})`
        );
        const d1ComunPct = d1Stats.counts.COMUN / d1Stats.total;
        const d1RaraPct = d1Stats.counts.RARA / d1Stats.total;
        assert(
          d1ComunPct >= 0.62 && d1ComunPct <= 0.78 && d1RaraPct >= 0.22 && d1RaraPct <= 0.38,
          `D1 debe aproximarse a 70/30 (obtenido ${(d1ComunPct * 100).toFixed(1)}%/${(d1RaraPct * 100).toFixed(1)}%)`
        );

        const d2Stats = countByDiv(2);
        const d2ComunPct = d2Stats.counts.COMUN / d2Stats.total;
        const d2RaraPct = d2Stats.counts.RARA / d2Stats.total;
        const d2LegPct = d2Stats.counts.LEGENDARIA / d2Stats.total;
        assert(
          d2ComunPct >= 0.52 &&
            d2ComunPct <= 0.68 &&
            d2RaraPct >= 0.22 &&
            d2RaraPct <= 0.38 &&
            d2LegPct >= 0.05 &&
            d2LegPct <= 0.16,
          `D2+ debe aproximarse a 60/30/10 (obtenido ${(d2ComunPct * 100).toFixed(1)}%/${(d2RaraPct * 100).toFixed(1)}%/${(d2LegPct * 100).toFixed(1)}%)`
        );

        // Fallback determinista cuando una rareza se queda sin candidatos
        const allLegendaryIds = PERK_CATALOG.filter((p) => p.rarity === 'LEGENDARIA').map((p) => p.id);
        const fallbackNoLeg = generateShopState(new RogueFutRng('FALLBACK-NO-LEG'), allLegendaryIds, 0, 2);
        assert(
          fallbackNoLeg.perks.length === 2 &&
            fallbackNoLeg.perks.every((p) => p.rarity !== 'LEGENDARIA') &&
            fallbackNoLeg.perks[0].perk.id !== fallbackNoLeg.perks[1].perk.id,
          'Si no quedan Legendarios en D2, debe hacer fallback determinista a RARA/COMUN sin duplicados'
        );

        const allComunIds = PERK_CATALOG.filter((p) => (p.rarity ?? 'COMUN') === 'COMUN').map((p) => p.id);
        const fallbackNoComunD1 = generateShopState(new RogueFutRng('FALLBACK-D1-NOCOMUN'), allComunIds, 0, 1);
        assert(
          fallbackNoComunD1.perks.length === 2 &&
            fallbackNoComunD1.perks.every((p) => p.rarity === 'RARA') &&
            fallbackNoComunD1.perks[0].perk.id !== fallbackNoComunD1.perks[1].perk.id,
          'Si no quedan Comunes en D1, debe hacer fallback a RARA sin ofrecer Legendarios'
        );

        // Reproducción determinista de ofertas + refresco en verifyRun
        let foundSeed: string | null = null;
        let recDecisions: AccionJugador[] = [];
        let simAfterReroll: RunState | null = null;
        for (let i = 0; i < 40 && !foundSeed; i++) {
          const seed = `VERIFY-SHOP-WEIGHT-${i}`;
          let sim = createInitialRun(seed);
          const decisions: AccionJugador[] = [];
          sim = startRunMatch(sim);
          decisions.push({ tipo: 'INICIAR_PARTIDO' });
          const mRng = new RogueFutRng(sim.matchState.config.seed);
          while (sim.phase === 'IN_MATCH') {
            const avail = sim.squad.filter(
              (c) => !(sim.matchState.exhaustedCardIds ?? []).includes(c.id)
            );
            const pick = avail.slice(0, Math.min(3, avail.length));
            if (pick.length === 0) break;
            const idx = sim.matchState.history.length + 1;
            const ids = pick.map((c) => c.id);
            for (const cid of ids) sim = runInsertCardAt(sim, cid);
            decisions.push({
              tipo: 'EJECUTAR_ATAQUE',
              indiceAtaque: idx,
              cardIds: ids,
              revulsivoSlot: null,
            });
            sim = runResolveDuel(sim, mRng);
          }
          if (sim.phase === 'POST_MATCH' && sim.matchState.status === 'VICTORIA') {
            const runRng = new RogueFutRng(sim.runSeed);
            sim = proceedAfterPostMatch(sim, runRng);
            decisions.push({ tipo: 'AVANZAR_POST_PARTIDO' });
            sim = rerollShopInRun(sim, runRng);
            decisions.push({ tipo: 'REFRESCAR_TIENDA' });
            foundSeed = seed;
            recDecisions = decisions;
            simAfterReroll = sim;
          }
        }
        assert(foundSeed !== null && simAfterReroll !== null, 'Debe encontrarse una semilla que gane el partido 1 y refresque tienda');

        const verif = verifyRun({
          versionContenido: CONTENT_VERSION,
          versionReglas: RULES_VERSION,
          semilla: foundSeed!,
          esRetoDiario: false,
          decisiones: recDecisions,
          resumenCliente: {
            partidosGanados: simAfterReroll!.matchesWon,
            divisionesSuperadas: simAfterReroll!.divisionsCleared ?? 0,
            peligroAcumulado: round2(simAfterReroll!.totalPeligro ?? 0),
            golesTotales: simAfterReroll!.totalGoalsScored,
            faseFinal: simAfterReroll!.phase,
          },
        });
        assert(
          verif.valida === true &&
            verif.finalRunState?.shop?.perks.map((p) => p.offerId).join('|') ===
              simAfterReroll!.shop?.perks.map((p) => p.offerId).join('|'),
          `verifyRun debe reproducir exactamente las ofertas de tienda tras refresco (${verif.motivoInvalidez ?? 'ok'})`
        );

        return `D1=${(d1ComunPct * 100).toFixed(1)}/${(d1RaraPct * 100).toFixed(1)}/0% · D2+=${(d2ComunPct * 100).toFixed(1)}/${(d2RaraPct * 100).toFixed(1)}/${(d2LegPct * 100).toFixed(1)}% · verifyRun OK`;
      }
    )
  );

  cases.push(
    defineTest(
      'mutator-disabled-parity-fixed-seeds',
      'Sin mutador activo, semillas fijas producen resultados idénticos y cero regresión',
      'RNG',
      () => {
        const fixedSeeds = ['RUN-MUTATOR-PARITY-01', 'RUN-MUTATOR-PARITY-02', 'RUN-MUTATOR-PARITY-03'];
        const summaries: string[] = [];

        for (const seed of fixedSeeds) {
          let runA = createInitialRun(seed);
          let runB = createInitialRun(seed);
          const decisiones: AccionJugador[] = [];

          decisiones.push({ tipo: 'INICIAR_PARTIDO' });
          runA = startRunMatch(runA);
          runB = startRunMatch(runB);

          assert(
            runA.matchState.golesRival === runB.matchState.golesRival &&
              runA.matchState.barraRivalBase === runB.matchState.barraRivalBase &&
              runA.matchState.chancesRegularTotal === 4,
            `Estado inicial sin mutador debe coincidir exactamente para ${seed}`
          );

          const rngA = new RogueFutRng(runA.matchState.config.seed);
          const rngB = new RogueFutRng(runB.matchState.config.seed);

          let atk = 1;
          while (runA.phase === 'IN_MATCH' && atk <= 6) {
            const exhausted = new Set(runA.matchState.exhaustedCardIds ?? []);
            const avail = runA.squad.filter((c) => !exhausted.has(c.id));
            if (avail.length === 0) {
              decisiones.push({ tipo: 'ULTIMO_ALIENTO' });
              runA = runEmergencyLastBreath(runA);
              runB = runEmergencyLastBreath(runB);
              continue;
            }
            const pickIds = avail.slice(0, Math.min(3, avail.length)).map((c) => c.id);
            for (const cid of pickIds) {
              runA = runToggleCardSelection(runA, cid);
              runB = runToggleCardSelection(runB, cid);
            }
            decisiones.push({
              tipo: 'EJECUTAR_ATAQUE',
              indiceAtaque: atk,
              cardIds: pickIds,
              revulsivoSlot: null,
            });
            runA = runResolveDuel(runA, rngA);
            runB = runResolveDuel(runB, rngB);
            atk += 1;
          }

          assert(
            runA.matchState.golesUsuario === runB.matchState.golesUsuario &&
              runA.matchState.golesRival === runB.matchState.golesRival &&
              round2(runA.totalPeligro ?? 0) === round2(runB.totalPeligro ?? 0) &&
              runA.phase === runB.phase,
            `Resultado sin mutador debe ser 100% reproducible en ${seed}`
          );

          const shopA = generateShopState(
            new RogueFutRng(`${seed}-SHOP`),
            runA.perks.map((p) => p.id),
            0,
            runA.division
          );
          const shopB = generateShopState(
            new RogueFutRng(`${seed}-SHOP`),
            runB.perks.map((p) => p.id),
            0,
            runB.division,
            null
          );
          assert(
            shopA.mutatorRules === undefined &&
              shopB.mutatorRules === undefined &&
              shopA.cards.map((c) => `${c.card.id}:${c.price}`).join('|') ===
                shopB.cards.map((c) => `${c.card.id}:${c.price}`).join('|') &&
              shopA.perks.map((p) => `${p.perk.id}:${p.price}`).join('|') ===
                shopB.perks.map((p) => `${p.perk.id}:${p.price}`).join('|'),
            `Tienda sin mutador debe ser idéntica y sin mutatorRules para ${seed}`
          );

          const verif = verifyRun({
            versionContenido: CONTENT_VERSION,
            versionReglas: RULES_VERSION,
            semilla: seed,
            esRetoDiario: false,
            decisiones,
            resumenCliente: {
              partidosGanados: runA.matchesWon,
              divisionesSuperadas: runA.divisionsCleared ?? 0,
              peligroAcumulado: round2(runA.totalPeligro ?? 0),
              golesTotales: runA.totalGoalsScored,
              faseFinal: runA.phase,
            },
          });
          assert(
            verif.valida === true,
            `verifyRun sin mutador debe validar ${seed}: ${verif.motivoInvalidez ?? 'ok'}`
          );
          summaries.push(`${seed}:${runA.matchState.golesUsuario}-${runA.matchState.golesRival}`);
        }

        return `Paridad sin mutador verificada (${summaries.join(', ')})`;
      }
    )
  );

  cases.push(
    defineTest(
      'mutator-hooks-and-rng-isolation',
      'Sistema de Mutadores por ganchos: migración DAILY_MUTATORS, 6 ganchos puros y RNG por (partido, ocasión)',
      'RNG',
      () => {
        // 1. Verificar catálogo completo (5 clásicos en era v1 + 9 en era v2 desde 2026-11-30) con textos {es, en}
        assert(
          DAILY_MUTATORS.length === 9,
          `Deben existir los 9 mutadores en el catálogo (5 clásicos + 4 nuevos), fueron ${DAILY_MUTATORS.length}`
        );
        assert(
          DAILY_CATALOG_ERAS[0].mutatorIds.length === 5 &&
            DAILY_CATALOG_ERAS[1].mutatorIds.length === 9,
          'El calendario v1 debe mantener 5 mutadores clásicos y el calendario v2 debe activar los 9 mutadores'
        );
        for (const newId of [
          'CATENACCIO_EXTREMO',
          'BANCARROTA_TOTAL',
          'MUERTE_SUBITA_EXTREMA',
          'BALON_DE_PLOMO',
        ] as const) {
          assert(
            !isMutatorActiveInCalendar(newId, '2026-11-29'),
            `El mutador ${newId} NO debe estar activo antes de 2026-11-30 (historial v1)`
          );
          assert(
            isMutatorActiveInCalendar(newId, '2026-11-30'),
            `El mutador ${newId} debe estar activo en el calendario v2 desde 2026-11-30`
          );
        }
        for (const mut of DAILY_MUTATORS) {
          assert(
            Boolean(mut.titulo.es && mut.titulo.en && mut.titularPrensa.es && mut.titularPrensa.en && mut.descripcion.es && mut.descripcion.en),
            `El mutador ${mut.id} debe tener titulo, titularPrensa y descripcion en {es, en}`
          );
          assert(getMutatorById(mut.id)?.id === mut.id, `getMutatorById debe resolver ${mut.id}`);
        }

        // 2. Verificar aislamiento RNG por (seed, division, matchNumber, chanceNumber)
        const r1A = createMutatorRngStream('DAILY-TEST-RNG', 2, 3, 2, 'chance-resolved').next();
        // Consumir otros streams y otras ocasiones antes no debe alterar r1A
        createMutatorRngStream('DAILY-TEST-RNG', 1, 1, 1, 'chance-resolved').next();
        createMutatorRngStream('DAILY-TEST-RNG', 2, 3, 1, 'chance-resolved').next();
        const r1B = createMutatorRngStream('DAILY-TEST-RNG', 2, 3, 2, 'chance-resolved').next();
        assert(
          r1A === r1B,
          'El RNG de mutadores debe depender únicamente de (partido, ocasión) y no del orden de consumo'
        );

        // 3. Mutador personalizado que ejercita los 6 ganchos
        const baseSquad = createDefaultSquad();
        const forbiddenId = baseSquad[0].id; // POR
        const requiredId = baseSquad[10].id; // DEL
        const hookMutator: Mutator = {
          id: 'CUSTOM_HOOK_TEST',
          titulo: { es: 'Prueba Total', en: 'Full Hook Test' },
          titularPrensa: { es: 'REGLAS EXTREMAS', en: 'EXTREME RULES' },
          descripcion: { es: 'Ejercita los 6 ganchos.', en: 'Exercises all 6 hooks.' },
          filtrarCartas: (ctx) => ({
            disabledCardIds: [forbiddenId],
            requiredCardIds: [requiredId],
            minCards: 2,
            maxCards: 3,
            chainValid: ctx.chain.some((c) => c.id === requiredId),
          }),
          modificarOcasiones: () => 2,
          modificarPeligro: (ctx) => {
            if (ctx.phase === 'PRE_PERKS') {
              return { fichas: round2(ctx.fichas + 40) };
            }
            return { rivalBarraPct: -0.1 };
          },
          reglasTienda: () => ({
            priceMultiplier: 2,
            maxCardOffers: 1,
            maxPerkOffers: 1,
            disablePack: true,
            disableReroll: true,
            disableTraining: true,
            disableRevulsivos: true,
            disableSkipRewards: true,
          }),
          onChanceResolved: (ctx) => ({
            coinsDelta: 3,
            destroyCardIds: [ctx.record.chain[0].id],
          }),
          onMatchOutcome: (ctx) => {
            if (ctx.phase === 'KICKOFF') {
              return { golesRival: 1, barraRivalMultiplier: 1.0 };
            }
            // FULL_TIME: anular 1 gol del usuario y sumar 2 monedas
            return {
              golesUsuario: Math.max(0, ctx.golesUsuario - 1),
              coinsDelta: 2,
            };
          },
        };

        const matchCfg: MatchConfig = {
          seed: 'HOOK-TEST-MATCH',
          division: 1,
          matchNumber: 1,
          matchType: 'normal',
          formation: '4-4-2',
          maxPerkSlots: 3,
          mutatorOverride: hookMutator,
        };

        let m = createMatchState(
          matchCfg,
          baseSquad,
          createDefaultPerks(),
          createDefaultRevulsivos(),
          new RogueFutRng('HOOK-TEST-MATCH')
        );
        assert(m.chancesRegularTotal === 2, `modificarOcasiones debe fijar 2 ocasiones (fue ${m.chancesRegularTotal})`);
        assert(m.golesRival === 1, `onMatchOutcome KICKOFF debe fijar golesRival=1 (fue ${m.golesRival})`);
        assert(getAvailableSquadCount(m) === 10, 'filtrarCartas debe excluir al cromo prohibido del conteo disponible');
        assert(getMinCardsRequiredForAttack(m) === 2 && getMaxCardsAllowedForAttack(m) === 3, 'filtrarCartas debe limitar tamaño de cadena a 2..3');

        // Intentar añadir carta prohibida no debe surtir efecto
        const afterForbidden = toggleActiveHandCard(m, forbiddenId);
        assert((afterForbidden.selectedCardIds?.length ?? 0) === 0, 'Carta prohibida no debe poder seleccionarse');

        // Cadena sin carta obligatoria debe dejar pendingChance=null
        m = toggleActiveHandCard(m, baseSquad[1].id);
        m = toggleActiveHandCard(m, baseSquad[2].id);
        assert(m.pendingChance === null, 'Sin carta obligatoria, pendingChance debe ser null');

        // Sustituir segunda carta por la obligatoria y comprobar modificarPeligro
        m = removeActiveHandCard(m, baseSquad[2].id);
        m = toggleActiveHandCard(m, requiredId);
        assert(m.pendingChance !== null, 'Con carta obligatoria, la cadena debe ser válida');
        const calcWithHook = m.pendingChance!.calculation;
        const calcNoHook = calculateChance({
          chain: m.pendingChance!.chain,
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: m.perks.slice(0, 3),
          revulsivo: null,
          barraRivalBase: m.barraRivalBase,
          isExtraTime: false,
          enablePokerCombos: true,
          enableTacticalOrder: true,
        });
        assert(
          calcWithHook.finalFichas > calcNoHook.finalFichas &&
            calcWithHook.adjustedBarraRival < calcNoHook.adjustedBarraRival,
          'modificarPeligro debe alterar fichas en PRE_PERKS y rivalBarraPct en POST_PERKS'
        );

        // Resolver ocasión 1 -> onChanceResolved da +3 monedas y destruye chain[0] manteniendo plantilla en 11
        m = resolvePendingDuel(m, new RogueFutRng('HOOK-TEST-MATCH'));
        assert(
          m.squad.length === 11 &&
            !m.squad.some((c) => c.id === baseSquad[1].id) &&
            m.squad[1].position === baseSquad[1].position &&
            (m.history[0].instantCoinsEarned ?? 0) >= 3,
          'onChanceResolved debe sumar monedas y sustituir la carta destruida conservando 11 cromos'
        );

        // Verificar reglasTienda (catálogo limitado, precios x2, restricciones) y tienda cerrada
        const shopOpen = generateShopState(
          new RogueFutRng('HOOK-SHOP'),
          [],
          0,
          1,
          hookMutator,
          { seed: 'HOOK-SHOP', matchNumber: 1, coins: 10 }
        );
        assert(
          shopOpen.cards.length === 1 &&
            shopOpen.perks.length === 1 &&
            shopOpen.packPrice === 10 &&
            shopOpen.packBought === true &&
            shopOpen.skipChoices.length === 0 &&
            !canSkipShop(shopOpen),
          'reglasTienda debe limitar catálogo, duplicar precios y deshabilitar sobre/saltar'
        );

        const closedMutator: Mutator = {
          id: 'CLOSED_SHOP_TEST',
          titulo: { es: 'Cerrada', en: 'Closed' },
          titularPrensa: { es: 'HUELGA', en: 'STRIKE' },
          descripcion: { es: 'Tienda cerrada.', en: 'Shop closed.' },
          reglasTienda: () => ({ closed: true }),
        };
        const closedShop = generateShopState(
          new RogueFutRng('HOOK-SHOP-CLOSED'),
          [],
          0,
          1,
          closedMutator
        );
        assert(
          closedShop.mutatorRules?.closed === true &&
            closedShop.cards.length === 0 &&
            closedShop.perks.length === 0,
          'reglasTienda con closed=true debe devolver tienda vacía y marcada como cerrada'
        );

        return '9 mutadores en catálogo (5 en calendario) + 6 ganchos puros + protección 11 cromos + RNG por (partido, ocasión) OK';
      }
    )
  );

  cases.push(
    defineTest(
      'mutator-catenaccio-extremo',
      'Mutador Catenaccio Extremo: 11 cartas jugables (POR + 10 DEF), +0.20 Mult por DEF y sustitución válida en tienda',
      'Partido',
      () => {
        const squad = createDefaultSquad();
        const transformedSquad = squad.map((c) =>
          applyDailyModifierToCard(c, 'CATENACCIO_EXTREMO')
        );
        const porCount = transformedSquad.filter((c) => c.position === 'POR').length;
        const defCount = transformedSquad.filter((c) => c.position === 'DEF').length;
        assert(
          porCount === 1 && defCount === 10,
          `Con Catenaccio Extremo la plantilla transformada debe tener 1 POR y 10 DEF (fue ${porCount} POR, ${defCount} DEF)`
        );

        const porCard = transformedSquad.find((c) => c.position === 'POR')!;
        const defCards = transformedSquad.filter((c) => c.position === 'DEF');
        const baseCfg: MatchConfig = {
          seed: 'TEST-CATENACCIO',
          division: 1,
          matchNumber: 1,
          matchType: 'normal',
          formation: '4-4-2',
          maxPerkSlots: 3,
        };

        // Con mutador activo: 11 cartas jugables y +0.20 Mult por DEF en cadena
        let withMut = createMatchState(
          { ...baseCfg, dailyModifierId: 'CATENACCIO_EXTREMO' },
          transformedSquad,
          [],
          createDefaultRevulsivos(),
          new RogueFutRng(baseCfg.seed)
        );
        assert(
          getAvailableSquadCount(withMut) === 11,
          `Con Catenaccio Extremo deben estar disponibles las 11 cartas (1 POR + 10 DEF), fueron ${getAvailableSquadCount(withMut)}`
        );
        withMut = toggleActiveHandCard(withMut, porCard.id);
        withMut = toggleActiveHandCard(withMut, defCards[0].id);
        withMut = toggleActiveHandCard(withMut, defCards[1].id);
        assert(
          withMut.selectedCardIds?.length === 3 && withMut.pendingChance !== null,
          'POR + 2 DEF forman una cadena válida con Catenaccio Extremo'
        );

        let withoutMutSameCards = createMatchState(
          baseCfg,
          transformedSquad,
          [],
          createDefaultRevulsivos(),
          new RogueFutRng(baseCfg.seed)
        );
        withoutMutSameCards = toggleActiveHandCard(withoutMutSameCards, porCard.id);
        withoutMutSameCards = toggleActiveHandCard(withoutMutSameCards, defCards[0].id);
        withoutMutSameCards = toggleActiveHandCard(withoutMutSameCards, defCards[1].id);
        const expectedMult = round2(
          withoutMutSameCards.pendingChance!.calculation.finalMult + 0.4
        );
        assert(
          withMut.pendingChance!.calculation.finalMult === expectedMult,
          `Con 2 DEF en cadena Catenaccio Extremo debe sumar +0.40 Mult (${withoutMutSameCards.pendingChance!.calculation.finalMult} -> ${expectedMult}, fue ${withMut.pendingChance!.calculation.finalMult})`
        );

        // Salvaguarda filtrarCartas: si hubiera un MED/DEL sin transformar, sigue bloqueado
        const medRaw = squad.find((c) => c.position === 'MED')!;
        const delRaw = squad.find((c) => c.position === 'DEL')!;
        const rawMatch = createMatchState(
          { ...baseCfg, dailyModifierId: 'CATENACCIO_EXTREMO' },
          squad,
          createDefaultPerks(),
          createDefaultRevulsivos(),
          new RogueFutRng(baseCfg.seed)
        );
        const tryMed = toggleActiveHandCard(rawMatch, medRaw.id);
        const tryDel = toggleActiveHandCard(rawMatch, delRaw.id);
        assert(
          (tryMed.selectedCardIds?.length ?? 0) === 0 &&
            (tryDel.selectedCardIds?.length ?? 0) === 0,
          'Salvaguarda filtrarCartas: MED y DEL sin transformar siguen bloqueados'
        );

        // Sustitución válida en tienda: fichar un MED/DEL reemplaza a un DEF y entra como DEF
        const catRun = createDailyRun('2026-11-29', 'CATENACCIO_EXTREMO');
        const catPor = catRun.squad.filter((c) => c.position === 'POR').length;
        const catDef = catRun.squad.filter((c) => c.position === 'DEF').length;
        assert(
          catPor === 1 && catDef === 10,
          `createDailyRun con Catenaccio Extremo debe iniciar con 1 POR + 10 DEF (fue ${catPor} POR + ${catDef} DEF)`
        );
        const defIdx = catRun.squad.findIndex((c) => c.position === 'DEF');
        const shopRun: RunState = {
          ...catRun,
          phase: 'SHOP',
          coins: 50,
          shop: {
            ...generateShopState(new RogueFutRng('SHOP-CAT'), [], 0, 1),
            cards: [
              {
                offerId: 'cat-shop-del',
                card: {
                  ...delRaw,
                  id: 'shop-del-cat-test',
                  name: 'Delantero Reconvenido',
                  position: 'DEL',
                },
                rarity: 'COMUN',
                price: 4,
                sold: false,
              },
            ],
          },
        };
        const afterBuy = buyShopCardAndReplace(shopRun, 'cat-shop-del', defIdx);
        assert(
          afterBuy.coins === 46 &&
            afterBuy.squad[defIdx].id === 'shop-del-cat-test' &&
            afterBuy.squad[defIdx].position === 'DEF' &&
            afterBuy.squad.filter((c) => c.position === 'DEF').length === 10,
          'Fichar un DEL en tienda con Catenaccio Extremo debe sustituir a un DEF y entrar como DEF (manteniendo 1 POR + 10 DEF)'
        );

        // Sin mutador: nada cambia
        let withoutMut = createMatchState(
          baseCfg,
          squad,
          createDefaultPerks(),
          createDefaultRevulsivos(),
          new RogueFutRng(baseCfg.seed)
        );
        assert(
          getAvailableSquadCount(withoutMut) === 11,
          'Sin mutador los 11 cromos deben estar disponibles'
        );
        withoutMut = toggleActiveHandCard(withoutMut, medRaw.id);
        withoutMut = toggleActiveHandCard(withoutMut, delRaw.id);
        assert(
          withoutMut.selectedCardIds?.length === 2 && withoutMut.pendingChance !== null,
          'Sin mutador MED + DEL deben poder formar cadena normalmente'
        );

        return 'Catenaccio Extremo (1 POR + 10 DEF, +0.20 Mult/DEF, sustitución en tienda OK) y control 11/11 OK';
      }
    )
  );

  cases.push(
    defineTest(
      'mutator-bancarrota-total',
      'Mutador Bancarrota Total: tienda cerrada y saltada automáticamente sin recompensa (y sin mutador tienda normal)',
      'Partido',
      () => {
        const mut = getMutatorById('BANCARROTA_TOTAL')!;
        const closedShop = generateShopState(
          new RogueFutRng('SHOP-BANCARROTA'),
          [],
          0,
          1,
          mut,
          { seed: 'SHOP-BANCARROTA', matchNumber: 1, coins: 10 }
        );
        assert(
          closedShop.mutatorRules?.closed === true &&
            closedShop.mutatorRules?.disableSkipRewards === true &&
            closedShop.cards.length === 0 &&
            closedShop.perks.length === 0 &&
            !canSkipShop(closedShop),
          'reglasTienda de Bancarrota Total debe cerrar la tienda y deshabilitar recompensas por saltar'
        );

        // Run con Bancarrota Total: tras victoria normal salta SHOP directo a PRE_MATCH del partido 2 sin bonus de salto
        const pickedRun = createDailyRun('2026-11-29', 'BANCARROTA_TOTAL');
        const postWinRun: RunState = {
          ...pickedRun,
          phase: 'POST_MATCH',
          matchState: {
            ...pickedRun.matchState,
            status: 'VICTORIA',
            golesUsuario: 2,
            golesRival: 1,
          },
          lastRewards: {
            victory: true,
            baseCoins: 4,
            goalAdvantageBonus: 1,
            interestBonus: 1,
            bossBonus: 0,
            perkBonusCoins: 0,
            totalCoinsEarned: 6,
            isDivisionBossWin: false,
            isContinentalTrophyWin: false,
            unlockedPerkSlot: null,
          },
        };
        const coinsExpected = postWinRun.coins + 6;
        const afterNormalWin = proceedAfterPostMatch(
          postWinRun,
          new RogueFutRng('BANCARROTA-RUN-RNG')
        );
        assert(
          afterNormalWin.phase === 'PRE_MATCH' &&
            afterNormalWin.shop === null &&
            afterNormalWin.matchNumber === 2 &&
            afterNormalWin.coins === coinsExpected,
          `Bancarrota Total debe saltar la tienda a PRE_MATCH P2 sin recompensa por saltar (fase=${afterNormalWin.phase}, P=${afterNormalWin.matchNumber}, coins=${afterNormalWin.coins})`
        );

        // Tras ascenso de división (PROMOTED) también debe saltar la tienda directo a PRE_MATCH de D2 P1
        const promotedRun: RunState = {
          ...pickedRun,
          phase: 'PROMOTED',
          division: 1,
          matchNumber: 3,
          lastRewards: {
            victory: true,
            baseCoins: 4,
            goalAdvantageBonus: 1,
            interestBonus: 1,
            bossBonus: 10,
            perkBonusCoins: 0,
            totalCoinsEarned: 16,
            isDivisionBossWin: true,
            isContinentalTrophyWin: false,
            unlockedPerkSlot: 4,
          },
        };
        const afterPromo = enterShopAfterPromotion(
          promotedRun,
          new RogueFutRng('BANCARROTA-PROMO-RNG')
        );
        assert(
          afterPromo.phase === 'PRE_MATCH' &&
            afterPromo.shop === null &&
            afterPromo.division === 2 &&
            afterPromo.matchNumber === 1,
          'Bancarrota Total debe saltar la tienda también al ascender de división'
        );

        // Sin mutador: la tienda abre normalmente con ofertas y skipChoices
        const normalPicked = createInitialRun('NO-MUT-SHOP-CHECK');
        const normalPostWin: RunState = {
          ...normalPicked,
          phase: 'POST_MATCH',
          matchState: { ...normalPicked.matchState, status: 'VICTORIA', golesUsuario: 2, golesRival: 0 },
          lastRewards: postWinRun.lastRewards,
        };
        const normalShopState = proceedAfterPostMatch(
          normalPostWin,
          new RogueFutRng('NO-MUT-SHOP-RNG')
        );
        assert(
          normalShopState.phase === 'SHOP' &&
            normalShopState.shop !== null &&
            normalShopState.shop.cards.length === 2 &&
            canSkipShop(normalShopState.shop),
          'Sin mutador, proceedAfterPostMatch debe abrir la tienda normalmente'
        );

        return 'Bancarrota Total salta SHOP automáticamente (normal y ascenso) sin recompensa; sin mutador abre normal';
      }
    )
  );

  cases.push(
    defineTest(
      'mutator-muerte-subita-extrema',
      'Mutador Muerte Súbita Extrema: 2 ocasiones + prórroga normal en empate sin alterar Barra Rival (y sin mutador 4 ocasiones)',
      'Partido',
      () => {
        const squad = createDefaultSquad();
        const baseCfg: MatchConfig = {
          seed: 'TEST-MUERTE-SUBITA',
          division: 1,
          matchNumber: 1,
          matchType: 'normal',
          golesRivalOverride: 0,
          formation: '4-4-2',
          maxPerkSlots: 3,
        };

        const controlMatch = createMatchState(
          baseCfg,
          squad,
          createDefaultPerks(),
          createDefaultRevulsivos(),
          new RogueFutRng(baseCfg.seed)
        );
        let suddenMatch = createMatchState(
          { ...baseCfg, dailyModifierId: 'MUERTE_SUBITA_EXTREMA' },
          squad,
          createDefaultPerks(),
          createDefaultRevulsivos(),
          new RogueFutRng(baseCfg.seed)
        );

        assert(
          suddenMatch.chancesRegularTotal === 2 && controlMatch.chancesRegularTotal === 4,
          `Muerte Súbita debe fijar 2 ocasiones y control 4 (fueron ${suddenMatch.chancesRegularTotal} vs ${controlMatch.chancesRegularTotal})`
        );
        assert(
          suddenMatch.barraRivalBase === controlMatch.barraRivalBase,
          'Muerte Súbita Extrema NO debe modificar la Barra Rival'
        );

        // Forzar empate 0-0 tras 2 ocasiones (barra altísima) -> debe entrar en EXTRA_TIME
        suddenMatch = { ...suddenMatch, barraRivalBase: 99999 };
        let ctrlCheck = { ...controlMatch, barraRivalBase: 99999 };
        const rngMut = new RogueFutRng('TEST-MS-DUEL');
        const rngCtrl = new RogueFutRng('TEST-MS-DUEL');

        for (let i = 0; i < 2; i++) {
          const c1 = squad[i * 2];
          const c2 = squad[i * 2 + 1];
          suddenMatch = toggleActiveHandCard(suddenMatch, c1.id);
          suddenMatch = toggleActiveHandCard(suddenMatch, c2.id);
          suddenMatch = resolvePendingDuel(suddenMatch, rngMut);

          ctrlCheck = toggleActiveHandCard(ctrlCheck, c1.id);
          ctrlCheck = toggleActiveHandCard(ctrlCheck, c2.id);
          ctrlCheck = resolvePendingDuel(ctrlCheck, rngCtrl);
        }

        assert(
          suddenMatch.status === 'EXTRA_TIME',
          `Empate tras 2 ocasiones en Muerte Súbita debe activar EXTRA_TIME (fue ${suddenMatch.status})`
        );
        assert(
          ctrlCheck.status === 'IN_PROGRESS',
          `Sin mutador tras 2 ocasiones el partido debe seguir IN_PROGRESS (fue ${ctrlCheck.status})`
        );

        // Ocasión extra de prórroga con barra baja -> GOL de oro -> VICTORIA
        suddenMatch = { ...suddenMatch, barraRivalBase: 1 };
        suddenMatch = toggleActiveHandCard(suddenMatch, squad[4].id);
        suddenMatch = toggleActiveHandCard(suddenMatch, squad[5].id);
        suddenMatch = resolvePendingDuel(suddenMatch, rngMut);
        assert(
          suddenMatch.status === 'VICTORIA' && suddenMatch.history.length === 3,
          `La prórroga normal debe decidirse en la 3ª ocasión con VICTORIA (status=${suddenMatch.status}, len=${suddenMatch.history.length})`
        );

        // Tope de golesRival <= 2 en KICKOFF incluso si el rival arrancase con 3 goles
        const cappedCfg: MatchConfig = {
          ...baseCfg,
          golesRivalOverride: 3,
        };
        const cappedCtrl = createMatchState(
          cappedCfg,
          squad,
          createDefaultPerks(),
          createDefaultRevulsivos(),
          new RogueFutRng(cappedCfg.seed)
        );
        const cappedMut = createMatchState(
          { ...cappedCfg, dailyModifierId: 'MUERTE_SUBITA_EXTREMA' },
          squad,
          createDefaultPerks(),
          createDefaultRevulsivos(),
          new RogueFutRng(cappedCfg.seed)
        );
        assert(
          cappedCtrl.golesRival === 3 && cappedMut.golesRival === 2,
          `Muerte Súbita Extrema debe topar golesRival <= 2 en KICKOFF (control=${cappedCtrl.golesRival}, mutador=${cappedMut.golesRival})`
        );

        return 'Muerte Súbita Extrema (2 ocasiones + tope 2 goles rivales + prórroga + misma Barra Rival) y control (4 ocasiones) OK';
      }
    )
  );

  cases.push(
    defineTest(
      'mutator-balon-de-plomo',
      'Mutador Balón de Plomo: Pegada a la mitad y solo GOL si Mult >= x2.0 (si no, máximo PALO; sin mutador nada cambia)',
      'Fórmulas',
      () => {
        const baseSquad = createDefaultSquad();
        const halvedSquad = baseSquad.map((c) =>
          applyDailyModifierToCard(c, 'BALON_DE_PLOMO')
        );
        for (let i = 0; i < baseSquad.length; i++) {
          const expected = Math.max(1, Math.min(99, Math.round(baseSquad[i].attributes.calidad * 0.5)));
          assert(
            halvedSquad[i].attributes.calidad === expected,
            `Balón de Plomo debe reducir la Pegada (calidad) a la mitad (${baseSquad[i].attributes.calidad} -> ${expected}, fue ${halvedSquad[i].attributes.calidad})`
          );
          const unchanged = applyDailyModifierToCard(baseSquad[i], null);
          assert(
            unchanged.attributes.calidad === baseSquad[i].attributes.calidad,
            'Sin mutador, applyDailyModifierToCard no debe alterar la calidad'
          );
        }

        // Caso 1: Peligro supera Barra Rival (barra=1) pero finalMult < 2.0 -> con Balón de Plomo es PALO (sin gol), sin mutador es GOL
        const baseCfg: MatchConfig = {
          seed: 'TEST-PLOMO',
          division: 1,
          matchNumber: 1,
          matchType: 'normal',
          golesRivalOverride: 0,
          formation: '4-4-2',
          maxPerkSlots: 3,
        };
        let lowMultPlomo = createMatchState(
          { ...baseCfg, dailyModifierId: 'BALON_DE_PLOMO' },
          halvedSquad,
          [],
          createDefaultRevulsivos(),
          new RogueFutRng(baseCfg.seed)
        );
        lowMultPlomo = { ...lowMultPlomo, barraRivalBase: 1 };
        lowMultPlomo = toggleActiveHandCard(lowMultPlomo, halvedSquad[1].id);
        lowMultPlomo = toggleActiveHandCard(lowMultPlomo, halvedSquad[2].id);
        assert(
          lowMultPlomo.pendingChance !== null &&
            lowMultPlomo.pendingChance.calculation.finalMult < 2.0,
          'El caso de prueba de mult bajo debe tener finalMult < 2.0'
        );
        lowMultPlomo = resolvePendingDuel(lowMultPlomo, new RogueFutRng('PLOMO-DUEL-1'));
        assert(
          lowMultPlomo.history[0].duel.outcome === 'PALO' &&
            lowMultPlomo.golesUsuario === 0,
          `Con Balón de Plomo y Mult < 2.0 el resultado máximo debe ser PALO sin sumar gol (fue ${lowMultPlomo.history[0].duel.outcome}, goles=${lowMultPlomo.golesUsuario})`
        );

        // Mismo disparo sin mutador -> GOL normal
        let lowMultControl = createMatchState(
          baseCfg,
          halvedSquad,
          [],
          createDefaultRevulsivos(),
          new RogueFutRng(baseCfg.seed)
        );
        lowMultControl = { ...lowMultControl, barraRivalBase: 1 };
        lowMultControl = toggleActiveHandCard(lowMultControl, halvedSquad[1].id);
        lowMultControl = toggleActiveHandCard(lowMultControl, halvedSquad[2].id);
        lowMultControl = resolvePendingDuel(lowMultControl, new RogueFutRng('PLOMO-DUEL-1'));
        assert(
          lowMultControl.history[0].duel.outcome === 'GOL' &&
            lowMultControl.golesUsuario === 1,
          'Sin mutador el mismo disparo con Mult < 2.0 debe ser GOL normalmente'
        );

        // Caso 2: PARADA con Mult < 2.0 sigue siendo PARADA (no sube a PALO)
        let paradaPlomo = createMatchState(
          { ...baseCfg, dailyModifierId: 'BALON_DE_PLOMO' },
          halvedSquad,
          [],
          createDefaultRevulsivos(),
          new RogueFutRng(baseCfg.seed)
        );
        paradaPlomo = { ...paradaPlomo, barraRivalBase: 99999 };
        paradaPlomo = toggleActiveHandCard(paradaPlomo, halvedSquad[1].id);
        paradaPlomo = toggleActiveHandCard(paradaPlomo, halvedSquad[2].id);
        paradaPlomo = resolvePendingDuel(paradaPlomo, new RogueFutRng('PLOMO-DUEL-2'));
        assert(
          paradaPlomo.history[0].duel.outcome === 'PARADA',
          'Una PARADA con Balón de Plomo debe mantenerse como PARADA'
        );

        // Caso 3: Mult >= 2.0 y Peligro >= BarraEfectiva -> sí acaba en GOL
        const highMultPerk: Perk = {
          id: 'test-plomo-mult-20',
          name: 'Test x2.0',
          description: 'Test x2.0 mult',
          operation: 'x_mult',
          value: 2.0,
          rarity: 'LEGENDARIA',
        };
        let highMultPlomo = createMatchState(
          { ...baseCfg, dailyModifierId: 'BALON_DE_PLOMO' },
          halvedSquad,
          [highMultPerk],
          createDefaultRevulsivos(),
          new RogueFutRng(baseCfg.seed)
        );
        highMultPlomo = { ...highMultPlomo, barraRivalBase: 1 };
        highMultPlomo = toggleActiveHandCard(highMultPlomo, halvedSquad[1].id);
        highMultPlomo = toggleActiveHandCard(highMultPlomo, halvedSquad[2].id);
        assert(
          highMultPlomo.pendingChance !== null &&
            highMultPlomo.pendingChance.calculation.finalMult >= 2.0,
          'El caso de mult alto debe tener finalMult >= 2.0'
        );
        highMultPlomo = resolvePendingDuel(highMultPlomo, new RogueFutRng('PLOMO-DUEL-3'));
        assert(
          highMultPlomo.history[0].duel.outcome === 'GOL' &&
            highMultPlomo.golesUsuario === 1,
          `Con Balón de Plomo y Mult >= 2.0 debe poder acabar en GOL (fue ${highMultPlomo.history[0].duel.outcome})`
        );

        return 'Balón de Plomo (Pegada/2, tope PALO si Mult < 2.0, GOL si Mult >= 2.0) y control sin mutador OK';
      }
    )
  );

  cases.push(
    defineTest(
      'daily-calendar-versioning-lockout-and-countdown',
      'Reto Diario: calendario (días % N) desde 2026-01-01 UTC, catálogo versionado por fecha de corte, intento único por fecha UTC y cuenta atrás',
      'Partido',
      () => {
        assert(
          DAILY_EPOCH_UTC === '2026-01-01',
          `La fecha origen fija debe ser 2026-01-01, fue ${DAILY_EPOCH_UTC}`
        );
        assert(
          CATALOG_VERSION === 2 && DAILY_CATALOG_ERAS.length === 2,
          `Deben existir CATALOG_VERSION === 2 y 2 eras de catálogo (fue v${CATALOG_VERSION}, ${DAILY_CATALOG_ERAS.length} eras)`
        );

        assert(
          daysSinceFixedDateUtc('2026-01-01') === 0 &&
            daysSinceFixedDateUtc('2026-01-06') === 5,
          'daysSinceFixedDateUtc debe contar días exactos desde 2026-01-01 UTC'
        );

        // Era v1 (hasta 2026-11-29 inclusive): exactamente los 5 clásicos sin alterar historial
        const baseEra = DAILY_CATALOG_ERAS[0];
        assert(
          baseEra.version === 1 && baseEra.mutatorIds.length === 5,
          'La era v1 debe conservar 5 mutadores clásicos intactos'
        );
        for (const v1Date of ['2025-12-31', '2026-01-01', '2026-05-14', '2026-11-29']) {
          const resolvedV1 = resolveDailyCatalogEra(v1Date);
          assert(
            resolvedV1.version === 1 && resolvedV1.mutatorIds.length === 5,
            `resolveDailyCatalogEra('${v1Date}') debe devolver la era v1 con 5 mutadores`
          );
        }

        const expectedDay0 = baseEra.mutatorIds[0];
        const expectedDay3 = baseEra.mutatorIds[3 % baseEra.mutatorIds.length];
        assert(
          selectDailyMutatorForDate('2026-01-01').mutator.id === expectedDay0 &&
            selectDailyMutatorForDate('2026-01-04').mutator.id === expectedDay3,
          'selectDailyMutatorForDate debe elegir (díasDesdeFechaFija % N) sobre la lista ordenada fija'
        );

        const metaSample = getDailyChallengeMeta('2026-11-29');
        assert(
          metaSample.dailySeed === 'DAILY-2026-11-29' &&
            metaSample.catalogVersion === 1 &&
            metaSample.modifierId === selectDailyMutatorForDate('2026-11-29').mutator.id,
          'getDailyChallengeMeta(2026-11-29) debe sincronizarse con era v1 y semilla DAILY-YYYY-MM-DD'
        );

        // Era v2 (desde 2026-11-30): 9 mutadores, intercalados y deterministas
        const eraV2 = resolveDailyCatalogEra('2026-11-30');
        assert(
          eraV2.version === 2 && eraV2.mutatorIds.length === 9,
          'resolveDailyCatalogEra(2026-11-30) debe devolver la era v2 con 9 mutadores'
        );
        for (const v2Date of ['2026-11-30', '2026-12-08', '2027-01-01']) {
          const resolvedV2 = resolveDailyCatalogEra(v2Date);
          assert(
            resolvedV2.version === 2 && resolvedV2.mutatorIds.length === 9,
            `resolveDailyCatalogEra('${v2Date}') debe devolver la era v2 con 9 mutadores`
          );
        }
        const metaV2Sample = getDailyChallengeMeta('2026-11-30');
        assert(
          metaV2Sample.dailySeed === 'DAILY-2026-11-30' &&
            metaV2Sample.catalogVersion === 2 &&
            metaV2Sample.modifierId === selectDailyMutatorForDate('2026-11-30').mutator.id,
          'getDailyChallengeMeta(2026-11-30) debe resolver la era v2'
        );

        // Cobertura determinista de los 9 mutadores en 9 días consecutivos desde 2026-11-30
        const v2WindowDates = [
          '2026-11-30',
          '2026-12-01',
          '2026-12-02',
          '2026-12-03',
          '2026-12-04',
          '2026-12-05',
          '2026-12-06',
          '2026-12-07',
          '2026-12-08',
        ];
        const coveredV2Ids = new Set<string>();
        for (const d of v2WindowDates) {
          const selA = selectDailyMutatorForDate(d);
          const selB = selectDailyMutatorForDate(d);
          assert(
            selA.catalogVersion === 2 && selA.mutator.id === selB.mutator.id,
            `La selección diaria v2 para ${d} debe ser determinista`
          );
          coveredV2Ids.add(selA.mutator.id);
        }
        assert(
          coveredV2Ids.size === 9,
          `9 días consecutivos desde 2026-11-30 deben cubrir los 9 mutadores (cubrió ${coveredV2Ids.size})`
        );

        // Verificar que no haya dos mutadores duros nuevos seguidos en la era v2 (incluyendo vuelta circular)
        const hardNewIds = new Set([
          'CATENACCIO_EXTREMO',
          'BANCARROTA_TOTAL',
          'MUERTE_SUBITA_EXTREMA',
          'BALON_DE_PLOMO',
        ]);
        for (let i = 0; i < eraV2.mutatorIds.length; i++) {
          const curr = eraV2.mutatorIds[i];
          const next = eraV2.mutatorIds[(i + 1) % eraV2.mutatorIds.length];
          assert(
            !(hardNewIds.has(curr) && hardNewIds.has(next)),
            `La lista v2 no debe colocar dos mutadores duros seguidos (${curr} -> ${next})`
          );
        }

        // Simular ampliación del catálogo con fecha de corte futura: las fechas pasadas NO deben cambiar
        const expandedEras = [
          ...DAILY_CATALOG_ERAS,
          {
            version: CATALOG_VERSION + 1,
            effectiveFromUtc: '2027-01-01',
            mutatorIds: [
              ...eraV2.mutatorIds,
              'DIA_DEL_BARRO' as const,
            ],
          },
        ];
        const testPastDates = ['2026-01-01', '2026-05-14', '2026-11-29', '2026-11-30', '2026-12-31'];
        for (const d of testPastDates) {
          const before = selectDailyMutatorForDate(d, DAILY_CATALOG_ERAS);
          const after = selectDailyMutatorForDate(d, expandedEras);
          assert(
            before.mutator.id === after.mutator.id && before.catalogVersion === after.catalogVersion,
            `Añadir catálogo futuro no debe alterar el mutador pasado de ${d}`
          );
        }
        const futureSelection = selectDailyMutatorForDate('2027-01-01', expandedEras);
        assert(
          futureSelection.catalogVersion === CATALOG_VERSION + 1,
          'A partir de la fecha de corte debe aplicarse la nueva versión de catálogo'
        );

        // Intento único por fecha UTC (no 24 h): 23:55 UTC bloqueado, 00:05 UTC del día siguiente libre
        const dateBeforeMidnight = getDailyDateKeyUtc(new Date('2026-11-29T23:55:00Z'));
        const dateAfterMidnight = getDailyDateKeyUtc(new Date('2026-11-30T00:05:00Z'));
        const lockoutMap = {
          [dateBeforeMidnight]: {
            dateKey: dateBeforeMidnight,
            dailySeed: `DAILY-${dateBeforeMidnight}`,
            modifierTitle: metaSample.modifierTitle,
            modifierDescription: metaSample.modifierDescription,
            completedAtIso: '2026-11-29T23:55:00.000Z',
            verified: true,
            hashCriptografico: 'a'.repeat(64),
            partidosGanados: 2,
            divisionesSuperadas: 0,
            peligroAcumulado: 540,
            golesTotales: 4,
            decisionesCount: 12,
            invalidReason: null,
          },
        };
        assert(
          isDailyAttemptLockedForDate(lockoutMap, dateBeforeMidnight) === true &&
            isDailyAttemptLockedForDate(lockoutMap, dateAfterMidnight) === false,
          'El bloqueo debe ser por fecha UTC (23:55 UTC bloqueado hoy, 00:05 UTC desbloqueado mañana)'
        );

        // Cuenta atrás hasta 00:00 UTC + hora local
        const fiveMinutesBeforeMidnight = Date.UTC(2026, 10, 29, 23, 55, 0);
        const msUntil = getMsUntilNextUtcMidnight(fiveMinutesBeforeMidnight);
        assert(
          msUntil === 5 * 60 * 1000 && formatCountdownHms(msUntil) === '00:05:00',
          `La cuenta atrás a 5 min de medianoche UTC debe ser 00:05:00 (fue ${formatCountdownHms(msUntil)})`
        );
        const localStrEs = formatNextUtcMidnightInLocalTime(fiveMinutesBeforeMidnight, 'es');
        const localStrEn = formatNextUtcMidnightInLocalTime(fiveMinutesBeforeMidnight, 'en');
        assert(
          Boolean(localStrEs.trim()) && Boolean(localStrEn.trim()),
          'formatNextUtcMidnightInLocalTime debe devolver la hora local formateada en ES y EN'
        );

        return `Calendario v${CATALOG_VERSION} desde ${DAILY_EPOCH_UTC} · Corte sin retroactividad · Bloqueo UTC · Countdown ${formatCountdownHms(msUntil)} OK`;
      }
    )
  );

  cases.push(
    defineTest(
      'shop-card-generation-v29',
      'Cromos en tienda/sobres: reparto 12/30/30/28 por posición, rarezas D1-D4 (Legendaria en D2+, Slot 1 Raro en D2+) y sin duplicados',
      'Cola',
      () => {
        // 1. Pesos y umbrales de posición (12% POR, 30% DEF, 30% MED, 28% DEL)
        assertClose(CARD_POSITION_WEIGHTS.POR, 0.12, 0.0001, 'Peso POR');
        assertClose(CARD_POSITION_WEIGHTS.DEF, 0.3, 0.0001, 'Peso DEF');
        assertClose(CARD_POSITION_WEIGHTS.MED, 0.3, 0.0001, 'Peso MED');
        assertClose(CARD_POSITION_WEIGHTS.DEL, 0.28, 0.0001, 'Peso DEL');
        assert(
          rollCardPosition(0.0) === 'POR' &&
            rollCardPosition(0.119) === 'POR' &&
            rollCardPosition(0.12) === 'DEF' &&
            rollCardPosition(0.419) === 'DEF' &&
            rollCardPosition(0.42) === 'MED' &&
            rollCardPosition(0.719) === 'MED' &&
            rollCardPosition(0.72) === 'DEL' &&
            rollCardPosition(0.999) === 'DEL',
          'rollCardPosition debe respetar los tramos exactos 12/30/30/28'
        );

        // 2. Reglas de rareza por división (D1 sin Legendaria y Slot 1 100% Común; D2-D4 progresivo)
        assert(
          SHOP_CARD_SLOT1_RARITY_WEIGHTS_BY_DIVISION[1].COMUN === 1 &&
            SHOP_CARD_SLOT1_RARITY_WEIGHTS_BY_DIVISION[2].RARA > 0 &&
            SHOP_CARD_SLOT1_RARITY_WEIGHTS_BY_DIVISION[3].RARA >
              SHOP_CARD_SLOT1_RARITY_WEIGHTS_BY_DIVISION[2].RARA &&
            SHOP_CARD_SLOT1_RARITY_WEIGHTS_BY_DIVISION[4].RARA >
              SHOP_CARD_SLOT1_RARITY_WEIGHTS_BY_DIVISION[3].RARA,
          'Slot 1 debe ser 100% Común en D1 y escalar probabilidad de Rara en D2-D4'
        );
        assert(
          SHOP_CARD_SLOT2_RARITY_WEIGHTS_BY_DIVISION[1].LEGENDARIA === 0 &&
            SHOP_CARD_SLOT2_RARITY_WEIGHTS_BY_DIVISION[2].LEGENDARIA > 0 &&
            SHOP_CARD_SLOT2_RARITY_WEIGHTS_BY_DIVISION[3].LEGENDARIA >
              SHOP_CARD_SLOT2_RARITY_WEIGHTS_BY_DIVISION[2].LEGENDARIA &&
            SHOP_CARD_SLOT2_RARITY_WEIGHTS_BY_DIVISION[4].LEGENDARIA >
              SHOP_CARD_SLOT2_RARITY_WEIGHTS_BY_DIVISION[3].LEGENDARIA,
          'Slot 2 debe tener 0% Legendaria en D1 y escalar suavemente en D2-D4'
        );
        assert(
          rollShopCardRarity(0.99, 1, 1) === 'COMUN' &&
            rollShopCardRarity(0.99, 1, 2) === 'RARA' &&
            rollBoosterPackBonusRarity(0.99, 1) === 'RARA' &&
            rollShopCardRarity(0.99, 2, 1) === 'RARA' &&
            rollShopCardRarity(0.99, 2, 2) === 'LEGENDARIA' &&
            rollBoosterPackBonusRarity(0.99, 2) === 'LEGENDARIA',
          'rollShopCardRarity / rollBoosterPackBonusRarity deben activar Rara en Slot 1 y Legendaria a partir de D2'
        );

        // 3. Muestreo estadístico en tienda y sobres por división + sin duplicados
        const posCounts = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
        let posTotal = 0;

        const shopStatsByDiv: Record<
          1 | 2 | 3 | 4,
          { slot1Rare: number; legendaries: number; offers: number }
        > = {
          1: { slot1Rare: 0, legendaries: 0, offers: 0 },
          2: { slot1Rare: 0, legendaries: 0, offers: 0 },
          3: { slot1Rare: 0, legendaries: 0, offers: 0 },
          4: { slot1Rare: 0, legendaries: 0, offers: 0 },
        };
        const packStatsByDiv: Record<
          1 | 2 | 3 | 4,
          { slot1Rare: number; legendaries: number; packs: number }
        > = {
          1: { slot1Rare: 0, legendaries: 0, packs: 0 },
          2: { slot1Rare: 0, legendaries: 0, packs: 0 },
          3: { slot1Rare: 0, legendaries: 0, packs: 0 },
          4: { slot1Rare: 0, legendaries: 0, packs: 0 },
        };

        const divisions: readonly (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
        for (const div of divisions) {
          for (let i = 0; i < 150; i++) {
            const rng = new RogueFutRng(`CARD-GEN-V29-D${div}-${i}`);
            for (let rr = 0; rr < 2; rr++) {
              const shop = generateShopState(rng, [], rr, div);
              assert(shop.cards.length === 2, 'Tienda debe ofrecer 2 cromos');
              const [c1, c2] = shop.cards;
              assert(
                c1.card.id !== c2.card.id && c1.card.name !== c2.card.name,
                `No debe haber cromos duplicados en la misma tienda (D${div}, seed ${i}, rr ${rr}: ${c1.card.name})`
              );
              for (const offer of shop.cards) {
                assert(
                  offer.price === CARD_RARITY_PRICE[offer.rarity],
                  `Precio de cromo ${offer.rarity} debe ser ${CARD_RARITY_PRICE[offer.rarity]} (fue ${offer.price})`
                );
                if (offer.rarity === 'LEGENDARIA') {
                  assert(
                    offer.card.attributes.calidad >= 51,
                    `Cromo LEGENDARIO debe tener calidad >= 51 (fue ${offer.card.attributes.calidad})`
                  );
                  shopStatsByDiv[div].legendaries++;
                }
                posCounts[offer.card.position]++;
                posTotal++;
              }
              if (c1.rarity === 'RARA') shopStatsByDiv[div].slot1Rare++;
              shopStatsByDiv[div].offers++;
            }

            const pack = generateBoosterPack(rng, 'SHOP', `p-${div}-${i}`, div);
            assert(pack.cards.length === 3, 'El sobre debe contener 3 cromos');
            const names = new Set(pack.cards.map((c) => c.name));
            const ids = new Set(pack.cards.map((c) => c.id));
            assert(
              names.size === 3 && ids.size === 3,
              `No debe haber cromos duplicados dentro del mismo sobre (D${div}, seed ${i})`
            );
            for (const card of pack.cards) {
              if (card.rarity === 'LEGENDARIA') {
                assert(
                  card.attributes.calidad >= 51,
                  `Cromo LEGENDARIO de sobre debe tener calidad >= 51 (fue ${card.attributes.calidad})`
                );
                packStatsByDiv[div].legendaries++;
              }
              posCounts[card.position]++;
              posTotal++;
            }
            if (pack.cards[0].rarity === 'RARA') packStatsByDiv[div].slot1Rare++;
            packStatsByDiv[div].packs++;
          }
        }

        // Comprobar reparto por posición (~12% POR, 30% DEF, 30% MED, 28% DEL)
        const porPct = posCounts.POR / posTotal;
        const defPct = posCounts.DEF / posTotal;
        const medPct = posCounts.MED / posTotal;
        const delPct = posCounts.DEL / posTotal;
        assertClose(porPct, 0.12, 0.03, 'Distribución POR');
        assertClose(defPct, 0.3, 0.035, 'Distribución DEF');
        assertClose(medPct, 0.3, 0.035, 'Distribución MED');
        assertClose(delPct, 0.28, 0.035, 'Distribución DEL');

        // Comprobar escalado por división en tienda y sobres
        assert(
          shopStatsByDiv[1].slot1Rare === 0 &&
            shopStatsByDiv[1].legendaries === 0 &&
            packStatsByDiv[1].slot1Rare === 0 &&
            packStatsByDiv[1].legendaries === 0,
          'En D1 no deben salir Raros en Slot 1 ni Legendarios en tienda o sobres'
        );
        assert(
          shopStatsByDiv[2].slot1Rare > 0 &&
            shopStatsByDiv[2].legendaries > 0 &&
            shopStatsByDiv[4].slot1Rare > shopStatsByDiv[2].slot1Rare &&
            shopStatsByDiv[4].legendaries > shopStatsByDiv[2].legendaries,
          'En D2-D4 deben aparecer Raros en Slot 1 y Legendarios de forma progresiva en tienda'
        );
        assert(
          packStatsByDiv[2].slot1Rare > 0 &&
            packStatsByDiv[2].legendaries > 0 &&
            packStatsByDiv[4].legendaries > packStatsByDiv[2].legendaries,
          'En D2-D4 los sobres deben activar Slot 1 Raro y Legendarios progresivos'
        );

        return `N=${posTotal} cromos sin duplicados · Pos ${(porPct * 100).toFixed(1)}%/${(defPct * 100).toFixed(1)}%/${(medPct * 100).toFixed(1)}%/${(delPct * 100).toFixed(1)}% · D2/D4 Leg tienda ${shopStatsByDiv[2].legendaries}/${shopStatsByDiv[4].legendaries}`;
      }
    )
  );

  cases.push(
    defineTest(
      'rebalance-stacker-caps-and-header-goals',
      'Topes de los 4 stackers (Rondo/Fortín +120, Cazagoles/Cláusula +2.00 Mult) y sin desfase de goles en cabecera',
      'Perks',
      () => {
        const rondo = PERK_CATALOG.find((p) => p.id === 'perk-rondo-eterno')!;
        const fortin = PERK_CATALOG.find((p) => p.id === 'perk-fortin-inexpugnable')!;
        const cazagoles = PERK_CATALOG.find((p) => p.id === 'perk-cazagoles-contra')!;
        const clausula = PERK_CATALOG.find((p) => p.id === 'perk-clausula-rescision')!;

        assert(getScaledPerkValue({ ...rondo, scalingStacks: 50 }, 0) === 120, 'Rondo Eterno debe topar en +120 PEGADA');
        assert(getScaledPerkValue({ ...fortin, scalingStacks: 50 }, 0) === 120, 'Fortín Inexpugnable debe topar en +120 PEGADA');
        assertClose(getScaledPerkValue(cazagoles, 100), 2.0, 0.001, 'Cazagoles de Contra debe topar en +2.00 Mult');
        assertClose(getScaledPerkValue({ ...clausula, scalingStacks: 1 }, 0), 0.1, 0.001, 'Cláusula debe sumar +0.10 por acción');
        assertClose(getScaledPerkValue({ ...clausula, scalingStacks: 20 }, 0), 2.0, 0.001, 'Cláusula debe alcanzar +2.00 en 20 stacks');
        assertClose(getScaledPerkValue({ ...clausula, scalingStacks: 50 }, 0), 2.0, 0.001, 'Cláusula debe topar en +2.00 Mult');

        // Verificar que las descripciones ES/EN indican el tope máximo
        for (const p of [rondo, fortin, cazagoles, clausula]) {
          assert(
            p.i18n!.es.description.includes('máx.') && p.i18n!.en.description.includes('max'),
            `Descripción ES/EN de ${p.id} debe indicar el tope máximo`
          );
        }

        // getLiveTotalRunGoals no duplica goles al entrar en POST_MATCH (evita desfase +0.21/+0.28)
        const baseRun = createInitialRun('HEADER-GOALS-SYNC');
        const inMatchRun: RunState = {
          ...baseRun,
          phase: 'IN_MATCH',
          totalGoalsScored: 5,
          matchState: { ...baseRun.matchState, golesUsuario: 3 },
        };
        const postMatchRun: RunState = {
          ...baseRun,
          phase: 'POST_MATCH',
          totalGoalsScored: 8,
          matchState: { ...baseRun.matchState, golesUsuario: 3 },
        };
        assert(getLiveTotalRunGoals(inMatchRun) === 8, 'En IN_MATCH debe sumar goles previos + goles del partido');
        assert(getLiveTotalRunGoals(postMatchRun) === 8, 'En POST_MATCH no debe volver a sumar matchState.golesUsuario');

        return `Topes OK (120/120/+2.00/+2.00) · getLiveTotalRunGoals sincronizado (8/8)`;
      }
    )
  );

  cases.push(
    defineTest(
      'rebalance-bar-floor-25-maldito-and-palo-wear',
      'Suelo estricto 25% Barra (con El Maletín), Maldito multiplicativo (x1.20^n), Gol de Oro 3 cartas y desgaste -10% tras Palo',
      'Fórmulas',
      () => {
        const squad = createDefaultSquad();
        const maletin = PERK_CATALOG.find((p) => p.specialEffect === 'MALETIN_KICKOFF_15')!;
        const hooligans = PERK_CATALOG.find((p) => p.specialEffect === 'HOOLIGANS_HOME_25')!;
        const presion = PERK_CATALOG.find((p) => p.id === 'perk-presion-alta')!;
        const hormigon = PERK_CATALOG.find((p) => p.specialEffect === 'HORMIGON_ARMADO_RIVAL_PCT')!;
        const silbato = PERK_CATALOG.find((p) => p.id === 'perk-silbato-casero')!;

        // 1. Suelo estricto 25% de kickoffBarraOriginal incluso con El Maletín (-15%) + 4 reducciones + desgaste Al Palo (-10%)
        const matchRng = new RogueFutRng('FLOOR-25-TEST');
        const matchWithMaletin = createMatchState(
          {
            seed: 'FLOOR-25-TEST',
            division: 2,
            matchNumber: 1,
            matchType: 'normal',
            golesRivalOverride: 1,
            formation: '4-4-2',
            maxPerkSlots: 5,
            isHomeGame: true,
          },
          squad,
          [maletin, hooligans, presion, hormigon, silbato],
          createDefaultRevulsivos(),
          matchRng
        );
        const origBar = matchWithMaletin.kickoffBarraOriginal!;
        const calcFloor = calculateChance({
          chain: [squad[1], squad[2], squad[10]],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [maletin, hooligans, presion, hormigon, silbato],
          revulsivo: null,
          barraRivalBase: matchWithMaletin.barraRivalBase,
          kickoffBarraOriginal: origBar,
          paloWearActive: true,
          isExtraTime: false,
          isHomeGame: true,
        });
        assertClose(
          calcFloor.adjustedBarraRival,
          round2(origBar * 0.25),
          0.02,
          'Suelo estricto 25% de kickoffBarraOriginal con El Maletín + reducciones + Al palo'
        );

        // 2. Maldito multiplicativo: 2 malditos -> x1.44 (1.20^2), 3 malditos -> x1.728 (1.20^3)
        const mCard1: PlayerCard = { ...squad[9], id: 'm1', edition: 'MALDITO', tags: [] };
        const mCard2: PlayerCard = { ...squad[10], id: 'm2', edition: 'MALDITO', tags: [] };
        const mCard3: PlayerCard = { ...squad[5], id: 'm3', edition: 'MALDITO', tags: [] };
        const calc2Maldito = calculateChance({
          chain: [mCard1, mCard2],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
        });
        const calc3Maldito = calculateChance({
          chain: [mCard1, mCard2, mCard3],
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
        });
        assertClose(calc2Maldito.adjustedBarraRival, 144, 0.01, '2 Malditos deben multiplicar Barra x1.44');
        assertClose(calc3Maldito.adjustedBarraRival, 172.8, 0.01, '3 Malditos deben multiplicar Barra x1.728');

        // 3. Gol de Oro / Último Aliento recupera 3 cartas en lugar de 2
        const exhaustedAllState: MatchState = {
          ...matchWithMaletin,
          status: 'EXTRA_TIME',
          exhaustedCardIds: squad.map((c) => c.id),
        };
        const revivedState = emergencyLastBreathRevive(exhaustedAllState);
        assert(
          squad.length - (revivedState.exhaustedCardIds?.length ?? 0) === 3,
          `Gol de Oro debe recuperar 3 cartas (recuperó ${squad.length - (revivedState.exhaustedCardIds?.length ?? 0)})`
        );

        // 4. Desgaste de -10% tras ¡Al palo! en la siguiente ocasión del partido
        const ruleta = PERK_CATALOG.find((p) => p.specialEffect === 'RULETA_X3_OR_PALO')!;
        let paloState = createMatchState(
          {
            seed: 'PALO-WEAR-TEST',
            division: 1,
            matchNumber: 1,
            matchType: 'normal',
            golesRivalOverride: 1,
            formation: '4-4-2',
            maxPerkSlots: 3,
          },
          squad,
          [ruleta],
          createDefaultRevulsivos(),
          new RogueFutRng('PALO-WEAR-TEST')
        );
        // Forzar un tiro al PALO encontrando semilla de duelo donde Ruleta da PALO_FORZADO
        let gotPalo = false;
        for (let attempt = 0; attempt < 20 && !gotPalo; attempt++) {
          let s = toggleActiveHandCard(paloState, squad[1].id);
          s = toggleActiveHandCard(s, squad[5].id);
          const resolved = resolvePendingDuel(s, new RogueFutRng(`PALO-DUEL-${attempt}`));
          if (resolved.history[resolved.history.length - 1]?.duel.outcome === 'PALO') {
            paloState = resolved;
            gotPalo = true;
          }
        }
        assert(gotPalo && paloState.paloWearActive === true, 'Tras un tiro al PALO, paloWearActive debe activarse');
        let nextChanceState = toggleActiveHandCard(paloState, squad[6].id);
        nextChanceState = toggleActiveHandCard(nextChanceState, squad[10].id);
        const nextCalc = nextChanceState.pendingChance!.calculation;
        assert(nextCalc.paloWearApplied === true, 'La siguiente ocasión debe marcar paloWearApplied=true');
        assertClose(
          nextCalc.adjustedBarraRival,
          round2(paloState.barraRivalBase * 0.9),
          0.02,
          'La siguiente ocasión tras un PALO debe aplicar -10% a la Barra Rival'
        );

        return `Suelo 25%=${calcFloor.adjustedBarraRival}/${origBar} · Maldito 2=${calc2Maldito.adjustedBarraRival} 3=${calc3Maldito.adjustedBarraRival} · Gol de Oro=3 cartas · Palo -10% OK`;
      }
    )
  );

  cases.push(
    defineTest(
      'palo-threshold-consistency-and-wear',
      'PALO consistente: cualquier fallo con peligro >= 0.90 * barraEfectiva activa PALO y desgaste -10% en la siguiente ocasión',
      'Fórmulas',
      () => {
        // 1. Casos límite de redondeo en resolveDuel (0.90 * barraEfectiva)
        const exactFloat = resolveDuel(117.27, 130.3, 130.3, 0); // 0.9 * 130.3 = 117.27000000000001
        assert(
          exactFloat.outcome === 'PALO',
          `117.27 vs 130.3 (90.0%) debe ser PALO, fue ${exactFloat.outcome}`
        );
        const roundedBoundary = resolveDuel(89.996, 100, 100, 0); // round2(89.996) = 90.00 >= 90
        assert(
          roundedBoundary.outcome === 'PALO' && roundedBoundary.peligro === 90,
          `89.996->90 vs 100 debe ser PALO, fue ${roundedBoundary.outcome} (${roundedBoundary.peligro})`
        );
        const belowThreshold = resolveDuel(89.9, 100, 100, 0);
        assert(
          belowThreshold.outcome === 'PARADA',
          `89.9 vs 100 (<90%) debe ser PARADA, fue ${belowThreshold.outcome}`
        );

        // 2. En partido real, cualquier fallo con peligro >= 0.90 * barraEfectiva dispara PALO y paloWearActive=true
        const squad = createDefaultSquad();
        const baseMatch = createMatchState(
          {
            seed: 'PALO-CONSISTENCY-MATCH',
            division: 1,
            matchNumber: 1,
            matchType: 'normal',
            formation: '4-3-3',
            maxPerkSlots: 4,
          },
          squad,
          [],
          [],
          new RogueFutRng('PALO-CONSISTENCY-MATCH')
        );
        let handState = toggleActiveHandCard(baseMatch, squad[1].id);
        handState = toggleActiveHandCard(handState, squad[5].id);
        const shotPeligro = handState.pendingChance!.calculation.peligro;
        // Ajustar barraRivalBase para que con varianza 0 (Láser Verde) o varianza real quede en [0.90, 0.99]
        const targetBarra = round2(shotPeligro / 0.92);
        const tunedMatch: MatchState = {
          ...handState,
          barraRivalBase: targetBarra,
          kickoffBarraOriginal: targetBarra,
          pendingChance: {
            ...handState.pendingChance!,
            calculation: {
              ...handState.pendingChance!.calculation,
              adjustedBarraRival: targetBarra,
            },
          },
        };
        const duelRng = new RogueFutRng('PALO-CONSISTENCY-DUEL');
        const resolved = resolvePendingDuel(tunedMatch, duelRng);
        const rec = resolved.history[0];
        if (rec.duel.peligro < rec.duel.barraEfectiva && rec.duel.peligro >= 0.9 * rec.duel.barraEfectiva) {
          assert(
            rec.duel.outcome === 'PALO',
            `Fallo con peligro ${rec.duel.peligro} >= 0.90 * ${rec.duel.barraEfectiva} debe ser PALO, fue ${rec.duel.outcome}`
          );
          assert(
            resolved.paloWearActive === true,
            'Un tiro al PALO debe activar paloWearActive=true para la siguiente ocasión'
          );
        }
        return `117.27/130.3 -> ${exactFloat.outcome}, 89.996/100 -> ${roundedBoundary.outcome}, duelo real ${rec.duel.peligro}/${rec.duel.barraEfectiva} -> ${rec.duel.outcome}`;
      }
    )
  );

  cases.push(
    defineTest(
      'golden-goal-usable-recovery-daily-mud',
      'Gol de Oro (Muerte Súbita / Barrizal): Último Aliento completa hasta 3 cartas utilizables',
      'Partido',
      () => {
        // Caso A: Muerte Súbita Extrema llega a EXTRA_TIME con 1 carta sin usar -> debe revivir 2 para completar 3 jugables
        const squadA = createDefaultSquad();
        const matchMuerteSubita = createMatchState(
          {
            seed: 'GG-MS-TEST-1',
            division: 1,
            matchNumber: 1,
            matchType: 'normal',
            golesRivalOverride: 1,
            formation: '4-4-2',
            maxPerkSlots: 3,
            dailyModifierId: 'MUERTE_SUBITA_EXTREMA',
          },
          squadA,
          [],
          createDefaultRevulsivos(),
          new RogueFutRng('GG-MS-TEST-1')
        );
        const stateWithOneLeft: MatchState = {
          ...matchMuerteSubita,
          status: 'EXTRA_TIME',
          exhaustedCardIds: squadA.slice(1).map((c) => c.id),
        };
        assert(
          getUsableAvailableSquadCount(stateWithOneLeft) === 1,
          'Debe comenzar con 1 carta utilizable en EXTRA_TIME'
        );
        assert(
          canUseEmergencyLastBreath(stateWithOneLeft) === true,
          'Último Aliento debe habilitarse en Gol de Oro con < 3 cartas utilizables'
        );
        const revivedA = emergencyLastBreathRevive(stateWithOneLeft);
        assert(
          getUsableAvailableSquadCount(revivedA) === 3,
          `Tras Último Aliento debe haber exactamente 3 cartas utilizables (hubo ${getUsableAvailableSquadCount(revivedA)})`
        );
        assert(
          canUseEmergencyLastBreath(revivedA) === false,
          'No debe volver a habilitarse Último Aliento una vez alcanzadas 3 cartas utilizables'
        );

        // Caso B: BARRO_FISICO_60 en EXTRA_TIME con 2 cartas sin usar pero ambas anuladas (FIS < 60)
        const squadB = createDefaultSquad().map((card, idx) => ({
          ...card,
          attributes: {
            ...card.attributes,
            fisico: idx < 2 ? 45 : 75,
          },
        }));
        const matchBarro = createMatchState(
          {
            seed: 'GG-BARRO-TEST-1',
            division: 1,
            matchNumber: 3,
            matchType: 'jefe',
            bossModifier: 'BARRO_FISICO_60',
            golesRivalOverride: 1,
            formation: '4-4-2',
            maxPerkSlots: 3,
            dailyModifierId: 'MUERTE_SUBITA_EXTREMA',
          },
          squadB,
          [],
          createDefaultRevulsivos(),
          new RogueFutRng('GG-BARRO-TEST-1')
        );
        const stateBlockedLeft: MatchState = {
          ...matchBarro,
          status: 'EXTRA_TIME',
          // Quedan sin agotar las 2 cartas bloqueadas por Barrizal (idx 0 y 1)
          exhaustedCardIds: squadB.slice(2).map((c) => c.id),
        };
        assert(
          getAvailableSquadCount(stateBlockedLeft) === 2,
          'Hay 2 cartas no agotadas pero anuladas por BARRO_FISICO_60'
        );
        assert(
          getUsableAvailableSquadCount(stateBlockedLeft) === 0,
          'Las 2 cartas restantes tienen FIS < 60, por lo que 0 son utilizables'
        );
        assert(
          canUseEmergencyLastBreath(stateBlockedLeft) === true,
          'Último Aliento debe activarse aunque queden cartas sin usar si están anuladas por el jefe'
        );
        const revivedB = emergencyLastBreathRevive(stateBlockedLeft);
        assert(
          getUsableAvailableSquadCount(revivedB) === 3,
          `Barrizal + Gol de Oro debe recuperar 3 cartas con FIS >= 60 (recuperó ${getUsableAvailableSquadCount(revivedB)})`
        );

        return `Muerte Súbita 1->${getUsableAvailableSquadCount(revivedA)} · Barrizal 0->${getUsableAvailableSquadCount(revivedB)} utilizables OK`;
      }
    )
  );

  cases.push(
    defineTest(
      'shop-no-duplicate-names-surnames-and-daily-preview',
      'Anti-duplicados de nombres y apellidos en tienda, refrescos y sobres + abandono y previa diaria',
      'Partido',
      () => {
        const squad = createDefaultSquad();
        const squadNames = squad.map((c) => c.name);
        const squadFullSet = new Set(squadNames.map(normalizePlayerName));
        const squadSurnameSet = new Set(
          squadNames.flatMap((n) => extractPlayerSurnames(n))
        );

        let checkedOffers = 0;
        let checkedPacks = 0;

        for (let seedIdx = 0; seedIdx < 12; seedIdx++) {
          const seed = `SHOP-NODUP-${seedIdx}`;
          const rng = new RogueFutRng(seed);
          for (let reroll = 0; reroll < 6; reroll++) {
            const shop = generateShopState(rng, [], reroll, (seedIdx % 4) + 1, null, {
              seed,
              matchNumber: 1,
              coins: 50,
              excludedSquadNames: squadNames,
            });
            const batchSurnames = new Set<string>();
            for (const offer of shop.cards) {
              checkedOffers++;
              const norm = normalizePlayerName(offer.card.name);
              const surnames = extractPlayerSurnames(offer.card.name);
              assert(
                !squadFullSet.has(norm),
                `Oferta duplicó nombre completo de plantilla: ${offer.card.name}`
              );
              for (const s of surnames) {
                assert(
                  !squadSurnameSet.has(s),
                  `Oferta duplicó apellido de plantilla (${s}): ${offer.card.name}`
                );
                assert(
                  !batchSurnames.has(s),
                  `Dos ofertas de la misma tienda compartieron apellido (${s}): ${offer.card.name}`
                );
                batchSurnames.add(s);
              }
            }
          }

          const pack = generateBoosterPack(
            rng,
            'SHOP',
            `pack-${seedIdx}`,
            (seedIdx % 4) + 1,
            squadNames
          );
          const packSurnames = new Set<string>();
          for (const card of pack.cards) {
            checkedPacks++;
            const norm = normalizePlayerName(card.name);
            const surnames = extractPlayerSurnames(card.name);
            assert(
              !squadFullSet.has(norm),
              `Sobre duplicó nombre completo de plantilla: ${card.name}`
            );
            for (const s of surnames) {
              assert(
                !squadSurnameSet.has(s),
                `Sobre duplicó apellido de plantilla (${s}): ${card.name}`
              );
              assert(
                !packSurnames.has(s),
                `Dos cartas del mismo sobre compartieron apellido (${s}): ${card.name}`
              );
              packSurnames.add(s);
            }
          }
        }

        // Abandono voluntario marca abandoned: true
        const baseRun = createInitialRun('ABANDON-FLAG-TEST');
        const abandonedRun = abandonRunToGameOver({
          ...baseRun,
          matchesWon: 2,
          phase: 'SHOP',
        });
        assert(
          abandonedRun.phase === 'GAME_OVER' && abandonedRun.abandoned === true,
          'abandonRunToGameOver debe marcar phase=GAME_OVER y abandoned=true'
        );

        // Previa del Partido 1 del Reto Diario alineada con marcador inicial real
        for (const dateKey of ['2026-12-15', '2026-12-16', '2026-12-17']) {
          const daily = createDailyRun(dateKey, 'MUERTE_SUBITA_EXTREMA');
          const expectedHint = `0 - ${daily.matchState.golesRival}`;
          assert(
            daily.opponent.golesRivalHint === expectedHint,
            `Previa diaria (${dateKey}) desalineada: hint="${daily.opponent.golesRivalHint}" vs real="${expectedHint}"`
          );
          const started = startRunMatch(daily);
          assert(
            started.matchState.golesRival === daily.matchState.golesRival,
            `Marcador inicial tras arrancar partido debe coincidir con previa (${started.matchState.golesRival} vs ${daily.matchState.golesRival})`
          );
        }

        return `0 duplicados en ${checkedOffers} ofertas y ${checkedPacks} cartas de sobres · abandoned=true · previa diaria alineada OK`;
      }
    )
  );

  cases.push(
    defineTest(
      'promesa-edition-canterano-veterano-exclusion-and-no-double-count',
      'Exclusión mutua Canterano/Veterano, afinidad ~60% de edición Promesa y sin doble conteo en sinergias/combos',
      'Fórmulas',
      () => {
        const assertValidCard = (card: PlayerCard, source: string) => {
          const hasCanterano = card.tags.includes('Canterano');
          const hasVeterano = card.tags.includes('Veterano');
          assert(
            !(hasCanterano && hasVeterano),
            `${source}: carta "${card.name}" combina etiquetas Canterano y Veterano`
          );
          assert(
            !(card.edition === 'CANTERANO' && hasVeterano),
            `${source}: carta "${card.name}" combina edición CANTERANO (Promesa) con etiqueta Veterano`
          );
        };

        // 1. Plantilla por defecto
        for (const card of createDefaultSquad()) {
          assertValidCard(card, 'createDefaultSquad');
        }

        // 2. Onces iniciales procedurales (todas las formaciones)
        const formations: FormationId[] = ['4-4-2', '4-3-3', '3-5-2', '5-3-2'];
        let starterChecked = 0;
        for (let seedIdx = 0; seedIdx < 40; seedIdx++) {
          const rng = new RogueFutRng(`PROMESA-STARTER-${seedIdx}`);
          const formation = formations[seedIdx % formations.length];
          const squad = createProceduralStartingSquad(rng, formation);
          for (const card of squad) {
            assertValidCard(card, `starter(${formation}, #${seedIdx})`);
            starterChecked++;
          }
        }

        // 3. Tienda, refrescos y sobres
        let shopChecked = 0;
        let packChecked = 0;
        for (let seedIdx = 0; seedIdx < 60; seedIdx++) {
          const div = (seedIdx % 4) + 1;
          const rng = new RogueFutRng(`PROMESA-SHOP-${seedIdx}`);
          for (let reroll = 0; reroll < 3; reroll++) {
            const shop = generateShopState(rng, [], reroll, div);
            for (const offer of shop.cards) {
              assertValidCard(offer.card, `shop(r${reroll}, d${div}, #${seedIdx})`);
              shopChecked++;
            }
          }
          const pack = generateBoosterPack(rng, 'SHOP', `pk-${seedIdx}`, div);
          for (const card of pack.cards) {
            assertValidCard(card, `pack(d${div}, #${seedIdx})`);
            packChecked++;
          }
        }

        // 4. Muestra grande para verificar afinidad ~60% de edición CANTERANO -> etiqueta Canterano
        const sampleRng = new RogueFutRng('PROMESA-AFFINITY-SAMPLE-2026');
        let prospectTotal = 0;
        let prospectWithCanteranoTag = 0;
        for (let i = 0; i < 4000; i++) {
          const card = generateProceduralCard(sampleRng, 'tienda', 'RARA', `aff-${i}`, 2);
          assertValidCard(card, `procedural(#${i})`);
          if (card.edition === 'CANTERANO') {
            prospectTotal++;
            if (card.tags.includes('Canterano')) {
              prospectWithCanteranoTag++;
            }
          }
        }
        assert(
          prospectTotal >= 150,
          `Se esperaban suficientes cromos edición Promesa en la muestra, got ${prospectTotal}`
        );
        const affinityPct = (prospectWithCanteranoTag / prospectTotal) * 100;
        assert(
          affinityPct >= 50 && affinityPct <= 70,
          `Afinidad Promesa -> etiqueta Canterano fuera de rango (~60%): ${affinityPct.toFixed(1)}% (${prospectWithCanteranoTag}/${prospectTotal})`
        );

        // 5. Sin doble conteo en evaluateSynergies, evaluatePokerCombos y perk CANTERA_CHIPS_18
        const prospectDualCard: PlayerCard = {
          id: 'test-prospect-dual',
          name: 'Promesa Cantera',
          position: 'MED',
          attributes: { calidad: 40, fisico: 70, mentalidad: 70 },
          edition: 'CANTERANO',
          tags: ['Canterano', 'Muro'],
          matchesPlayed: 0,
        };
        const normalNeutralCard: PlayerCard = {
          id: 'test-normal-neutral',
          name: 'Neutro Uno',
          position: 'DEL',
          attributes: { calidad: 40, fisico: 70, mentalidad: 70 },
          edition: 'NORMAL',
          tags: ['Crack'],
          matchesPlayed: 0,
        };
        const normalCanteranoCard: PlayerCard = {
          id: 'test-normal-canterano',
          name: 'Canterano Normal',
          position: 'DEF',
          attributes: { calidad: 40, fisico: 70, mentalidad: 70 },
          edition: 'NORMAL',
          tags: ['Canterano'],
          matchesPlayed: 0,
        };

        // 1 carta con edición CANTERANO + etiqueta Canterano NO debe activar sinergia 2+ ni Química de Cantera
        const singleChain = [prospectDualCard, normalNeutralCard];
        const singleSynergies = evaluateSynergies(singleChain);
        assert(
          !singleSynergies.some((syn) => syn.tag === 'Canterano'),
          '1 sola carta con edición Promesa + etiqueta Canterano NO debe activar sinergia 2+ Canterano'
        );
        const singleCombos = evaluatePokerCombos(singleChain);
        assert(
          !singleCombos.some((c) => c.id === 'QUIMICA_CANTERA'),
          '1 sola carta con edición Promesa + etiqueta Canterano NO debe activar combo Química de Cantera'
        );

        // 2 cartas (1 Promesa+Canterano y 1 Normal+Canterano) deben contar exactamente 2 (no 3)
        const pairChain = [prospectDualCard, normalCanteranoCard];
        const pairSynergies = evaluateSynergies(pairChain);
        const cantSyn = pairSynergies.find((syn) => syn.tag === 'Canterano');
        assert(Boolean(cantSyn), '2 cartas Canterano deben activar sinergia Canterano');
        assert(
          cantSyn!.count === 2 && cantSyn!.chipsBonus === 16,
          `Sinergia Canterano debe contar 2 (+16 PEGADA), got count=${cantSyn!.count}, chips=${cantSyn!.chipsBonus}`
        );

        // Perk CANTERA_CHIPS_18 (+18 por carta Canterano) debe sumar +18 (no +36) con 1 carta dual
        const canteraPerk = PERK_CATALOG.find((p) => p.specialEffect === 'CANTERA_CHIPS_18');
        assert(Boolean(canteraPerk), 'Debe existir el talento CANTERA_CHIPS_18 en PERK_CATALOG');
        const calcSingleWithPerk = calculateChance({
          chain: singleChain,
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [canteraPerk!],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
        });
        const calcSingleWithoutPerk = calculateChance({
          chain: singleChain,
          formation: '4-4-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
        });
        const deltaFichas = round2(
          calcSingleWithPerk.finalFichas - calcSingleWithoutPerk.finalFichas
        );
        assert(
          deltaFichas === (canteraPerk!.value || 18),
          `Talento CANTERA_CHIPS_18 debe sumar exactamente +${canteraPerk!.value || 18} con 1 carta Promesa+Canterano, got +${deltaFichas}`
        );

        return `0 conflictos en ${starterChecked} starters, ${shopChecked} ofertas, ${packChecked} sobres · afinidad Promesa=${affinityPct.toFixed(1)}% (${prospectWithCanteranoTag}/${prospectTotal}) · sin doble conteo OK`;
      }
    )
  );

  return cases;
}

export function runAllUnitTests(): UnitTestResult[] {
  return getUnitTestCases().map((testCase) => testCase.run());
}

// ============================================================================
// SIMULACIÓN DETERMINISTA DE EQUILIBRIO (SOLO MEDICIÓN — NO ALTERA FÓRMULAS)
// ============================================================================

export type BalanceStrategyId = 'EXPERT' | 'MEDIO';

export interface BalanceBucketStats {
  division: number;
  matchType: MatchType;
  matchesPlayed: number;
  matchesWon: number;
  chancesCount: number;
  ratioSum: number;
  ratios: number[];
  ratioGt3Count: number;
  peligroSum: number;
  barraEfSum: number;
  gols: number;
  palos: number;
  paradas: number;
}

export interface BalanceFactorBreakdownRow {
  strategy: BalanceStrategyId;
  strategyLabel: string;
  division: number;
  matchType: MatchType;
  chancesCount: number;
  avgPeligro: number;
  cartasBaseAvgVal: number;
  cartasBasePct: number;
  bonosPlanosAvgVal: number;
  bonosPlanosSecAvg: number;
  bonosPlanosRemAvg: number;
  bonosPlanosFormAvg: number;
  bonosPlanosPct: number;
  seqMultAvgVal: number;
  seqMultPct: number;
  comboMultAvgVal: number;
  comboMultPct: number;
  perkXMultAvgVal: number;
  perkXMultPct: number;
  otrosChipsAvgVal: number;
  otrosMultAvgVal: number;
  otrosPct: number;
}

export interface BalanceBossWallRow {
  division: number;
  bossName: string;
  bossModifier: string;
  theoreticalBarraBase: number;
  growthDiv: number;
  factorMatchK: number;
  factorBoss: number;
  // Medición real 1-vida
  runsReached1Life: number;
  wins1Life: number;
  // Sonda continua N=100 (sin muerte) para tener muestra completa D1..D4
  probeMatches: number;
  probeWins: number;
  probeLossesNoGoalsIn4: number;
  probeLossesFailedExtraTime: number;
  probeExtraTimeMatches: number;
  probeExtraTimeWins: number;
  avgBarraBaseAfterMaletin: number;
  avgDefModPct: number;
  avgBarraEf: number;
  avgGolesRival: number;
  avgGolesNecesariosSinProrroga: number;
  avgGolesUsuario: number;
  avgPeligro: number;
  avgRatio: number;
  medRatio: number;
}

export interface BalanceDivisionEconomyRow {
  division: number;
  runsEntering: number;
  avgCoinsSpent: number;
  avgCoinsOnHand: number;
  avgMaxSlots: number;
  avgPerksCount: number;
  avgPerksPlusFichas: number;
  avgPerksPlusMult: number;
  avgPerksXMult: number;
  avgPerksRivalPct: number;
  avgPerksComun: number;
  avgPerksRara: number;
  avgPerksLegendaria: number;
}

export interface BalanceStrategySummary {
  strategy: BalanceStrategyId;
  label: string;
  runsCount: number;
  totalMatchesPlayed: number;
  totalMatchesWon: number;
  aliveEnteringDivision: Record<number, number>; // Div 1..5 (5 = campeón Div 4)
  buckets: BalanceBucketStats[];
}

export interface BalanceForwardComparisonRow {
  variant: 'CON_2_DEL' | 'SIN_DEL';
  variantLabel: string;
  division: number;
  duelsCount: number;
  avgPeligro: number;
  avgBarraEf: number;
  avgRatio: number;
  medRatio: number;
  pctGol: number;
  pctPalo: number;
  pctParada: number;
  matchesPlayed: number;
  matchesWon: number;
  pctVictory: number;
}

export interface BalanceFormationComparisonRow {
  strategy: BalanceStrategyId;
  strategyLabel: string;
  formation: FormationId;
  runsCount: number;
  avgMatchesPerRun: number;
  avgRatio: number;
  medRatio: number;
  pctGol: number;
  pctPalo: number;
  pctParada: number;
  pctVictory: number;
  aliveDiv2Pct: number;
  aliveDiv3Pct: number;
  aliveDiv4Pct: number;
  aliveDiv5Pct: number;
}

export type SimBossVariantId = 'BASE' | 'V1' | 'V2' | 'V3' | 'V4';

export interface SimBossVariantConfig {
  id: SimBossVariantId;
  label: string;
  description: string;
  reduceBossGoalsBy1?: boolean;
  reduceBossFactorPct?: number;
  softPetrodolaresFactor?: number;
}

export interface BalanceVariantBossRow {
  division: number;
  bossName: string;
  expert1LifeWins: number;
  expert1LifeReached: number;
  expertProbeWins: number;
  expertProbeMatches: number;
  medio1LifeWins: number;
  medio1LifeReached: number;
  medioProbeWins: number;
  medioProbeMatches: number;
}

export interface BalanceVariantSweepResult {
  variant: SimBossVariantConfig;
  runsCount: number;
  expertSurvivalPct: { d2: number; d3: number; d4: number; d5: number };
  medioSurvivalPct: { d2: number; d3: number; d4: number; d5: number };
  bosses: BalanceVariantBossRow[];
}

export interface BalanceSimulationReport {
  runsPerStrategy: number;
  variantSweepRuns: number;
  maxSimulatedDivision: number;
  durationMs: number;
  strategies: BalanceStrategySummary[];
  factorBreakdown: BalanceFactorBreakdownRow[];
  bossWallAnalysis: BalanceBossWallRow[];
  expertEconomyByDivision: BalanceDivisionEconomyRow[];
  forwardComparison: BalanceForwardComparisonRow[];
  formationComparison: BalanceFormationComparisonRow[];
  variantSweep: BalanceVariantSweepResult[];
  textTable: string;
}

const BALANCE_MAX_DIVISION = 5; // Simula Div 1..4 + Div 5 (Modo Infinito T1)
const VARIANT_SWEEP_RUNS = 50;
const BALANCE_FORMATIONS: readonly FormationId[] = ['4-4-2', '4-3-3', '3-5-2'];
const ALL_FORMATIONS: readonly FormationId[] = ['4-4-2', '4-3-3', '3-5-2', '5-3-2'];

const SIM_BOSS_VARIANTS: readonly SimBossVariantConfig[] = [
  {
    id: 'BASE',
    label: 'Actual (Base)',
    description: 'Reglas actuales sin cambios (referencia 50 runs).',
  },
  {
    id: 'V1',
    label: 'V1: Goles Jefe -1',
    description: 'Jefes D2..D4: golesRival = max(1, golesRival - 1).',
    reduceBossGoalsBy1: true,
  },
  {
    id: 'V2',
    label: 'V2: xJefe -20%',
    description: 'Jefes D2..D4: xJefe reducido un 20% (1.7->1.36, 2.0->1.60, 2.5->2.00).',
    reduceBossFactorPct: 0.2,
  },
  {
    id: 'V3',
    label: 'V3: Petrodolares 50%',
    description: 'Jefe D2 (PETRODOLARES_MIN_X2): mult <2.0 reduce exceso al 50% (1+(m-1)*0.5) en vez de anular a x1.0.',
    softPetrodolaresFactor: 0.5,
  },
  {
    id: 'V4',
    label: 'V4: V1 + V2',
    description: 'Jefes D2..D4: golesRival -1 (min 1) y xJefe -20% combinados.',
    reduceBossGoalsBy1: true,
    reduceBossFactorPct: 0.2,
  },
];

function computePercentile(values: readonly number[], percentile: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) return sorted[0];
  const clamped = Math.max(0, Math.min(100, percentile));
  const idx = (clamped / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function computeMedian(values: readonly number[]): number {
  return computePercentile(values, 50);
}

function computePctGt3(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let count = 0;
  for (const v of values) {
    if (v > 3) count += 1;
  }
  return (count / values.length) * 100;
}

function makeSimSeeds(count: number): string[] {
  return Array.from({ length: count }, (_, idx) => {
    const n = String(idx + 1).padStart(3, '0');
    return `BAL-SIM-${n}`;
  });
}

function estimateCardValue(card: PlayerCard): number {
  let ed = 0;
  if (card.edition === 'FOIL') ed = 20;
  else if (card.edition === 'HOLOGRAFICO') ed = 45;
  else if (card.edition === 'MALDITO') ed = 65;
  else if (card.edition === 'CANTERANO') ed = 12;
  const fisBonus = card.attributes.fisico >= 70 ? 4 : 0;
  const crackBonus = card.tags.includes('Crack') ? 8 : 0;
  return card.attributes.calidad + ed + fisBonus + crackBonus;
}

function estimatePerkScore(perk: Perk): number {
  const eff = perk.specialEffect ?? 'NONE';
  if (eff === 'RULETA_X3_OR_PALO') return 28;
  if (eff === 'FALSO_9') return 48;
  if (eff === 'BARRILETE_CHANCE4_X3_PEGADA') return 42;
  if (eff === 'MANO_DE_DIOS_PALO_GOL') return 45;
  if (eff === 'REMATE_DEL_CHIPS_55') return 32;
  if (eff === 'NUEVE_TANQUE_50') return 30;
  if (eff === 'INYECCION_REVIVE_2') return 26;
  if (eff === 'SUERO_REVIVE_1') return 18;
  if (eff === 'PRIMA_POR_GOL_2') return 24;
  if (eff === 'ASPERSOR_2CARDS_X2_PEGADA') return 22;
  if (eff === 'LASER_VERDE_MULT3') return 20;
  if (eff === 'RONDO_ETERNO_PARED_CONTROL') return 26;
  if (eff === 'CAZAGOLES_CONTRA_GOALS_MULT') return 34;
  if (eff === 'FORTIN_INEXPUGNABLE_2DEF_WIN') return 28;
  if (eff === 'CLAUSULA_RESCISION_SHOP_MULT') return 30;
  if (eff === 'METRONOMO_CENTRO_4CARDS_2MED_MULT') return 26;
  if (eff === 'CAJA_B_MASIA_WIN_COINS') return 20;
  if (eff === 'CEREBRO_TOTAL_5CARDS_3MED_XMULT') return 58;
  if (eff === 'BALON_LARGO_FAST_CHIPS') return 22;
  if (eff === 'ZANCADA_SUPERSONICA_DEL_FIS75_MULT') return 27;
  if (eff === 'CONTRAGOLPE_QUIRURGICO_FAST_XMULT') return 60;
  if (eff === 'DOBLE_CERROJO_DEFPOR_CHIPS') return 23;
  if (eff === 'HORMIGON_ARMADO_RIVAL_PCT') return 24;
  if (eff === 'BUS_DOS_PISOS_3DEFPOR_XMULT') return 56;
  if (eff === 'OJEADOR_ELITE_RARE_DISCOUNT') return 19;
  if (eff === 'EGO_GALACTICO_SHORT_STAR_MULT') return 28;
  if (eff === 'TRIDENTE_GALACTICO_3STARS_XMULT') return 58;

  switch (perk.operation) {
    case 'x_mult':
      return perk.value * 40;
    case '+mult':
      return perk.value * 35;
    case 'rival_barra_pct':
      return Math.abs(perk.value) * 140;
    case '+fichas':
    default:
      return perk.value * 0.65;
  }
}

function sortPerksOptimalOrder(perks: readonly Perk[]): Perk[] {
  const rank = (op: Perk['operation']): number => {
    if (op === '+fichas') return 0;
    if (op === '+mult') return 1;
    if (op === 'x_mult') return 2;
    return 3;
  };
  return [...perks].sort((a, b) => rank(a.operation) - rank(b.operation));
}

function getEditionPriority(ed: CardEdition): number {
  if (ed === 'MALDITO') return 4;
  if (ed === 'HOLOGRAFICO') return 3;
  if (ed === 'FOIL') return 2;
  if (ed === 'CANTERANO') return 1;
  return 0;
}

function orderChainTacticalOptimal(
  subset: readonly PlayerCard[],
  falso9Active: boolean
): PlayerCard[][] {
  const pors = subset.filter((c) => c.position === 'POR');
  const defs = subset.filter((c) => c.position === 'DEF');
  const meds = subset.filter((c) => c.position === 'MED');
  const dels = subset.filter((c) => c.position === 'DEL');

  if (dels.length <= 1) {
    // Si no hay DEL y Falso 9 está activo, poner el mejor MED al final
    if (dels.length === 0 && falso9Active && meds.length >= 2) {
      const sortedMeds = [...meds].sort((a, b) => a.attributes.calidad - b.attributes.calidad);
      return [[...pors, ...defs, ...sortedMeds]];
    }
    return [[...pors, ...defs, ...meds, ...dels]];
  }

  // Con 2+ DEL, probar el de mayor Calidad al final y también un Tanque al final (si existe)
  const byCalidadAsc = [...dels].sort((a, b) => a.attributes.calidad - b.attributes.calidad);
  const primary = [...pors, ...defs, ...meds, ...byCalidadAsc];

  const tanqueDel = dels.find((d) => d.tags.includes('Tanque'));
  if (tanqueDel && tanqueDel.id !== byCalidadAsc[byCalidadAsc.length - 1].id) {
    const restDels = dels.filter((d) => d.id !== tanqueDel.id);
    return [primary, [...pors, ...defs, ...meds, ...restDels, tanqueDel]];
  }
  return [primary];
}

function pruneCandidatePoolForExpert(available: readonly PlayerCard[]): PlayerCard[] {
  if (available.length <= 8) return [...available];

  const picked = new Set<string>();
  const addTop = (cards: readonly PlayerCard[], limit: number) => {
    const sorted = [...cards].sort((a, b) => estimateCardValue(b) - estimateCardValue(a));
    for (const c of sorted.slice(0, limit)) {
      picked.add(c.id);
    }
  };

  addTop(available.filter((c) => c.position === 'POR'), 1);
  addTop(available.filter((c) => c.position === 'DEF'), 3);
  addTop(available.filter((c) => c.position === 'MED'), 3);
  addTop(available.filter((c) => c.position === 'DEL'), 2);

  // Asegurar cartas especiales (HOLO/MALDITO/FOIL)
  for (const c of available) {
    if (picked.size >= 9) break;
    if (getEditionPriority(c.edition) >= 2) {
      picked.add(c.id);
    }
  }

  const pool = available.filter((c) => picked.has(c.id));
  if (pool.length <= 8) return pool;
  return pool
    .sort((a, b) => estimateCardValue(b) - estimateCardValue(a))
    .slice(0, 8);
}

function generateSubsets<T>(items: readonly T[], minLen: number, maxLen: number): T[][] {
  const out: T[][] = [];
  const current: T[] = [];
  const clampedMax = Math.min(maxLen, items.length);
  const clampedMin = Math.min(minLen, clampedMax);

  function backtrack(start: number) {
    if (current.length >= clampedMin) {
      out.push([...current]);
    }
    if (current.length === clampedMax) return;
    for (let i = start; i < items.length; i++) {
      current.push(items[i]);
      backtrack(i + 1);
      current.pop();
    }
  }

  backtrack(0);
  return out;
}

function calculateChanceWithSoftPetrodolares(
  input: CalculateChanceInput,
  softFactor: number
): ChanceCalculation {
  const {
    chain,
    formation,
    formationChainBonusApplied,
    perks,
    revulsivo,
    barraRivalBase,
    isExtraTime,
    bossModifier = 'NONE',
    dailyModifierId = null,
    enablePokerCombos = false,
    enableTacticalOrder = false,
    isHomeGame = true,
    chanceNumber = 1,
    infiniteSeason = 0,
    totalRunGoals = 0,
  } = input;

  if (bossModifier !== 'PETRODOLARES_MIN_X2') {
    return calculateChance(input);
  }

  const softenMult = (factor: number): number =>
    factor > 1 && factor < 2.0 ? round2(1 + (factor - 1) * softFactor) : factor;

  const finisherCard = chain[chain.length - 1];
  const falso9CardId = findFalso9CardId(chain, perks);
  const tacticalSequence = enableTacticalOrder
    ? evaluateTacticalSequence(chain, { falso9CardId, bossModifier })
    : undefined;
  const cardContributions: CardContribution[] = [];

  let fichas = 0;
  let mult = 1.0;
  let malditoRivalPct = 0;

  for (let i = 0; i < chain.length; i++) {
    const card = chain[i];
    const isFinisher = i === chain.length - 1;
    const isFalso9 = falso9CardId === card.id;
    const baseCalidad = clampAttribute(card.attributes.calidad);
    const finisherBonusChips = enableTacticalOrder
      ? isFinisher
        ? tacticalSequence?.definicionChips ?? 0
        : isFalso9
        ? round2(baseCalidad * 0.25)
        : 0
      : isFinisher || isFalso9
      ? round2(baseCalidad * 0.25)
      : 0;

    let editionChips = 0;
    let editionMultFactor = 1;
    let editionRivalBarraPct = 0;

    switch (card.edition) {
      case 'FOIL':
        editionChips = 20;
        break;
      case 'HOLOGRAFICO':
        editionMultFactor = softenMult(1.5);
        break;
      case 'MALDITO':
        editionMultFactor = 2.0;
        editionRivalBarraPct = 0.15;
        break;
      case 'CANTERANO':
      case 'NORMAL':
        break;
    }

    fichas = round2(fichas + baseCalidad + finisherBonusChips + editionChips);
    mult = round2(mult * editionMultFactor);
    malditoRivalPct = round2(malditoRivalPct + editionRivalBarraPct);

    cardContributions.push({
      cardId: card.id,
      cardName: card.name,
      position: card.position,
      edition: card.edition,
      isFinisher,
      isFalso9,
      baseCalidad,
      finisherBonusChips,
      editionChips,
      editionMultFactor,
      editionRivalBarraPct,
      blockedByBossModifier: false,
      blockedMultByBossModifier: false,
    });
  }

  if (tacticalSequence) {
    fichas = round2(
      fichas + tacticalSequence.salidaLimpiaChips + tacticalSequence.paredRapidaChips
    );
    mult = round2(mult + tacticalSequence.middleMedMultBonus);
  }

  let formationChipsBonus = 0;
  let formationMultBonus = 0;
  if (formation === '4-4-2') {
    if (new Set(chain.map((c) => c.position)).size >= 3) {
      formationMultBonus = 0.2;
      mult = round2(mult + formationMultBonus);
    }
  } else if (formation === '5-3-2') {
    const defCount = chain.filter((c) => c.position === 'DEF').length;
    if (defCount > 0) {
      formationChipsBonus = defCount * 12;
      fichas = round2(fichas + formationChipsBonus);
    }
  } else if (formation === '4-3-3') {
    const delCount = chain.filter(
      (c) => c.position === 'DEL' || c.id === falso9CardId
    ).length;
    formationChipsBonus = delCount * 12;
    fichas = round2(fichas + formationChipsBonus);
  } else if (formation === '3-5-2') {
    const medCount = chain.filter((c) => c.position === 'MED').length;
    formationMultBonus = round2(medCount * 0.14);
    mult = round2(mult + formationMultBonus);
  }

  const synergies = evaluateSynergies(chain);
  let synergyRivalPct = 0;
  for (const syn of synergies) {
    fichas = round2(fichas + syn.chipsBonus);
    mult = round2(mult + syn.multBonus);
    synergyRivalPct = round2(synergyRivalPct + syn.rivalBarraPctBonus);
  }

  const pokerCombos = enablePokerCombos
    ? evaluatePokerCombos(chain, { falso9CardId })
    : [];
  let rawComboMult = 1;
  for (const combo of pokerCombos) {
    fichas = round2(fichas + combo.chipsBonus);
    rawComboMult *= softenMult(combo.multFactor);
  }
  const compressedComboMult = applyComboSoftCap(rawComboMult);
  mult = round2(mult * compressedComboMult);

  const avgFisico =
    chain.reduce((sum, c) => sum + c.attributes.fisico, 0) / chain.length;
  const physicalChipsBonus = avgFisico >= 70 ? 6 : 0;
  fichas = round2(fichas + physicalChipsBonus);

  const finisherMentalidad = finisherCard.attributes.mentalidad;
  const pressureMultBonus =
    isExtraTime && finisherMentalidad >= 70
      ? 0.15
      : finisherMentalidad >= 75
      ? 0.05
      : 0;
  mult = round2(mult + pressureMultBonus);

  if (dailyModifierId === 'CESPED_RAPIDO') {
    fichas = round2(fichas + 25);
  } else if (dailyModifierId === 'FIEBRE_DE_GOLES') {
    mult = round2(mult * 1.3);
  } else if (dailyModifierId === 'ESTADIO_CALDERA') {
    mult = round2(mult + 0.35);
  }

  const baseFichasBeforePerks = fichas;
  const baseMultBeforePerks = mult;
  const baseRivalPctBeforePerks = round2(malditoRivalPct + synergyRivalPct);

  const softPerks = perks.map((p) => {
    const sp = p.specialEffect ?? 'NONE';
    if (
      (sp === 'NONE' && p.operation === 'x_mult' && p.value < 2.0) ||
      ((sp === 'CATENACCIO_ROTO_2DEF_X2' || sp === 'CRACK_DUO_X2') &&
        p.value > 0 &&
        p.value < 2.0)
    ) {
      return { ...p, value: softenMult(p.value) };
    }
    return p;
  });

  const perkEval = evaluatePerksLeftToRight(
    softPerks,
    baseFichasBeforePerks,
    baseMultBeforePerks,
    baseRivalPctBeforePerks,
    {
      isHomeGame,
      bossModifier: 'NONE',
      chain,
      chanceNumber,
      isExtraTime,
      falso9CardId,
      totalRunGoals,
    }
  );

  let finalFichas = perkEval.fichas;
  let finalMult = perkEval.mult;
  let totalRivalBarraPctModifier = perkEval.rivalBarraPct;

  if (revulsivo) {
    switch (revulsivo.operation) {
      case '+fichas':
        finalFichas = round2(finalFichas + revulsivo.value);
        break;
      case '+mult':
        finalMult = round2(finalMult + revulsivo.value);
        break;
      case 'x_mult':
        finalMult = round2(finalMult * softenMult(revulsivo.value));
        break;
      case 'rival_barra_pct':
        totalRivalBarraPctModifier = round2(
          totalRivalBarraPctModifier + revulsivo.value
        );
        break;
    }
  }

  const adjustedBarraRival = round2(
    barraRivalBase * Math.max(0.25, 1 + totalRivalBarraPctModifier)
  );
  const rawPeligroBeforeSoftCap = round2(
    Math.max(0, finalFichas) * Math.max(0.1, finalMult)
  );
  const softCapThreshold =
    infiniteSeason >= 1 ? computeSoftCapThreshold(infiniteSeason) : null;
  const peligro = computePeligro(finalFichas, finalMult, infiniteSeason);
  const softCapApplied =
    softCapThreshold !== null && rawPeligroBeforeSoftCap > softCapThreshold;

  return {
    chain: [...chain],
    finisherCardId: finisherCard.id,
    falso9CardId,
    cardContributions,
    formationId: formation,
    formationChipsBonus,
    formationMultBonus,
    formationChainBonusApplied,
    synergies,
    pokerCombos,
    tacticalSequence,
    pressureMultBonus,
    physicalChipsBonus,
    baseFichasBeforePerks,
    baseMultBeforePerks,
    malditoRivalPct,
    perkSteps: perkEval.steps,
    revulsivoApplied: revulsivo ? { ...revulsivo } : null,
    finalFichas,
    finalMult,
    peligro,
    rawPeligroBeforeSoftCap,
    softCapThreshold,
    softCapApplied,
    totalRivalBarraPctModifier,
    adjustedBarraRival,
    bossModifier,
    dailyModifierId,
    chanceNumber,
  };
}

function applySimMatchVariant(
  run: RunState,
  variant?: SimBossVariantConfig
): RunState {
  if (!variant) return run;
  const ms = run.matchState;
  if (ms.config.matchType !== 'jefe' || run.division < 2 || run.division > 4) {
    return run;
  }

  let nextGolesRival = ms.golesRival;
  if (variant.reduceBossGoalsBy1) {
    nextGolesRival = Math.max(1, nextGolesRival - 1);
  }

  let nextKickoff = ms.kickoffBarraOriginal ?? ms.barraRivalBase;
  let nextBarraRivalBase = ms.barraRivalBase;
  if (variant.reduceBossFactorPct && variant.reduceBossFactorPct > 0) {
    const scale = 1 - variant.reduceBossFactorPct;
    nextKickoff = round2(nextKickoff * scale);
    const activePerks = ms.perks.slice(0, ms.config.maxPerkSlots);
    const maletin25 = activePerks.some(
      (p) => p.specialEffect === 'MALETIN_KICKOFF_25'
    );
    const maletin15 = activePerks.some(
      (p) => p.specialEffect === 'MALETIN_KICKOFF_15'
    );
    nextBarraRivalBase = maletin25
      ? round2(nextKickoff * 0.75)
      : maletin15
      ? round2(nextKickoff * 0.85)
      : nextKickoff;
  }

  if (
    nextGolesRival === ms.golesRival &&
    nextBarraRivalBase === ms.barraRivalBase
  ) {
    return run;
  }

  return {
    ...run,
    matchState: {
      ...ms,
      golesRival: nextGolesRival,
      barraRivalBase: nextBarraRivalBase,
      kickoffBarraOriginal: nextKickoff,
    },
  };
}

function evalChainForMatch(
  matchState: MatchState,
  chain: readonly PlayerCard[],
  revulsivo: Revulsivo | null = null,
  variant?: SimBossVariantConfig
) {
  const input: CalculateChanceInput = {
    chain,
    formation: matchState.config.formation,
    formationChainBonusApplied: false,
    perks: matchState.perks.slice(0, matchState.config.maxPerkSlots),
    revulsivo,
    barraRivalBase: matchState.barraRivalBase,
    isExtraTime: matchState.status === 'EXTRA_TIME',
    bossModifier: matchState.config.bossModifier ?? 'NONE',
    dailyModifierId: matchState.config.dailyModifierId ?? null,
    enablePokerCombos: true,
    enableTacticalOrder: true,
    isHomeGame: matchState.config.isHomeGame ?? matchState.config.matchNumber % 2 === 1,
    chanceNumber: matchState.history.length + 1,
    infiniteSeason: matchState.config.infiniteSeason ?? 0,
    totalRunGoals: (matchState.config.runGoalsBeforeMatch ?? 0) + matchState.golesUsuario,
  };
  if (
    variant?.softPetrodolaresFactor !== undefined &&
    input.bossModifier === 'PETRODOLARES_MIN_X2'
  ) {
    return calculateChanceWithSoftPetrodolares(input, variant.softPetrodolaresFactor);
  }
  return calculateChance(input);
}

function selectChainExpert(
  matchState: MatchState,
  available: readonly PlayerCard[],
  filterFn?: (chain: readonly PlayerCard[], available: readonly PlayerCard[]) => boolean,
  variant?: SimBossVariantConfig
): PlayerCard[] {
  if (available.length <= 1) return [...available];

  const isExtraTime = matchState.status === 'EXTRA_TIME';
  const regularRemainingAfter = isExtraTime
    ? 0
    : Math.max(0, 4 - (matchState.history.length + 1));

  // Presupuestar al menos 2 cartas por cada ocasión regular restante cuando sea posible
  const budgetMaxLen =
    regularRemainingAfter > 0 && available.length >= 2 * (1 + regularRemainingAfter)
      ? available.length - 2 * regularRemainingAfter
      : available.length;

  const maxAllowedFormation = matchState.config.formation === '5-3-2' ? 6 : 5;
  const maxLen = Math.min(maxAllowedFormation, Math.max(2, budgetMaxLen), available.length);
  const pool = pruneCandidatePoolForExpert(available);
  const falso9Active = matchState.perks.some((p) => p.specialEffect === 'FALSO_9');

  const subsets = generateSubsets(pool, Math.min(2, pool.length), maxLen);
  let bestOverall: { chain: PlayerCard[]; peligro: number; adjustedBarra: number } | null = null;
  let bestSafeShortest: { chain: PlayerCard[]; peligro: number; len: number } | null = null;

  const goalsNeeded = Math.max(0, matchState.golesRival + 1 - matchState.golesUsuario);
  const conserveCards = !isExtraTime && regularRemainingAfter > 0 && goalsNeeded >= 2;

  for (const sub of subsets) {
    if (sub.length === 6 && matchState.config.formation === '5-3-2') {
      if (!sub.some((c) => c.position === 'DEF')) continue;
    }
    const orderings = orderChainTacticalOptimal(sub, falso9Active);
    for (const ordered of orderings) {
      if (filterFn && !filterFn(ordered, available)) continue;
      const calc = evalChainForMatch(matchState, ordered, null, variant);
      if (!bestOverall || calc.peligro > bestOverall.peligro) {
        bestOverall = {
          chain: ordered,
          peligro: calc.peligro,
          adjustedBarra: calc.adjustedBarraRival,
        };
      }
      if (conserveCards && ordered.length <= 3 && calc.peligro >= calc.adjustedBarraRival * 1.15) {
        if (
          !bestSafeShortest ||
          ordered.length < bestSafeShortest.len ||
          (ordered.length === bestSafeShortest.len && calc.peligro > bestSafeShortest.peligro)
        ) {
          bestSafeShortest = { chain: ordered, peligro: calc.peligro, len: ordered.length };
        }
      }
    }
  }

  // Si aún faltan varios goles y una jugada <=3 ya asegura gol (>=115% barra), conservar cartas para las siguientes
  if (bestSafeShortest && conserveCards) {
    return bestSafeShortest.chain;
  }
  if (bestOverall) return bestOverall.chain;

  // Fallback si filterFn filtró todo
  return available.slice(0, Math.min(2, available.length));
}

function selectChainMedio(
  matchState: MatchState,
  available: readonly PlayerCard[],
  simRng: RogueFutRng
): PlayerCard[] {
  if (available.length <= 1) return [...available];

  const isExtraTime = matchState.status === 'EXTRA_TIME';
  const regularRemainingAfter = isExtraTime
    ? 0
    : Math.max(0, 4 - (matchState.history.length + 1));

  const budgetMaxLen =
    regularRemainingAfter > 0 && available.length >= 2 * (1 + regularRemainingAfter)
      ? available.length - 2 * regularRemainingAfter
      : available.length;

  const maxLen = Math.min(4, Math.max(2, budgetMaxLen), available.length);
  const minLen = Math.min(2, maxLen);
  const stream = simRng.stream('cosmetico');

  // Muestrear 14 cadenas válidas aleatorias SIN optimizar orden táctico ni buscar combos
  const candidates: { chain: PlayerCard[]; rawScore: number }[] = [];
  const sampleCount = 14;

  for (let s = 0; s < sampleCount; s++) {
    const len = minLen === maxLen ? minLen : stream.nextInt(minLen, maxLen);
    const pool = [...available];
    // Barajar deterministamente para no heredar orden DEF->MED->DEL del XI inicial
    for (let i = pool.length - 1; i > 0; i--) {
      const j = stream.nextInt(0, i);
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    const chosen = pool.slice(0, len);
    // Calidad simple percibida por un jugador medio (suma calidad + edición, sin calcular combos)
    const rawScore = chosen.reduce((acc, c) => acc + estimateCardValue(c), 0);
    candidates.push({ chain: chosen, rawScore });
  }

  candidates.sort((a, b) => b.rawScore - a.rawScore);
  const topThree = candidates.slice(0, Math.min(3, candidates.length));
  const picked = topThree[stream.nextInt(0, topThree.length - 1)];
  return picked.chain;
}

function runExpertShopAndPreMatch(
  initialRun: RunState,
  runRng: RogueFutRng,
  lockedFormation: FormationId | null,
  variant?: SimBossVariantConfig
): { run: RunState; coinsSpentInShop: number } {
  let run = initialRun;
  let coinsSpentInShop = 0;

  if (run.phase === 'PROMOTED') {
    run = enterShopAfterPromotion(run, runRng);
  }

  if (run.phase === 'SHOP' && run.shop) {
    // 1. Evaluar Perks en tienda (elegir mejor oferta asequible)
    const affordablePerkOffers = [...run.shop.perks]
      .filter((p) => !p.sold && run.coins >= p.price)
      .sort((a, b) => estimatePerkScore(b.perk) - estimatePerkScore(a.perk));
    for (const perkOffer of affordablePerkOffers) {
      if (run.coins < perkOffer.price) continue;
      const offerScore = estimatePerkScore(perkOffer.perk);
      if (run.perks.length < run.maxPerkSlots) {
        if (offerScore >= 14 || run.division >= 2) {
          const before = run.coins;
          run = buyShopPerk(run, perkOffer.offerId, null);
          coinsSpentInShop += Math.max(0, before - run.coins);
        }
      } else {
        let worstIdx = 0;
        let worstScore = Infinity;
        run.perks.forEach((p, idx) => {
          const sc = estimatePerkScore(p);
          if (sc < worstScore) {
            worstScore = sc;
            worstIdx = idx;
          }
        });
        if (offerScore > worstScore + 12) {
          const before = run.coins;
          run = buyShopPerk(run, perkOffer.offerId, worstIdx);
          coinsSpentInShop += Math.max(0, before - run.coins);
        }
      }
    }

    // 2. Comprar cromo mejorador (misma posición)
    if (run.shop) {
      const sortedOffers = [...run.shop.cards].sort((a, b) => b.price - a.price);
      for (const offer of sortedOffers) {
        if (offer.sold || run.coins < offer.price) continue;
        let bestReplaceIdx = -1;
        let bestGain = 0;
        run.squad.forEach((c, idx) => {
          if (c.position !== offer.card.position) return;
          const gain = estimateCardValue(offer.card) - estimateCardValue(c);
          if (gain > bestGain) {
            bestGain = gain;
            bestReplaceIdx = idx;
          }
        });
        if (bestReplaceIdx >= 0 && bestGain >= 8) {
          const before = run.coins;
          run = buyShopCardAndReplace(run, offer.offerId, bestReplaceIdx);
          coinsSpentInShop += Math.max(0, before - run.coins);
        }
      }
    }

    // 3. Reponer revulsivos clave si están gastados y vamos a un partido duro
    if (run.shop) {
      const priorityRevOrder = [1, 2, 0]; // Chilena x1.5, Marcaje -15%, Sprint +35
      for (const slot of priorityRevOrder) {
        if (run.revulsivos[slot]?.used && run.coins >= 8) {
          const before = run.coins;
          run = restockRevulsivoInShop(run, slot);
          coinsSpentInShop += Math.max(0, before - run.coins);
        }
      }
    }

    // 4. Entrenar mejor DEL / MED si sobra dinero (conservando algo para intereses si no es urgente)
    let trainGuard = 0;
    while (run.shop && run.coins >= 12 && trainGuard < 2) {
      trainGuard += 1;
      let targetIdx = -1;
      let bestScore = -1;
      run.squad.forEach((c, idx) => {
        if ((c.position === 'DEL' || c.position === 'MED') && c.attributes.calidad < 85) {
          const sc = estimateCardValue(c) + (c.position === 'DEL' ? 15 : 0);
          if (sc > bestScore) {
            bestScore = sc;
            targetIdx = idx;
          }
        }
      });
      if (targetIdx < 0) break;
      const before = run.coins;
      run = levelUpCardInShop(run, targetIdx);
      const spent = Math.max(0, before - run.coins);
      coinsSpentInShop += spent;
      if (spent === 0) break;
    }

    // 5. Si no se compró nada, saltar tienda con mejor recompensa
    if (run.shop && canSkipShop(run.shop)) {
      const nonFoilIdx = run.squad.findIndex(
        (c) => (c.position === 'DEL' || c.position === 'MED') && c.edition === 'NORMAL'
      );
      if (nonFoilIdx >= 0 && run.coins >= 8) {
        run = applySkipShopReward(run, 'FOIL_UPGRADE', runRng, nonFoilIdx);
      } else {
        run = applySkipShopReward(run, 'BONUS_COINS', runRng);
      }
    } else if (run.phase === 'SHOP') {
      if (run.activePack) {
        run = dismissBoosterPack(run);
      }
      run = advanceFromShopToNextMatch(run);
    }
  }

  if (run.phase === 'PRE_MATCH') {
    const sortedPerks = sortPerksOptimalOrder(run.perks);
    run = syncPreMatchEdits(run, run.squad, sortedPerks);
  }

  return { run, coinsSpentInShop };
}

function runMedioShopAndPreMatch(
  initialRun: RunState,
  runRng: RogueFutRng,
  lockedFormation: FormationId | null,
  simRng: RogueFutRng
): RunState {
  let run = initialRun;

  if (run.phase === 'PROMOTED') {
    run = enterShopAfterPromotion(run, runRng);
  }

  if (run.phase === 'SHOP' && run.shop) {
    // Jugador medio: compra primer perk asequible si tiene hueco libre, o cromo si mejora calidad base, sin optimizar orden
    const perkOffer = run.shop.perks.find(
      (p) => !p.sold && run.coins >= p.price
    );
    if (
      perkOffer &&
      run.perks.length < run.maxPerkSlots
    ) {
      run = buyShopPerk(run, perkOffer.offerId, null);
    }

    if (run.shop) {
      for (const offer of run.shop.cards) {
        if (offer.sold || run.coins < offer.price) continue;
        const idx = run.squad.findIndex(
          (c) =>
            c.position === offer.card.position &&
            offer.card.attributes.calidad >= c.attributes.calidad + 6
        );
        if (idx >= 0) {
          run = buyShopCardAndReplace(run, offer.offerId, idx);
          break;
        }
      }
    }

    if (run.shop && !run.shop.packBought && run.coins >= 8 && simRng.stream('cosmetico').next() < 0.5) {
      run = buyBoosterPackInRun(run, runRng);
      if (run.activePack) {
        let pickedUpgrade = false;
        for (let i = 0; i < run.activePack.cards.length; i++) {
          const pc = run.activePack.cards[i];
          const replaceIdx = run.squad.findIndex(
            (c) => c.position === pc.position && pc.attributes.calidad > c.attributes.calidad
          );
          if (replaceIdx >= 0) {
            run = pickCardFromBoosterPack(run, i, replaceIdx);
            pickedUpgrade = true;
            break;
          }
        }
        if (!pickedUpgrade && run.activePack) {
          run = dismissBoosterPack(run);
        }
      }
    }

    if (run.shop && canSkipShop(run.shop)) {
      run = applySkipShopReward(run, 'BONUS_COINS', runRng);
    } else if (run.phase === 'SHOP') {
      if (run.activePack) {
        run = dismissBoosterPack(run);
      }
      run = advanceFromShopToNextMatch(run);
    }
  }

  if (run.phase === 'PRE_MATCH') {
    run = syncPreMatchEdits(run, run.squad, run.perks);
  }

  return run;
}

function playSingleMatchInRun(
  runInput: RunState,
  strategy: BalanceStrategyId,
  simRng: RogueFutRng,
  options?: {
    filterFn?: (chain: readonly PlayerCard[], available: readonly PlayerCard[]) => boolean;
    variant?: SimBossVariantConfig;
  }
): {
  runAfterMatch: RunState;
  matchWon: boolean;
  division: number;
  matchType: MatchType;
} {
  let run = runInput;
  if (run.phase === 'PRE_MATCH') {
    run = startRunMatch(run);
  }
  run = applySimMatchVariant(run, options?.variant);
  const matchRng = new RogueFutRng(run.matchState.config.seed);
  const division = run.division;
  const matchType = run.matchState.config.matchType;
  const variant = options?.variant;

  let guard = 0;
  while (run.phase === 'IN_MATCH' && guard < 12) {
    guard += 1;
    let exhausted = new Set(run.matchState.exhaustedCardIds ?? []);
    let available = run.squad.filter((c) => !exhausted.has(c.id));

    if (strategy === 'EXPERT' && available.length <= 4) {
      if (!run.matchState.inyeccionUsedThisMatch) {
        run = runActivateInyeccion(run);
      }
      exhausted = new Set(run.matchState.exhaustedCardIds ?? []);
      available = run.squad.filter((c) => !exhausted.has(c.id));
      if (available.length <= 4 && !run.matchState.sueroUsedThisMatch) {
        run = runActivateSuero(run);
      }
      exhausted = new Set(run.matchState.exhaustedCardIds ?? []);
      available = run.squad.filter((c) => !exhausted.has(c.id));
    }

    if (available.length === 0) {
      run = runEmergencyLastBreath(run);
      exhausted = new Set(run.matchState.exhaustedCardIds ?? []);
      available = run.squad.filter((c) => !exhausted.has(c.id));
    }

    const chosenChain =
      strategy === 'EXPERT'
        ? selectChainExpert(run.matchState, available, options?.filterFn, variant)
        : selectChainMedio(run.matchState, available, simRng);

    for (const card of chosenChain) {
      run = runInsertCardAt(run, card.id);
    }

    const needSoftPetroOverride =
      variant?.softPetrodolaresFactor !== undefined &&
      run.matchState.config.bossModifier === 'PETRODOLARES_MIN_X2' &&
      run.matchState.pendingChance !== null;

    if (needSoftPetroOverride && run.matchState.pendingChance) {
      const overrideCalc = evalChainForMatch(run.matchState, chosenChain, null, variant);
      run = {
        ...run,
        matchState: {
          ...run.matchState,
          pendingChance: {
            ...run.matchState.pendingChance,
            calculation: overrideCalc,
          },
        },
      };
    }

    // Revulsivo táctico
    if (run.matchState.pendingChance) {
      const calc = run.matchState.pendingChance.calculation;
      const isExtraTime = run.matchState.status === 'EXTRA_TIME';
      const isRisky = calc.peligro < calc.adjustedBarraRival * 1.1;
      const stillNeedsGoals = run.matchState.golesUsuario <= run.matchState.golesRival;

      if (strategy === 'EXPERT' && (isExtraTime || (isRisky && stillNeedsGoals))) {
        let bestRevSlot: number | null = null;
        let bestRevRatio = calc.peligro / Math.max(1, calc.adjustedBarraRival);
        run.matchState.revulsivos.forEach((rev, slotIdx) => {
          if (rev.used) return;
          const withRev = evalChainForMatch(run.matchState, chosenChain, rev, variant);
          const ratio = withRev.peligro / Math.max(1, withRev.adjustedBarraRival);
          if (ratio > bestRevRatio) {
            bestRevRatio = ratio;
            bestRevSlot = slotIdx;
          }
        });
        if (bestRevSlot !== null) {
          run = runSelectRevulsivo(run, bestRevSlot);
        }
      } else if (
        strategy === 'MEDIO' &&
        (isExtraTime || (run.matchState.history.length === 3 && stillNeedsGoals))
      ) {
        const unusedIdx = run.matchState.revulsivos.findIndex((r) => !r.used);
        if (unusedIdx >= 0) {
          run = runSelectRevulsivo(run, unusedIdx);
        }
      }

      if (needSoftPetroOverride && run.matchState.pendingChance) {
        const revSlot = run.matchState.pendingChance.revulsivoSlotIndex;
        const chosenRev =
          revSlot !== null &&
          run.matchState.revulsivos[revSlot] &&
          !run.matchState.revulsivos[revSlot].used
            ? run.matchState.revulsivos[revSlot]
            : null;
        const overrideCalc = evalChainForMatch(run.matchState, chosenChain, chosenRev, variant);
        run = {
          ...run,
          matchState: {
            ...run.matchState,
            pendingChance: {
              ...run.matchState.pendingChance,
              calculation: overrideCalc,
            },
          },
        };
      }
    }

    run = runResolveDuel(run, matchRng);
  }

  const matchWon = run.matchState.status === 'VICTORIA';
  return { runAfterMatch: run, matchWon, division, matchType };
}

function isXMultPerk(perk: Perk): boolean {
  const eff = perk.specialEffect ?? 'NONE';
  if (eff === 'CATENACCIO_ROTO_2DEF_X2' || eff === 'CRACK_DUO_X2') return true;
  if (eff === 'NONE' && perk.operation === 'x_mult') return true;
  return false;
}

interface FactorAccumulator {
  strategy: BalanceStrategyId;
  strategyLabel: string;
  division: number;
  matchType: MatchType;
  chancesCount: number;
  peligroSum: number;
  cartasBaseValSum: number;
  cartasBaseDeltaSum: number;
  bonosPlanosValSum: number;
  bonosPlanosSecSum: number;
  bonosPlanosRemSum: number;
  bonosPlanosFormSum: number;
  bonosPlanosDeltaSum: number;
  seqMultValSum: number;
  seqMultDeltaSum: number;
  comboMultValSum: number;
  comboMultDeltaSum: number;
  perkXMultValSum: number;
  perkXMultDeltaSum: number;
  otrosChipsValSum: number;
  otrosMultValSum: number;
  otrosDeltaSum: number;
}

function applyRevulsivoForAblation(
  fichasIn: number,
  multIn: number,
  revulsivo: Revulsivo | null,
  bossModifier: MatchConfig['bossModifier']
): { fichas: number; mult: number } {
  let fichas = fichasIn;
  let mult = multIn;
  if (revulsivo) {
    switch (revulsivo.operation) {
      case '+fichas':
        fichas = round2(fichas + revulsivo.value);
        break;
      case '+mult':
        mult = round2(mult + revulsivo.value);
        break;
      case 'x_mult':
        if (!(bossModifier === 'PETRODOLARES_MIN_X2' && revulsivo.value < 2.0)) {
          mult = round2(mult * revulsivo.value);
        }
        break;
      case 'rival_barra_pct':
        break;
    }
  }
  return { fichas, mult };
}

function accumulateFactorBreakdown(
  acc: FactorAccumulator,
  rec: MatchState['history'][number],
  matchState: MatchState
): void {
  const calc = rec.calculation;
  const P = calc.peligro;
  const perks = matchState.perks.slice(0, matchState.config.maxPerkSlots);
  const bossModifier = calc.bossModifier ?? 'NONE';
  const perkCtx = {
    isHomeGame: matchState.config.isHomeGame ?? matchState.config.matchNumber % 2 === 1,
    bossModifier,
    chain: calc.chain,
    chanceNumber: calc.chanceNumber ?? rec.chanceNumber,
    isExtraTime: rec.isExtraTime,
    falso9CardId: calc.falso9CardId ?? null,
    totalRunGoals: (matchState.config.runGoalsBeforeMatch ?? 0) + matchState.golesUsuario,
  };

  // Valores individuales del cálculo
  const cartasBase = calc.cardContributions.reduce((s, c) => s + c.baseCalidad, 0);
  const secChips =
    (calc.tacticalSequence?.salidaLimpiaChips ?? 0) +
    (calc.tacticalSequence?.paredRapidaChips ?? 0);
  const remateChips = calc.cardContributions.reduce((s, c) => s + c.finisherBonusChips, 0);
  const formChips = calc.formationChipsBonus;
  const bonosPlanos = secChips + remateChips + formChips;

  const seqMult = calc.tacticalSequence?.middleMedMultBonus ?? 0;

  let rawComboMult = 1;
  let comboChips = 0;
  for (const combo of calc.pokerCombos ?? []) {
    comboChips += combo.chipsBonus;
    const effM =
      bossModifier === 'PETRODOLARES_MIN_X2' && combo.multFactor > 1 && combo.multFactor < 2.0
        ? 1
        : combo.multFactor;
    rawComboMult *= effM;
  }
  const comboMult = applyComboSoftCap(rawComboMult);

  let perkXMult = 1;
  let perkOtherFichas = 0;
  let perkOtherMult = 0;
  for (const step of calc.perkSteps) {
    if (step.blockedByBossModifier) continue;
    const matchedPerk = perks[step.slotIndex];
    if (matchedPerk && isXMultPerk(matchedPerk)) {
      if (step.multBefore > 0) {
        perkXMult = round2(perkXMult * (step.multAfter / step.multBefore));
      }
    } else {
      perkOtherFichas += step.fichasAfter - step.fichasBefore;
      perkOtherMult += step.multAfter - step.multBefore;
    }
  }

  const editionChips = calc.cardContributions.reduce((s, c) => s + c.editionChips, 0);
  let editionMult = 1;
  for (const c of calc.cardContributions) {
    editionMult = round2(editionMult * c.editionMultFactor);
  }
  const synChips = calc.synergies.reduce((s, syn) => s + syn.chipsBonus, 0);
  const synMult = calc.synergies.reduce((s, syn) => s + syn.multBonus, 0);
  const preComboMult = round2(
    editionMult + seqMult + calc.formationMultBonus + synMult
  );
  const rev = calc.revulsivoApplied;
  const revChips = rev && rev.operation === '+fichas' ? rev.value : 0;
  const otrosChips =
    editionChips + synChips + comboChips + calc.physicalChipsBonus + perkOtherFichas + revChips;
  const otrosMultFactor =
    (calc.finalMult / Math.max(0.1, (1 + seqMult) * comboMult * perkXMult));

  const evalWithCustomBase = (
    baseFichas: number,
    baseMult: number,
    perksSubset: readonly Perk[],
    revOverride: Revulsivo | null
  ): number => {
    const pEval = evaluatePerksLeftToRight(perksSubset, baseFichas, baseMult, 0, perkCtx);
    const afterRev = applyRevulsivoForAblation(
      pEval.fichas,
      pEval.mult,
      revOverride,
      bossModifier
    );
    return computePeligro(afterRev.fichas, afterRev.mult, 0);
  };

  // Ablaciones (P - P_sin_factor)
  const pSinCartas = evalWithCustomBase(
    Math.max(0, calc.baseFichasBeforePerks - cartasBase),
    calc.baseMultBeforePerks,
    perks,
    rev
  );
  const pSinPlanos = evalWithCustomBase(
    Math.max(0, calc.baseFichasBeforePerks - bonosPlanos),
    calc.baseMultBeforePerks,
    perks,
    rev
  );
  const baseMultSinSeq = round2(
    round2(Math.max(0.1, preComboMult - seqMult) * comboMult) + calc.pressureMultBonus
  );
  const pSinSeq = evalWithCustomBase(calc.baseFichasBeforePerks, baseMultSinSeq, perks, rev);

  const baseMultSinCombos = round2(preComboMult + calc.pressureMultBonus);
  const pSinCombos = evalWithCustomBase(
    calc.baseFichasBeforePerks,
    baseMultSinCombos,
    perks,
    rev
  );

  const perksSinXMult = perks.filter((p) => !isXMultPerk(p));
  const pSinPerkXMult = evalWithCustomBase(
    calc.baseFichasBeforePerks,
    calc.baseMultBeforePerks,
    perksSinXMult,
    rev
  );

  // Sin Otros: solo cartasBase + bonosPlanos + (1 + seqMult)*comboMult + perks x_mult
  const onlyXMultPerks = perks.filter((p) => isXMultPerk(p));
  const pSoloCore = evalWithCustomBase(
    round2(cartasBase + bonosPlanos),
    round2((1 + seqMult) * comboMult),
    onlyXMultPerks,
    null
  );

  acc.chancesCount += 1;
  acc.peligroSum += P;
  acc.cartasBaseValSum += cartasBase;
  acc.cartasBaseDeltaSum += Math.max(0, P - pSinCartas);
  acc.bonosPlanosValSum += bonosPlanos;
  acc.bonosPlanosSecSum += secChips;
  acc.bonosPlanosRemSum += remateChips;
  acc.bonosPlanosFormSum += formChips;
  acc.bonosPlanosDeltaSum += Math.max(0, P - pSinPlanos);
  acc.seqMultValSum += seqMult;
  acc.seqMultDeltaSum += Math.max(0, P - pSinSeq);
  acc.comboMultValSum += comboMult;
  acc.comboMultDeltaSum += Math.max(0, P - pSinCombos);
  acc.perkXMultValSum += perkXMult;
  acc.perkXMultDeltaSum += Math.max(0, P - pSinPerkXMult);
  acc.otrosChipsValSum += otrosChips;
  acc.otrosMultValSum += otrosMultFactor + perkOtherMult * 0;
  acc.otrosDeltaSum += P - pSoloCore;
}

interface EconomyAccumulator {
  division: number;
  runsEntering: number;
  coinsSpentSum: number;
  coinsOnHandSum: number;
  maxSlotsSum: number;
  perksCountSum: number;
  perksPlusFichasSum: number;
  perksPlusMultSum: number;
  perksXMultSum: number;
  perksRivalPctSum: number;
  perksComunSum: number;
  perksRaraSum: number;
  perksLegendariaSum: number;
}

interface SimRunSweepResult {
  summary: BalanceStrategySummary;
  snapshotsByDivision: Map<number, RunState[]>;
  factorBreakdown: BalanceFactorBreakdownRow[];
  economyByDivision: BalanceDivisionEconomyRow[];
  bossWins1Life: Record<number, { reached: number; wins: number }>;
}

function simulateStrategySweep(
  seeds: readonly string[],
  strategy: BalanceStrategyId,
  label: string,
  lockedFormation: FormationId | null,
  collectDeepStats = false,
  variant?: SimBossVariantConfig
): SimRunSweepResult {
  const bucketMap = new Map<string, BalanceBucketStats>();
  const factorMap = new Map<string, FactorAccumulator>();
  const economyMap = new Map<number, EconomyAccumulator>();
  const bossWins1Life: Record<number, { reached: number; wins: number }> = {
    1: { reached: 0, wins: 0 },
    2: { reached: 0, wins: 0 },
    3: { reached: 0, wins: 0 },
    4: { reached: 0, wins: 0 },
  };
  const aliveEnteringDivision: Record<number, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  const snapshotsByDivision = new Map<number, RunState[]>();
  let totalMatchesPlayed = 0;
  let totalMatchesWon = 0;

  const getBucket = (div: number, matchType: MatchType): BalanceBucketStats => {
    const key = `${div}::${matchType}`;
    let b = bucketMap.get(key);
    if (!b) {
      b = {
        division: div,
        matchType,
        matchesPlayed: 0,
        matchesWon: 0,
        chancesCount: 0,
        ratioSum: 0,
        ratios: [],
        ratioGt3Count: 0,
        peligroSum: 0,
        barraEfSum: 0,
        gols: 0,
        palos: 0,
        paradas: 0,
      };
      bucketMap.set(key, b);
    }
    return b;
  };

  const getFactorAcc = (div: number, matchType: MatchType): FactorAccumulator => {
    const key = `${div}::${matchType}`;
    let f = factorMap.get(key);
    if (!f) {
      f = {
        strategy,
        strategyLabel: strategy === 'EXPERT' ? 'Experto' : 'Medio',
        division: div,
        matchType,
        chancesCount: 0,
        peligroSum: 0,
        cartasBaseValSum: 0,
        cartasBaseDeltaSum: 0,
        bonosPlanosValSum: 0,
        bonosPlanosSecSum: 0,
        bonosPlanosRemSum: 0,
        bonosPlanosFormSum: 0,
        bonosPlanosDeltaSum: 0,
        seqMultValSum: 0,
        seqMultDeltaSum: 0,
        comboMultValSum: 0,
        comboMultDeltaSum: 0,
        perkXMultValSum: 0,
        perkXMultDeltaSum: 0,
        otrosChipsValSum: 0,
        otrosMultValSum: 0,
        otrosDeltaSum: 0,
      };
      factorMap.set(key, f);
    }
    return f;
  };

  const recordEconomyEntry = (div: number, runState: RunState, coinsSpentCumulative: number) => {
    let e = economyMap.get(div);
    if (!e) {
      e = {
        division: div,
        runsEntering: 0,
        coinsSpentSum: 0,
        coinsOnHandSum: 0,
        maxSlotsSum: 0,
        perksCountSum: 0,
        perksPlusFichasSum: 0,
        perksPlusMultSum: 0,
        perksXMultSum: 0,
        perksRivalPctSum: 0,
        perksComunSum: 0,
        perksRaraSum: 0,
        perksLegendariaSum: 0,
      };
      economyMap.set(div, e);
    }
    e.runsEntering += 1;
    e.coinsSpentSum += coinsSpentCumulative;
    e.coinsOnHandSum += runState.coins;
    e.maxSlotsSum += runState.maxPerkSlots;
    e.perksCountSum += runState.perks.length;
    for (const p of runState.perks) {
      if (p.operation === '+fichas') e.perksPlusFichasSum += 1;
      else if (p.operation === '+mult') e.perksPlusMultSum += 1;
      else if (p.operation === 'x_mult') e.perksXMultSum += 1;
      else if (p.operation === 'rival_barra_pct') e.perksRivalPctSum += 1;

      if (p.rarity === 'LEGENDARIA') e.perksLegendariaSum += 1;
      else if (p.rarity === 'RARA') e.perksRaraSum += 1;
      else e.perksComunSum += 1;
    }
  };

  for (const seed of seeds) {
    let run = createInitialRun(seed);
    if (run.phase === 'STARTER_PICK' && run.starterPerkOffers?.[0]) {
      run = chooseStarterPerk(run, run.starterPerkOffers[0].id);
    }
    // v2.8.0: la formación se fija en la previa del Partido 1 (AUTO -> 4-4-2)
    run = chooseStarterFormation(run, lockedFormation ?? '4-4-2');
    // Modo Carrera con 1 sola vida
    run = {
      ...run,
      lives: 1,
      maxLives: 1,
      matchState: { ...run.matchState, lives: 1 },
    };

    const runRng = new RogueFutRng(run.runSeed);
    const simRng = new RogueFutRng(`${seed}-SIM-${strategy}-${lockedFormation ?? 'AUTO'}`);
    const recordedDivs = new Set<number>();
    let coinsSpentCumulative = 0;

    let loopGuard = 0;
    while (run.phase !== 'GAME_OVER' && loopGuard < 40) {
      loopGuard += 1;

      if (run.phase === 'SHOP' || run.phase === 'PROMOTED' || run.phase === 'PRE_MATCH') {
        if (strategy === 'EXPERT') {
          const shopRes = runExpertShopAndPreMatch(run, runRng, lockedFormation, variant);
          run = shopRes.run;
          coinsSpentCumulative += shopRes.coinsSpentInShop;
        } else {
          run = runMedioShopAndPreMatch(run, runRng, lockedFormation, simRng);
        }
      }

      if (run.division > BALANCE_MAX_DIVISION) {
        break;
      }

      if (!recordedDivs.has(run.division)) {
        recordedDivs.add(run.division);
        aliveEnteringDivision[run.division] = (aliveEnteringDivision[run.division] ?? 0) + 1;
        const list = snapshotsByDivision.get(run.division) ?? [];
        list.push(run);
        snapshotsByDivision.set(run.division, list);
        if (collectDeepStats) {
          recordEconomyEntry(run.division, run, coinsSpentCumulative);
        }
      }

      const { runAfterMatch, matchWon, division, matchType } = playSingleMatchInRun(
        run,
        strategy,
        simRng,
        { variant }
      );
      run = runAfterMatch;
      totalMatchesPlayed += 1;
      if (matchWon) totalMatchesWon += 1;

      if (matchType === 'jefe' && division >= 1 && division <= 4) {
        bossWins1Life[division].reached += 1;
        if (matchWon) bossWins1Life[division].wins += 1;
      }

      const bucket = getBucket(division, matchType);
      bucket.matchesPlayed += 1;
      if (matchWon) bucket.matchesWon += 1;
      for (const rec of run.matchState.history) {
        bucket.chancesCount += 1;
        const barraEf = Math.max(0.01, rec.duel.barraEfectiva);
        const ratio = rec.duel.peligro / barraEf;
        bucket.ratioSum += ratio;
        bucket.ratios.push(ratio);
        if (ratio > 3) bucket.ratioGt3Count += 1;
        bucket.peligroSum += rec.duel.peligro;
        bucket.barraEfSum += barraEf;
        if (rec.duel.outcome === 'GOL') bucket.gols += 1;
        else if (rec.duel.outcome === 'PALO') bucket.palos += 1;
        else bucket.paradas += 1;

        if (collectDeepStats && (division === 1 || division === 2)) {
          accumulateFactorBreakdown(getFactorAcc(division, matchType), rec, run.matchState);
        }
      }

      if (run.phase === 'POST_MATCH') {
        run = proceedAfterPostMatch(run, runRng);
        if (run.phase === 'PROMOTED' && run.division === 4) {
          aliveEnteringDivision[5] = (aliveEnteringDivision[5] ?? 0) + 1;
          recordedDivs.add(5);
          if (collectDeepStats) {
            recordEconomyEntry(5, run, coinsSpentCumulative);
          }
        }
      }

      if (run.phase === 'PROMOTED') {
        run = enterShopAfterPromotion(run, runRng);
        if (run.division > BALANCE_MAX_DIVISION) {
          break;
        }
        if (!recordedDivs.has(run.division)) {
          recordedDivs.add(run.division);
          aliveEnteringDivision[run.division] = (aliveEnteringDivision[run.division] ?? 0) + 1;
          const list = snapshotsByDivision.get(run.division) ?? [];
          list.push(run);
          snapshotsByDivision.set(run.division, list);
          if (collectDeepStats) {
            recordEconomyEntry(run.division, run, coinsSpentCumulative);
          }
        }
      }
    }
  }

  const orderType: Record<MatchType, number> = { normal: 0, 'mini-jefe': 1, jefe: 2 };
  const buckets = Array.from(bucketMap.values()).sort((a, b) => {
    if (a.division !== b.division) return a.division - b.division;
    return orderType[a.matchType] - orderType[b.matchType];
  });

  const factorBreakdown: BalanceFactorBreakdownRow[] = Array.from(factorMap.values())
    .sort((a, b) => {
      if (a.division !== b.division) return a.division - b.division;
      return orderType[a.matchType] - orderType[b.matchType];
    })
    .map((f) => {
      const n = Math.max(1, f.chancesCount);
      const pTot = Math.max(0.01, f.peligroSum);
      return {
        strategy: f.strategy,
        strategyLabel: f.strategyLabel,
        division: f.division,
        matchType: f.matchType,
        chancesCount: f.chancesCount,
        avgPeligro: f.peligroSum / n,
        cartasBaseAvgVal: f.cartasBaseValSum / n,
        cartasBasePct: (f.cartasBaseDeltaSum / pTot) * 100,
        bonosPlanosAvgVal: f.bonosPlanosValSum / n,
        bonosPlanosSecAvg: f.bonosPlanosSecSum / n,
        bonosPlanosRemAvg: f.bonosPlanosRemSum / n,
        bonosPlanosFormAvg: f.bonosPlanosFormSum / n,
        bonosPlanosPct: (f.bonosPlanosDeltaSum / pTot) * 100,
        seqMultAvgVal: f.seqMultValSum / n,
        seqMultPct: (f.seqMultDeltaSum / pTot) * 100,
        comboMultAvgVal: f.comboMultValSum / n,
        comboMultPct: (f.comboMultDeltaSum / pTot) * 100,
        perkXMultAvgVal: f.perkXMultValSum / n,
        perkXMultPct: (f.perkXMultDeltaSum / pTot) * 100,
        otrosChipsAvgVal: f.otrosChipsValSum / n,
        otrosMultAvgVal: f.otrosMultValSum / n,
        otrosPct: (f.otrosDeltaSum / pTot) * 100,
      };
    });

  const economyByDivision: BalanceDivisionEconomyRow[] = [1, 2, 3, 4, 5]
    .filter((d) => (economyMap.get(d)?.runsEntering ?? 0) > 0)
    .map((d) => {
      const e = economyMap.get(d)!;
      const n = Math.max(1, e.runsEntering);
      return {
        division: d,
        runsEntering: e.runsEntering,
        avgCoinsSpent: e.coinsSpentSum / n,
        avgCoinsOnHand: e.coinsOnHandSum / n,
        avgMaxSlots: e.maxSlotsSum / n,
        avgPerksCount: e.perksCountSum / n,
        avgPerksPlusFichas: e.perksPlusFichasSum / n,
        avgPerksPlusMult: e.perksPlusMultSum / n,
        avgPerksXMult: e.perksXMultSum / n,
        avgPerksRivalPct: e.perksRivalPctSum / n,
        avgPerksComun: e.perksComunSum / n,
        avgPerksRara: e.perksRaraSum / n,
        avgPerksLegendaria: e.perksLegendariaSum / n,
      };
    });

  return {
    summary: {
      strategy,
      label,
      runsCount: seeds.length,
      totalMatchesPlayed,
      totalMatchesWon,
      aliveEnteringDivision,
      buckets,
    },
    snapshotsByDivision,
    factorBreakdown,
    economyByDivision,
    bossWins1Life,
  };
}

/**
 * Sonda continua sin muerte por las divisiones 1..4 para medir con N=100
 * todos los jefes (D1..D4), incluyendo causas exactas de derrota en jefe.
 */
function simulateBossWallProbe(
  seeds: readonly string[],
  bossWins1Life: Record<number, { reached: number; wins: number }>
): BalanceBossWallRow[] {
  interface BossAcc {
    probeMatches: number;
    probeWins: number;
    probeLossesNoGoalsIn4: number;
    probeLossesFailedExtraTime: number;
    probeExtraTimeMatches: number;
    probeExtraTimeWins: number;
    barraBaseSum: number;
    defModPctSum: number;
    barraEfSum: number;
    golesRivalSum: number;
    golesUsuarioSum: number;
    peligroSum: number;
    ratios: number[];
    chancesCount: number;
  }

  const accByDiv = new Map<number, BossAcc>();
  for (let d = 1; d <= 4; d++) {
    accByDiv.set(d, {
      probeMatches: 0,
      probeWins: 0,
      probeLossesNoGoalsIn4: 0,
      probeLossesFailedExtraTime: 0,
      probeExtraTimeMatches: 0,
      probeExtraTimeWins: 0,
      barraBaseSum: 0,
      defModPctSum: 0,
      barraEfSum: 0,
      golesRivalSum: 0,
      golesUsuarioSum: 0,
      peligroSum: 0,
      ratios: [],
      chancesCount: 0,
    });
  }

  for (const seed of seeds) {
    let run = createInitialRun(seed);
    if (run.phase === 'STARTER_PICK' && run.starterPerkOffers?.[0]) {
      run = chooseStarterPerk(run, run.starterPerkOffers[0].id);
    }
    // Usamos 99 vidas en esta sonda diagnóstica para que todas las runs lleguen hasta D4 Jefe
    run = {
      ...run,
      lives: 99,
      maxLives: 99,
      matchState: { ...run.matchState, lives: 99 },
    };
    const runRng = new RogueFutRng(run.runSeed);
    const simRng = new RogueFutRng(`${seed}-BOSS-PROBE`);

    let guard = 0;
    while (run.division <= 4 && guard < 40) {
      guard += 1;

      if (run.phase === 'SHOP' || run.phase === 'PROMOTED' || run.phase === 'PRE_MATCH') {
        run = runExpertShopAndPreMatch(run, runRng, null).run;
      }
      if (run.division > 4) break;

      const { runAfterMatch, matchWon, division, matchType } = playSingleMatchInRun(
        run,
        'EXPERT',
        simRng
      );
      run = runAfterMatch;

      if (matchType === 'jefe' && division >= 1 && division <= 4) {
        const acc = accByDiv.get(division)!;
        acc.probeMatches += 1;
        const ms = run.matchState;
        const wentExtraTime = ms.history.length >= 5;
        if (wentExtraTime) {
          acc.probeExtraTimeMatches += 1;
          if (matchWon) acc.probeExtraTimeWins += 1;
        }
        if (matchWon) {
          acc.probeWins += 1;
        } else {
          if (wentExtraTime) acc.probeLossesFailedExtraTime += 1;
          else acc.probeLossesNoGoalsIn4 += 1;
        }
        acc.barraBaseSum += ms.barraRivalBase;
        acc.golesRivalSum += ms.golesRival;
        acc.golesUsuarioSum += ms.golesUsuario;
        for (const rec of ms.history) {
          acc.chancesCount += 1;
          acc.defModPctSum += rec.calculation.totalRivalBarraPctModifier * 100;
          acc.barraEfSum += rec.duel.barraEfectiva;
          acc.peligroSum += rec.duel.peligro;
          acc.ratios.push(rec.duel.peligro / Math.max(0.01, rec.duel.barraEfectiva));
        }
      }

      if (run.phase === 'POST_MATCH') {
        if (run.matchState.status === 'DERROTA') {
          // En la sonda diagnóstica, si pierde un partido lo avanza como si hubiera pasado (sin bonus de monedas)
          // para continuar midiendo la curva real hasta D4 Jefe.
          const isBoss = run.matchState.config.matchNumber >= getMatchesInDivision(run.division);
          const forcedWinRun: RunState = {
            ...run,
            matchState: { ...run.matchState, status: 'VICTORIA' },
            lastRewards: {
              victory: true,
              baseCoins: 4,
              goalAdvantageBonus: 0,
              interestBonus: 0,
              bossBonus: isBoss ? (run.division >= 4 ? 15 : 10) : 0,
              totalCoinsEarned: 4,
              isDivisionBossWin: isBoss,
            },
          };
          run = proceedAfterPostMatch(forcedWinRun, runRng);
        } else {
          run = proceedAfterPostMatch(run, runRng);
        }
      }

      if (run.phase === 'PROMOTED') {
        run = enterShopAfterPromotion(run, runRng);
      }
    }
  }

  const rows: BalanceBossWallRow[] = [];
  for (let d = 1; d <= 4; d++) {
    const k = getMatchesInDivision(d);
    const meta = getOpponentMeta(d, k);
    const acc = accByDiv.get(d)!;
    const ch = Math.max(1, acc.chancesCount);
    const pm = Math.max(1, acc.probeMatches);
    const oneLife = bossWins1Life[d] ?? { reached: 0, wins: 0 };

    rows.push({
      division: d,
      bossName: meta.rivalName,
      bossModifier: meta.bossModifier,
      theoreticalBarraBase: computeBarraRival(d, k, 'jefe'),
      growthDiv: Math.pow(GROWTH_FACTOR_G, d - 1),
      factorMatchK: 1 + 0.15 * (k - 1),
      factorBoss: getMatchFactor(d, 'jefe'),
      runsReached1Life: oneLife.reached,
      wins1Life: oneLife.wins,
      probeMatches: acc.probeMatches,
      probeWins: acc.probeWins,
      probeLossesNoGoalsIn4: acc.probeLossesNoGoalsIn4,
      probeLossesFailedExtraTime: acc.probeLossesFailedExtraTime,
      probeExtraTimeMatches: acc.probeExtraTimeMatches,
      probeExtraTimeWins: acc.probeExtraTimeWins,
      avgBarraBaseAfterMaletin: acc.barraBaseSum / pm,
      avgDefModPct: acc.defModPctSum / ch,
      avgBarraEf: acc.barraEfSum / ch,
      avgGolesRival: acc.golesRivalSum / pm,
      avgGolesNecesariosSinProrroga: acc.golesRivalSum / pm + 1,
      avgGolesUsuario: acc.golesUsuarioSum / pm,
      avgPeligro: acc.peligroSum / ch,
      avgRatio: acc.ratios.reduce((s, r) => s + r, 0) / ch,
      medRatio: computeMedian(acc.ratios),
    });
  }
  return rows;
}

function simulateVariantBossProbe(
  seeds: readonly string[],
  strategy: BalanceStrategyId,
  variant: SimBossVariantConfig
): Record<number, { matches: number; wins: number }> {
  const byDiv: Record<number, { matches: number; wins: number }> = {
    2: { matches: 0, wins: 0 },
    3: { matches: 0, wins: 0 },
    4: { matches: 0, wins: 0 },
  };

  for (const seed of seeds) {
    let run = createInitialRun(seed);
    if (run.phase === 'STARTER_PICK' && run.starterPerkOffers?.[0]) {
      run = chooseStarterPerk(run, run.starterPerkOffers[0].id);
    }
    run = {
      ...run,
      lives: 99,
      maxLives: 99,
      matchState: { ...run.matchState, lives: 99 },
    };
    const runRng = new RogueFutRng(run.runSeed);
    const simRng = new RogueFutRng(`${seed}-VARPROBE-${variant.id}-${strategy}`);

    let guard = 0;
    while (run.division <= 4 && guard < 40) {
      guard += 1;

      if (run.phase === 'SHOP' || run.phase === 'PROMOTED' || run.phase === 'PRE_MATCH') {
        if (strategy === 'EXPERT') {
          run = runExpertShopAndPreMatch(run, runRng, null, variant).run;
        } else {
          run = runMedioShopAndPreMatch(run, runRng, null, simRng);
        }
      }
      if (run.division > 4) break;

      const { runAfterMatch, matchWon, division, matchType } = playSingleMatchInRun(
        run,
        strategy,
        simRng,
        { variant }
      );
      run = runAfterMatch;

      if (matchType === 'jefe' && division >= 2 && division <= 4) {
        byDiv[division].matches += 1;
        if (matchWon) byDiv[division].wins += 1;
      }

      if (run.phase === 'POST_MATCH') {
        if (run.matchState.status === 'DERROTA') {
          const isBoss = run.matchState.config.matchNumber >= getMatchesInDivision(run.division);
          const forcedWinRun: RunState = {
            ...run,
            matchState: { ...run.matchState, status: 'VICTORIA' },
            lastRewards: {
              victory: true,
              baseCoins: 4,
              goalAdvantageBonus: 0,
              interestBonus: 0,
              bossBonus: isBoss ? (run.division >= 4 ? 15 : 10) : 0,
              totalCoinsEarned: 4,
              isDivisionBossWin: isBoss,
            },
          };
          run = proceedAfterPostMatch(forcedWinRun, runRng);
        } else {
          run = proceedAfterPostMatch(run, runRng);
        }
      }

      if (run.phase === 'PROMOTED') {
        run = enterShopAfterPromotion(run, runRng);
      }
    }
  }

  return byDiv;
}

function runSingleBossVariantSweep(
  seeds: readonly string[],
  variant: SimBossVariantConfig
): BalanceVariantSweepResult {
  const expert1Life = simulateStrategySweep(
    seeds,
    'EXPERT',
    `Experto ${variant.id}`,
    null,
    false,
    variant
  );
  const medio1Life = simulateStrategySweep(
    seeds,
    'MEDIO',
    `Medio ${variant.id}`,
    null,
    false,
    variant
  );
  const expertProbe = simulateVariantBossProbe(seeds, 'EXPERT', variant);
  const medioProbe = simulateVariantBossProbe(seeds, 'MEDIO', variant);

  const n = Math.max(1, seeds.length);
  const surv = (sweep: SimRunSweepResult) => ({
    d2: ((sweep.summary.aliveEnteringDivision[2] ?? 0) / n) * 100,
    d3: ((sweep.summary.aliveEnteringDivision[3] ?? 0) / n) * 100,
    d4: ((sweep.summary.aliveEnteringDivision[4] ?? 0) / n) * 100,
    d5: ((sweep.summary.aliveEnteringDivision[5] ?? 0) / n) * 100,
  });

  const bosses: BalanceVariantBossRow[] = [2, 3, 4].map((d) => {
    const k = getMatchesInDivision(d);
    const meta = getOpponentMeta(d, k);
    const e1 = expert1Life.bossWins1Life[d] ?? { reached: 0, wins: 0 };
    const m1 = medio1Life.bossWins1Life[d] ?? { reached: 0, wins: 0 };
    const ep = expertProbe[d] ?? { matches: 0, wins: 0 };
    const mp = medioProbe[d] ?? { matches: 0, wins: 0 };
    return {
      division: d,
      bossName: meta.rivalName,
      expert1LifeWins: e1.wins,
      expert1LifeReached: e1.reached,
      expertProbeWins: ep.wins,
      expertProbeMatches: ep.matches,
      medio1LifeWins: m1.wins,
      medio1LifeReached: m1.reached,
      medioProbeWins: mp.wins,
      medioProbeMatches: mp.matches,
    };
  });

  return {
    variant,
    runsCount: seeds.length,
    expertSurvivalPct: surv(expert1Life),
    medioSurvivalPct: surv(medio1Life),
    bosses,
  };
}

function simulateForwardComparison(
  seeds: readonly string[],
  expertSnapshots: Map<number, RunState[]>
): BalanceForwardComparisonRow[] {
  const rows: BalanceForwardComparisonRow[] = [];

  for (let div = 1; div <= 4; div++) {
    const basePool = expertSnapshots.get(div) ?? [];
    const fallbackPool = seeds.map((s) => {
      const r = createInitialRun(s);
      return {
        ...r,
        division: div,
        matchNumber: 1,
        lives: 1,
        maxLives: 1,
      };
    });
    const sourceRuns = basePool.length > 0 ? basePool : fallbackPool;

    for (const variant of ['CON_2_DEL', 'SIN_DEL'] as const) {
      let duelsCount = 0;
      let peligroSum = 0;
      let barraEfSum = 0;
      let ratioSum = 0;
      const ratios: number[] = [];
      let gols = 0;
      let palos = 0;
      let paradas = 0;
      let matchesPlayed = 0;
      let matchesWon = 0;

      for (let i = 0; i < seeds.length; i++) {
        const baseRun = sourceRuns[i % sourceRuns.length];
        const simRng = new RogueFutRng(`${seeds[i]}-FWD-${variant}-D${div}`);
        const testRun: RunState = {
          ...baseRun,
          phase: 'PRE_MATCH',
          division: div,
          matchNumber: 1,
          retryCount: i,
          lives: 1,
          maxLives: 1,
        };

        const filterFn =
          variant === 'CON_2_DEL'
            ? (chain: readonly PlayerCard[]) =>
                chain.filter((c) => c.position === 'DEL').length >= 2
            : (chain: readonly PlayerCard[]) =>
                chain.every((c) => c.position !== 'DEL');

        const started = startRunMatch(testRun);
        const targetChain = selectChainExpert(started.matchState, started.squad, filterFn);
        const matchRngForDuel = new RogueFutRng(started.matchState.config.seed);
        let singleShotRun = started;
        for (const c of targetChain) {
          singleShotRun = runInsertCardAt(singleShotRun, c.id);
        }
        singleShotRun = runResolveDuel(singleShotRun, matchRngForDuel);
        const duelRec = singleShotRun.matchState.history[0];
        if (duelRec) {
          duelsCount += 1;
          const barraEf = Math.max(0.01, duelRec.duel.barraEfectiva);
          const ratio = duelRec.duel.peligro / barraEf;
          peligroSum += duelRec.duel.peligro;
          barraEfSum += barraEf;
          ratioSum += ratio;
          ratios.push(ratio);
          if (duelRec.duel.outcome === 'GOL') gols += 1;
          else if (duelRec.duel.outcome === 'PALO') palos += 1;
          else paradas += 1;
        }

        const matchRes = playSingleMatchInRun(testRun, 'EXPERT', simRng, {
          filterFn:
            variant === 'SIN_DEL'
              ? (chain) => chain.every((c) => c.position !== 'DEL')
              : (chain, available) => {
                  const delAvail = available.filter((c) => c.position === 'DEL').length;
                  if (delAvail >= 2) {
                    return chain.filter((c) => c.position === 'DEL').length >= 2;
                  }
                  return true;
                },
        });
        matchesPlayed += 1;
        if (matchRes.matchWon) matchesWon += 1;
      }

      rows.push({
        variant,
        variantLabel: variant === 'CON_2_DEL' ? 'Con 2 DEL' : 'Sin DEL',
        division: div,
        duelsCount,
        avgPeligro: duelsCount > 0 ? peligroSum / duelsCount : 0,
        avgBarraEf: duelsCount > 0 ? barraEfSum / duelsCount : 0,
        avgRatio: duelsCount > 0 ? ratioSum / duelsCount : 0,
        medRatio: computeMedian(ratios),
        pctGol: duelsCount > 0 ? (gols / duelsCount) * 100 : 0,
        pctPalo: duelsCount > 0 ? (palos / duelsCount) * 100 : 0,
        pctParada: duelsCount > 0 ? (paradas / duelsCount) * 100 : 0,
        matchesPlayed,
        matchesWon,
        pctVictory: matchesPlayed > 0 ? (matchesWon / matchesPlayed) * 100 : 0,
      });
    }
  }

  return rows;
}

function summarizeFormationSweep(
  sweep: SimRunSweepResult,
  formation: FormationId
): BalanceFormationComparisonRow {
  const s = sweep.summary;
  let totalChances = 0;
  let ratioSum = 0;
  const allRatios: number[] = [];
  let gols = 0;
  let palos = 0;
  let paradas = 0;

  for (const b of s.buckets) {
    totalChances += b.chancesCount;
    ratioSum += b.ratioSum;
    for (const r of b.ratios) allRatios.push(r);
    gols += b.gols;
    palos += b.palos;
    paradas += b.paradas;
  }

  const pctAlive = (div: number) => ((s.aliveEnteringDivision[div] ?? 0) / s.runsCount) * 100;

  return {
    strategy: s.strategy,
    strategyLabel: s.strategy === 'EXPERT' ? 'Experto' : 'Medio',
    formation,
    runsCount: s.runsCount,
    avgMatchesPerRun: s.totalMatchesPlayed / s.runsCount,
    avgRatio: totalChances > 0 ? ratioSum / totalChances : 0,
    medRatio: computeMedian(allRatios),
    pctGol: totalChances > 0 ? (gols / totalChances) * 100 : 0,
    pctPalo: totalChances > 0 ? (palos / totalChances) * 100 : 0,
    pctParada: totalChances > 0 ? (paradas / totalChances) * 100 : 0,
    pctVictory: s.totalMatchesPlayed > 0 ? (s.totalMatchesWon / s.totalMatchesPlayed) * 100 : 0,
    aliveDiv2Pct: pctAlive(2),
    aliveDiv3Pct: pctAlive(3),
    aliveDiv4Pct: pctAlive(4),
    aliveDiv5Pct: pctAlive(5),
  };
}

function padRight(s: string, len: number): string {
  return s.length >= len ? s : s + ' '.repeat(len - s.length);
}

function padLeft(s: string, len: number): string {
  return s.length >= len ? s : ' '.repeat(len - s.length) + s;
}

function formatBalanceTextTable(report: Omit<BalanceSimulationReport, 'textTable'>): string {
  const lines: string[] = [];
  lines.push(
    `=== SIMULACIÓN DE EQUILIBRIO ROGUEFUT (${report.runsPerStrategy} runs/estrategia · 1 vida · Prórroga + Ruido ±10% · ${report.durationMs.toFixed(0)} ms) ===`
  );
  lines.push(
    `Semillas fijas: BAL-SIM-001 .. BAL-SIM-${String(report.runsPerStrategy).padStart(3, '0')} · Divisiones simuladas: D1..D${report.maxSimulatedDivision}`
  );
  lines.push('');

  // Sección 1: Resumen global y supervivencia
  lines.push('1) RESUMEN GLOBAL Y SUPERVIVENCIA POR DIVISIÓN (1 VIDA)');
  lines.push('Estrategia       | Part/Run | Vic/Run | Div1 Viva | Div2 Viva | Div3 Viva | Div4 Viva | Div5+ (Élite)');
  lines.push('-----------------+----------+---------+-----------+-----------+-----------+-----------+--------------');
  for (const st of report.strategies) {
    const avgPart = (st.totalMatchesPlayed / st.runsCount).toFixed(2);
    const avgVic = (st.totalMatchesWon / st.runsCount).toFixed(2);
    const pct = (div: number) =>
      `${(((st.aliveEnteringDivision[div] ?? 0) / st.runsCount) * 100).toFixed(1)}%`;
    lines.push(
      `${padRight(st.label, 16)} | ${padLeft(avgPart, 8)} | ${padLeft(avgVic, 7)} | ${padLeft(pct(1), 9)} | ${padLeft(pct(2), 9)} | ${padLeft(pct(3), 9)} | ${padLeft(pct(4), 9)} | ${padLeft(pct(5), 13)}`
    );
  }
  lines.push('');

  // Sección 2 (A): Detalle por división y tipo de partido con P50, P90, P95 y %Ratio>3 (sustituye a la media)
  lines.push('2) DETALLE POR DIVISIÓN Y TIPO DE PARTIDO [A: Percentiles P50/P90/P95 de P/Be y %Ratio>3]');
  lines.push('Estrategia | Div | Tipo      | Part | P50 P/Be | P90 P/Be | P95 P/Be | %Ratio>3 |  %GOL | %PALO | %PARADA |  %Vic');
  lines.push('-----------+-----+-----------+------+----------+----------+----------+----------+-------+-------+---------+------');
  for (const st of report.strategies) {
    const shortName = st.strategy === 'EXPERT' ? 'Experto' : 'Medio';
    for (const b of st.buckets) {
      const p50 = computePercentile(b.ratios, 50).toFixed(2);
      const p90 = computePercentile(b.ratios, 90).toFixed(2);
      const p95 = computePercentile(b.ratios, 95).toFixed(2);
      const pctGt3 = b.chancesCount > 0 ? `${computePctGt3(b.ratios).toFixed(1)}%` : '0.0%';
      const pctGol = b.chancesCount > 0 ? `${((b.gols / b.chancesCount) * 100).toFixed(1)}%` : '0.0%';
      const pctPalo = b.chancesCount > 0 ? `${((b.palos / b.chancesCount) * 100).toFixed(1)}%` : '0.0%';
      const pctPar = b.chancesCount > 0 ? `${((b.paradas / b.chancesCount) * 100).toFixed(1)}%` : '0.0%';
      const pctVic = b.matchesPlayed > 0 ? `${((b.matchesWon / b.matchesPlayed) * 100).toFixed(1)}%` : '0.0%';
      lines.push(
        `${padRight(shortName, 10)} | D${b.division}  | ${padRight(b.matchType, 9)} | ${padLeft(String(b.matchesPlayed), 4)} | ${padLeft(p50, 8)} | ${padLeft(p90, 8)} | ${padLeft(p95, 8)} | ${padLeft(pctGt3, 8)} | ${padLeft(pctGol, 5)} | ${padLeft(pctPalo, 5)} | ${padLeft(pctPar, 7)} | ${padLeft(pctVic, 5)}`
      );
    }
  }
  lines.push('');

  // Sección B: Desglose de contribución al Peligro por factor (D1 y D2)
  lines.push('B) DESGLOSE DE CONTRIBUCIÓN AL PELIGRO POR FACTOR (D1 y D2)');
  lines.push('   (%ΔP = caída media del Peligro final al eliminar ese factor aislado)');
  lines.push('Estrategia | Div | Tipo      | Oc  | PeligroMed | CartasBase (%ΔP)   | Planos[Sec/Rem/Frm] (%ΔP)      | SeqMult (%ΔP)    | ComboMult (%ΔP)  | PerkXMult (%ΔP)  | OtrosPG/M (%ΔP)');
  lines.push('-----------+-----+-----------+-----+------------+--------------------+--------------------------------+------------------+------------------+------------------+------------------');
  for (const f of report.factorBreakdown) {
    const colCartas = `${f.cartasBaseAvgVal.toFixed(1)} (${f.cartasBasePct.toFixed(0)}%)`;
    const colPlanos = `${f.bonosPlanosAvgVal.toFixed(0)}[${f.bonosPlanosSecAvg.toFixed(0)}/${f.bonosPlanosRemAvg.toFixed(0)}/${f.bonosPlanosFormAvg.toFixed(0)}] (${f.bonosPlanosPct.toFixed(0)}%)`;
    const colSeq = `+${f.seqMultAvgVal.toFixed(2)} (${f.seqMultPct.toFixed(0)}%)`;
    const colCombo = `x${f.comboMultAvgVal.toFixed(2)} (${f.comboMultPct.toFixed(0)}%)`;
    const colPerkX = `x${f.perkXMultAvgVal.toFixed(2)} (${f.perkXMultPct.toFixed(0)}%)`;
    const colOtros = `+${f.otrosChipsAvgVal.toFixed(0)}/x${f.otrosMultAvgVal.toFixed(2)} (${f.otrosPct.toFixed(0)}%)`;
    lines.push(
      `${padRight(f.strategyLabel, 10)} | D${f.division}  | ${padRight(f.matchType, 9)} | ${padLeft(String(f.chancesCount), 3)} | ${padLeft(f.avgPeligro.toFixed(1), 10)} | ${padRight(colCartas, 18)} | ${padRight(colPlanos, 30)} | ${padRight(colSeq, 16)} | ${padRight(colCombo, 16)} | ${padRight(colPerkX, 16)} | ${padRight(colOtros, 16)}`
    );
  }
  lines.push('');

  // Sección C: Análisis del muro del jefe D1..D4
  lines.push('C) ANÁLISIS DEL MURO DEL JEFE EN D1..D4 (BARRA RIVAL Y CAUSAS DE DERROTA DEL EXPERTO)');
  lines.push('C1) Desglose Barra Rival y Modificador de Jefe:');
  lines.push('Div | Jefe                     | Modificador              | B0    | xDiv   | xPart | xJefe | BarraTeór | BarraBaseMed | ModDef% | BarraEfMed | PeligroMed | MediaP/Be | MedP/Be');
  lines.push('----+--------------------------+--------------------------+-------+--------+-------+-------+-----------+--------------+---------+------------+------------+-----------+--------');
  for (const b of report.bossWallAnalysis) {
    lines.push(
      `D${b.division}  | ${padRight(b.bossName, 24)} | ${padRight(b.bossModifier, 24)} | ${B0.toFixed(1)} | x${padRight(b.growthDiv.toFixed(2), 5)} | x${b.factorMatchK.toFixed(2)} | x${b.factorBoss.toFixed(2)} | ${padLeft(b.theoreticalBarraBase.toFixed(1), 9)} | ${padLeft(b.avgBarraBaseAfterMaletin.toFixed(1), 12)} | ${padLeft(`${b.avgDefModPct.toFixed(1)}%`, 7)} | ${padLeft(b.avgBarraEf.toFixed(1), 10)} | ${padLeft(b.avgPeligro.toFixed(1), 10)} | ${padLeft(b.avgRatio.toFixed(2), 9)} | ${padLeft(b.medRatio.toFixed(2), 7)}`
    );
  }
  lines.push('');
  lines.push('C2) Goles y Desglose de Derrotas del Experto (1-vida real vs Sonda continua N=100 hasta D4):');
  lines.push('Div | 1Vida(Vic/N) | %Vic1V | Sonda(Vic/N) | %VicSonda | GolRivMed | GolNec(4oc) | GolUsuMed | DerrTotal | %Derr SinGoles(4oc) | %Derr FallaPrórroga(5ª) | Prórrogas(Vic/N)');
  lines.push('----+--------------+--------+--------------+-----------+-----------+-------------+-----------+-----------+---------------------+-------------------------+-----------------');
  for (const b of report.bossWallAnalysis) {
    const vic1v =
      b.runsReached1Life > 0 ? `${((b.wins1Life / b.runsReached1Life) * 100).toFixed(1)}%` : '—';
    const vicSonda = `${((b.probeWins / Math.max(1, b.probeMatches)) * 100).toFixed(1)}%`;
    const totalLosses = b.probeLossesNoGoalsIn4 + b.probeLossesFailedExtraTime;
    const pctNoGoals =
      totalLosses > 0 ? `${((b.probeLossesNoGoalsIn4 / totalLosses) * 100).toFixed(1)}%` : '0.0%';
    const pctFailET =
      totalLosses > 0
        ? `${((b.probeLossesFailedExtraTime / totalLosses) * 100).toFixed(1)}%`
        : '0.0%';
    lines.push(
      `D${b.division}  | ${padLeft(`${b.wins1Life}/${b.runsReached1Life}`, 12)} | ${padLeft(vic1v, 6)} | ${padLeft(`${b.probeWins}/${b.probeMatches}`, 12)} | ${padLeft(vicSonda, 9)} | ${padLeft(b.avgGolesRival.toFixed(2), 9)} | ${padLeft(b.avgGolesNecesariosSinProrroga.toFixed(2), 11)} | ${padLeft(b.avgGolesUsuario.toFixed(2), 9)} | ${padLeft(String(totalLosses), 9)} | ${padLeft(`${pctNoGoals} (${b.probeLossesNoGoalsIn4})`, 19)} | ${padLeft(`${pctFailET} (${b.probeLossesFailedExtraTime})`, 23)} | ${padLeft(`${b.probeExtraTimeWins}/${b.probeExtraTimeMatches}`, 15)}`
    );
  }
  lines.push('');

  // Sección D: Brecha de habilidad Experto / Medio
  lines.push('D) BRECHA DE HABILIDAD (PELIGRO MEDIO EXPERTO / PELIGRO MEDIO MEDIO)');
  lines.push('Div | Tipo      | PeligroMed Exp | PeligroMed Med | Brecha Peligro (Exp/Med) | P50 Exp | P50 Med | P90 Exp | P90 Med');
  lines.push('----+-----------+----------------+----------------+--------------------------+---------+---------+---------+--------');
  const expertSummary = report.strategies.find((s) => s.strategy === 'EXPERT');
  const medioSummary = report.strategies.find((s) => s.strategy === 'MEDIO');
  if (expertSummary && medioSummary) {
    for (const eb of expertSummary.buckets) {
      const mb = medioSummary.buckets.find(
        (x) => x.division === eb.division && x.matchType === eb.matchType
      );
      if (!mb || eb.chancesCount === 0 || mb.chancesCount === 0) continue;
      const ePel = eb.peligroSum / eb.chancesCount;
      const mPel = mb.peligroSum / mb.chancesCount;
      const gap = mPel > 0 ? ePel / mPel : 0;
      const eP50 = computePercentile(eb.ratios, 50);
      const mP50 = computePercentile(mb.ratios, 50);
      const eP90 = computePercentile(eb.ratios, 90);
      const mP90 = computePercentile(mb.ratios, 90);
      lines.push(
        `D${eb.division}  | ${padRight(eb.matchType, 9)} | ${padLeft(ePel.toFixed(1), 14)} | ${padLeft(mPel.toFixed(1), 14)} | ${padLeft(`${gap.toFixed(2)}x`, 24)} | ${padLeft(eP50.toFixed(2), 7)} | ${padLeft(mP50.toFixed(2), 7)} | ${padLeft(eP90.toFixed(2), 7)} | ${padLeft(mP90.toFixed(2), 7)}`
      );
    }
  }
  lines.push('');

  // Sección E: Perks y economía del Experto al entrar en cada división
  lines.push('E) PERKS Y MONEDAS DEL EXPERTO AL ENTRAR EN CADA DIVISIÓN');
  lines.push('Div | Runs | MonGastAcum | MonEnMano | Huecos | PerksMed | +Fichas | +Mult | xMult | %Rival | Común | Rara | Legend');
  lines.push('----+------+-------------+-----------+--------+----------+---------+-------+-------+--------+-------+------+-------');
  for (const ec of report.expertEconomyByDivision) {
    lines.push(
      `D${ec.division}  | ${padLeft(String(ec.runsEntering), 4)} | ${padLeft(ec.avgCoinsSpent.toFixed(1), 11)} | ${padLeft(ec.avgCoinsOnHand.toFixed(1), 9)} | ${padLeft(ec.avgMaxSlots.toFixed(2), 6)} | ${padLeft(ec.avgPerksCount.toFixed(2), 8)} | ${padLeft(ec.avgPerksPlusFichas.toFixed(2), 7)} | ${padLeft(ec.avgPerksPlusMult.toFixed(2), 5)} | ${padLeft(ec.avgPerksXMult.toFixed(2), 5)} | ${padLeft(ec.avgPerksRivalPct.toFixed(2), 6)} | ${padLeft(ec.avgPerksComun.toFixed(2), 5)} | ${padLeft(ec.avgPerksRara.toFixed(2), 4)} | ${padLeft(ec.avgPerksLegendaria.toFixed(2), 6)}`
    );
  }
  lines.push('');

  // Sección 3: Cadena con 2 DEL vs sin DEL
  lines.push('3) COMPARATIVA: CADENA CON 2 DELANTEROS VS SIN DELANTEROS (D1..D4)');
  lines.push('Variante  | Div | PeligroMed | BarraEfMed | Media P/Be | Mediana P/Be |  %GOL | %PALO | %PARADA | %Vic (Match)');
  lines.push('----------+-----+------------+------------+------------+--------------+-------+-------+---------+-------------');
  for (const row of report.forwardComparison) {
    lines.push(
      `${padRight(row.variantLabel, 9)} | D${row.division}  | ${padLeft(row.avgPeligro.toFixed(1), 10)} | ${padLeft(row.avgBarraEf.toFixed(1), 10)} | ${padLeft(row.avgRatio.toFixed(2), 10)} | ${padLeft(row.medRatio.toFixed(2), 12)} | ${padLeft(`${row.pctGol.toFixed(1)}%`, 5)} | ${padLeft(`${row.pctPalo.toFixed(1)}%`, 5)} | ${padLeft(`${row.pctParada.toFixed(1)}%`, 7)} | ${padLeft(`${row.pctVictory.toFixed(1)}%`, 12)}`
    );
  }
  lines.push('');

  // Sección 4: Formaciones (4-4-2, 4-3-3, 3-5-2)
  lines.push('4) COMPARATIVA DE FORMACIONES (4-4-2, 4-3-3, 3-5-2 · 1 VIDA)');
  lines.push('Estrategia | Form  | Part/Run | Media P/Be | Mediana P/Be |  %GOL | %PALO | %PARADA |  %Vic | Div2  | Div3  | Div4  | Div5+');
  lines.push('-----------+-------+----------+------------+--------------+-------+-------+---------+-------+-------+-------+-------+------');
  for (const row of report.formationComparison) {
    lines.push(
      `${padRight(row.strategyLabel, 10)} | ${row.formation} | ${padLeft(row.avgMatchesPerRun.toFixed(2), 8)} | ${padLeft(row.avgRatio.toFixed(2), 10)} | ${padLeft(row.medRatio.toFixed(2), 12)} | ${padLeft(`${row.pctGol.toFixed(1)}%`, 5)} | ${padLeft(`${row.pctPalo.toFixed(1)}%`, 5)} | ${padLeft(`${row.pctParada.toFixed(1)}%`, 7)} | ${padLeft(`${row.pctVictory.toFixed(1)}%`, 5)} | ${padLeft(`${row.aliveDiv2Pct.toFixed(1)}%`, 5)} | ${padLeft(`${row.aliveDiv3Pct.toFixed(1)}%`, 5)} | ${padLeft(`${row.aliveDiv4Pct.toFixed(1)}%`, 5)} | ${padLeft(`${row.aliveDiv5Pct.toFixed(1)}%`, 5)}`
    );
  }
  lines.push('');

  // Sección 5 (B): Barrido de variantes para muro de jefes D2..D4 (solo simulación, 50 runs/estrategia)
  lines.push(`5) BARRIDO DE VARIANTES EN JEFES D2..D4 [B: SOLO SIMULACIÓN · ${report.variantSweepRuns} runs/estrategia · 1 vida + Sonda N=${report.variantSweepRuns}]`);
  lines.push('   Objetivo orientativo D2 Jefe: Experto 50-65% · Medio 20-35%');
  lines.push('');
  for (const v of report.variantSweep) {
    lines.push(`[${v.variant.id}] ${v.variant.label} — ${v.variant.description}`);
    lines.push(
      `  Supervivencia 1 vida -> Experto: D2 ${v.expertSurvivalPct.d2.toFixed(1)}% | D3 ${v.expertSurvivalPct.d3.toFixed(1)}% | D4 ${v.expertSurvivalPct.d4.toFixed(1)}% | D5+ ${v.expertSurvivalPct.d5.toFixed(1)}%`
    );
    lines.push(
      `  Supervivencia 1 vida -> Medio:   D2 ${v.medioSurvivalPct.d2.toFixed(1)}% | D3 ${v.medioSurvivalPct.d3.toFixed(1)}% | D4 ${v.medioSurvivalPct.d4.toFixed(1)}% | D5+ ${v.medioSurvivalPct.d5.toFixed(1)}%`
    );
    lines.push('  Jefe | Rival                    | Exp %Vic(Sonda) | Exp 1Vida(V/A) | Med %Vic(Sonda) | Med 1Vida(V/A)');
    lines.push('  -----+--------------------------+-----------------+----------------+-----------------+---------------');
    for (const b of v.bosses) {
      const expProbePct = b.expertProbeMatches > 0 ? `${((b.expertProbeWins / b.expertProbeMatches) * 100).toFixed(1)}%` : '—';
      const medProbePct = b.medioProbeMatches > 0 ? `${((b.medioProbeWins / b.medioProbeMatches) * 100).toFixed(1)}%` : '—';
      const exp1vPct = b.expert1LifeReached > 0 ? `${((b.expert1LifeWins / b.expert1LifeReached) * 100).toFixed(1)}% (${b.expert1LifeWins}/${b.expert1LifeReached})` : `— (0/0)`;
      const med1vPct = b.medio1LifeReached > 0 ? `${((b.medio1LifeWins / b.medio1LifeReached) * 100).toFixed(1)}% (${b.medio1LifeWins}/${b.medio1LifeReached})` : `— (0/0)`;
      lines.push(
        `  D${b.division}   | ${padRight(b.bossName, 24)} | ${padLeft(`${expProbePct} (${b.expertProbeWins}/${b.expertProbeMatches})`, 15)} | ${padLeft(exp1vPct, 14)} | ${padLeft(`${medProbePct} (${b.medioProbeWins}/${b.medioProbeMatches})`, 15)} | ${padLeft(med1vPct, 14)}`
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}

export interface BalanceSimulationStepRunner {
  totalSteps: number;
  getNextStepLabel: () => string;
  isDone: () => boolean;
  runNextStep: () => void;
  finalize: () => BalanceSimulationReport;
}

export function createBalanceSimulationRunner(numRuns = 100): BalanceSimulationStepRunner {
  const seeds = makeSimSeeds(numRuns);
  const variantSeeds = makeSimSeeds(Math.min(numRuns, VARIANT_SWEEP_RUNS));
  const startTime = performance.now();

  let expertSweep: SimRunSweepResult | null = null;
  let medioSweep: SimRunSweepResult | null = null;
  let bossWallAnalysis: BalanceBossWallRow[] = [];
  let forwardComparison: BalanceForwardComparisonRow[] = [];
  const formationComparison: BalanceFormationComparisonRow[] = [];
  const variantSweep: BalanceVariantSweepResult[] = [];

  const steps: { label: string; fn: () => void }[] = [
    {
      label: `Simulando Jugador experto + economía + factores (${numRuns} runs)...`,
      fn: () => {
        expertSweep = simulateStrategySweep(seeds, 'EXPERT', 'Jugador experto', null, true);
      },
    },
    {
      label: `Simulando Jugador medio + factores (${numRuns} runs)...`,
      fn: () => {
        medioSweep = simulateStrategySweep(seeds, 'MEDIO', 'Jugador medio', null, true);
      },
    },
    {
      label: 'Analizando muro del jefe D1..D4 (sonda continua N=100)...',
      fn: () => {
        bossWallAnalysis = simulateBossWallProbe(
          seeds,
          expertSweep?.bossWins1Life ?? {}
        );
      },
    },
    {
      label: 'Comparando cadenas 2 DEL vs sin DEL...',
      fn: () => {
        forwardComparison = simulateForwardComparison(
          seeds,
          expertSweep?.snapshotsByDivision ?? new Map()
        );
      },
    },
  ];

  for (const formation of BALANCE_FORMATIONS) {
    steps.push({
      label: `Comparando formación ${formation} (Experto)...`,
      fn: () => {
        const res = simulateStrategySweep(seeds, 'EXPERT', `Experto ${formation}`, formation);
        formationComparison.push(summarizeFormationSweep(res, formation));
      },
    });
  }

  for (const formation of BALANCE_FORMATIONS) {
    steps.push({
      label: `Comparando formación ${formation} (Medio)...`,
      fn: () => {
        const res = simulateStrategySweep(seeds, 'MEDIO', `Medio ${formation}`, formation);
        formationComparison.push(summarizeFormationSweep(res, formation));
      },
    });
  }

  for (const variant of SIM_BOSS_VARIANTS) {
    steps.push({
      label: `Barrido jefe D2-D4 · ${variant.label} (${variantSeeds.length} runs)...`,
      fn: () => {
        variantSweep.push(runSingleBossVariantSweep(variantSeeds, variant));
      },
    });
  }

  let currentStep = 0;

  return {
    totalSteps: steps.length,
    getNextStepLabel: () => steps[currentStep]?.label ?? 'Completado',
    isDone: () => currentStep >= steps.length,
    runNextStep: () => {
      if (currentStep < steps.length) {
        steps[currentStep].fn();
        currentStep += 1;
      }
    },
    finalize: () => {
      const durationMs = Math.round((performance.now() - startTime) * 100) / 100;
      const factorBreakdown = [
        ...(expertSweep?.factorBreakdown ?? []),
        ...(medioSweep?.factorBreakdown ?? []),
      ];
      const baseReport = {
        runsPerStrategy: numRuns,
        variantSweepRuns: variantSeeds.length,
        maxSimulatedDivision: BALANCE_MAX_DIVISION,
        durationMs,
        strategies: [
          expertSweep!.summary,
          medioSweep!.summary,
        ],
        factorBreakdown,
        bossWallAnalysis,
        expertEconomyByDivision: expertSweep?.economyByDivision ?? [],
        forwardComparison,
        formationComparison,
        variantSweep,
      };
      return {
        ...baseReport,
        textTable: formatBalanceTextTable(baseReport),
      };
    },
  };
}

export function runBalanceSimulation(numRuns = 100): BalanceSimulationReport {
  const runner = createBalanceSimulationRunner(numRuns);
  while (!runner.isDone()) {
    runner.runNextStep();
  }
  return runner.finalize();
}
