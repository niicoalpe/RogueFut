import {
  createDefaultPerks,
  createDefaultRevulsivos,
  createDefaultSquad,
  createProceduralStartingSquad,
  getPerkPurchasePrice,
  getPerkSellPrice,
  PERK_CATALOG,
  PERK_CATALOG_STATS,
} from './data';
import {
  activateInyeccionMilagrosa,
  activateSueroFisiologico,
  applyCanteranoMatchGrowth,
  createMatchState,
  extractFromCircularQueue,
  generateNextChance,
  getMaxCardsAllowedForAttack,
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
  applyInfiniteSoftCap,
  B0,
  BOSS_FACTOR_BY_DIVISION,
  calculateChance,
  computeBarraRival,
  computePeligro,
  computeSoftCapThreshold,
  evaluatePerksLeftToRight,
  evaluatePokerCombos,
  getDivisionInfo,
  getMatchesInDivision,
  resolveDuel,
} from './formulas';
import {
  applyDailyModifierToCard,
  computeDailyCompositeScore,
  getDailyChallengeMeta,
} from './daily';
import { RogueFutRng } from './rng';
import {
  advanceFromShopToNextMatch,
  applySkipShopReward,
  buyBoosterPackInRun,
  buyShopCardAndReplace,
  buyShopPerk,
  createDailyRun,
  createInitialRun,
  enterShopAfterPromotion,
  getOpponentMeta,
  levelUpCardInShop,
  pickCardFromBoosterPack,
  proceedAfterPostMatch,
  rerollShopInRun,
  restockRevulsivoInShop,
  runEmergencyLastBreath,
  runInsertCardAt,
  runResolveDuel,
  runSellPerk,
  startRunMatch,
  syncPreMatchEdits,
} from './run';
import {
  canReplaceSquadCardWithPosition,
  canSkipShop,
  computePostMatchRewards,
  generateBoosterPack,
  generateShopState,
  getEligibleSquadIndicesForPosition,
  rollCardEdition,
} from './shop';
import {
  AccionJugador,
  CardEdition,
  MatchConfig,
  Perk,
  Revulsivo,
  RNG_STREAMS,
} from './types';
import { CONTENT_VERSION, verifyRun } from './verification';

export interface UnitTestResult {
  id: string;
  name: string;
  category: 'RNG' | 'Perks' | 'Cola' | 'Fórmulas' | 'Partido';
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
        assertClose(calc.finalMult, 1.0 * 1.5 * 2.0, 0.01, 'Mult combinado');
        assertClose(calc.adjustedBarraRival, 115, 0.01, 'Maldito +15% barra rival');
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
          canteranoAfter === canteranoBefore + 5,
          `Falló subida de Canterano: ${canteranoBefore} -> ${canteranoAfter}`
        );

        return `Fichas=${calc.finalFichas}, Mult=${calc.finalMult}x, Barra=${calc.adjustedBarraRival}, Canterano +5`;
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

        let state = createMatchState(config, weakSquad, [], createDefaultRevulsivos(), rng, 3);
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
        assert(state.history.length === 5, `Se esperaban 5 ocasiones jugadas, se obtuvieron ${state.history.length}`);
        return `0-0 en 4ª ocasión -> PRÓRROGA -> 5ª ocasión GOL -> VICTORIA (5 ocasiones)`;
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
      'La Tienda genera 2 cromos, 1 perk, sobre de 3 cromos y escala el coste de refresco',
      'Cola',
      () => {
        const rng = new RogueFutRng('TIENDA-TEST');
        const shop0 = generateShopState(rng, ['perk-botas-hierro'], 0);
        const shop1 = generateShopState(rng, ['perk-botas-hierro'], 1);
        const pack = generateBoosterPack(rng, 'SHOP', 'test-pack');

        assert(shop0.cards.length === 2, 'Tienda debe ofrecer 2 cromos');
        assert(shop0.cards[0].price === 4 && shop0.cards[1].price === 7, 'Precios deben ser 4 y 7');
        assert(shop0.perk !== null, 'Tienda debe ofrecer 1 perk');
        assert(shop0.rerollCost === 2 && shop1.rerollCost === 3, 'Refresco debe escalar 2 -> 3');
        assert(pack.cards.length === 3, 'El sobre debe revelar 3 cromos');
        assert(shop0.hasPurchased === false && canSkipShop(shop0) === true, 'Tienda recién abierta debe permitir saltar');
        return `2 cromos (4/7m), 1 perk (${shop0.perk!.price}m), sobre 3 cromos, refresco ${shop0.rerollCost}->${shop1.rerollCost}m`;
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

        // Sin compras -> se puede saltar y da +8 MON
        assert(canSkipShop(baseRun.shop) === true, 'Sin compras se debe poder saltar');
        const skippedClean = applySkipShopReward(baseRun, 'BONUS_COINS', rng);
        assert(
          skippedClean.phase === 'PRE_MATCH' && skippedClean.coins === 38,
          'Saltar sin compras debe dar +8 MON y avanzar'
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
        const afterPerk = buyShopPerk(baseRun, null);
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

        return `Sin compra: +8 MON OK · Tras cromo/perk/sobre/entreno/revulsivo (+refresco): salto bloqueado`;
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

        return `Combos verificados: ${combos.map((c) => c.name).join(', ')}`;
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
        // Cálculo de mult esperado con PETRODOLARES_MIN_X2:
        // Base 1.0 * Maldito 2.0 = 2.0; +0.35 MED medio = 2.35; Jugada Pizarra x2.0 = 4.70 (Transición x1.5 bloqueada);
        // +0.05 mentalidad >= 75 = 4.75; Perk +1.0 = 5.75; Perk x1.5 bloqueado; Perk x2.0 = 11.50; Revulsivo x1.5 bloqueado -> 11.50
        assertClose(calc.finalMult, 11.5, 0.01, 'Multiplicador final tras filtro < x2.0');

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
      'Jefe Régimen suma +2 penalties y Galácticos sube defensa +25% solo en la última ocasión/prórroga',
      'Partido',
      () => {
        const rng = new RogueFutRng('REGIMEN-PENALTIES');
        for (let i = 0; i < 20; i++) {
          const goles = rollGolesRival(rng, 3, 'jefe', 'REGIMEN_PENALTIES_2');
          assert(
            goles === 2 || goles === 3,
            `Equipo del Régimen debe empezar con 2 o 3 goles (+2 pen.), obtenido ${goles}`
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

        return `Régimen 2-3 goles (+2 pen.); Galácticos Ataque3=${calcAttack3.adjustedBarraRival} -> Ataque4=${calcAttack4.adjustedBarraRival}`;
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
        const barraEliteP4Jefe = B0 * Math.pow(2.2, 4) * 1.45 * 2.5;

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
      'Catálogo completo de 40 Perks (20 Comunes 6m, 14 Raros 9m, 6 Legendarios 14m) y venta al 50%',
      'Perks',
      () => {
        assert(PERK_CATALOG.length === 40, `Deben existir exactamente 40 perks (hay ${PERK_CATALOG.length})`);
        assert(PERK_CATALOG_STATS.comun === 20, `Comunes debe ser 20 (hay ${PERK_CATALOG_STATS.comun})`);
        assert(PERK_CATALOG_STATS.rara === 14, `Raros debe ser 14 (hay ${PERK_CATALOG_STATS.rara})`);
        assert(PERK_CATALOG_STATS.legendaria === 6, `Legendarios debe ser 6 (hay ${PERK_CATALOG_STATS.legendaria})`);

        const uniqueIds = new Set(PERK_CATALOG.map((p) => p.id));
        assert(uniqueIds.size === 40, 'Todos los 40 perks deben tener id único');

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
          'Vender perk debe reembolsar mitad del precio y liberar su hueco'
        );

        return `40 Perks (20C/14R/6L) · Venta Leg 14 -> +7 MON (coins ${run.coins}->${afterSell.coins})`;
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

        // 2. Catenaçço Roto (>=2 DEF -> x2) + El '9' Tanque (DEL tras MED +50% CAL)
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
          'Catenaçço Roto (2 DEF -> x2) y El 9 Tanque (+17 PEGADA tras MED) deben activarse'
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
      'formations-prematch-capacity',
      'Formaciones Tácticas: 5-3-2 (+1 hueco hasta 6 y +20 PEGADA con DEF), 4-3-3 (+15/DEL) y 3-5-2 (+0.20 Mult/MED)',
      'Fórmulas',
      () => {
        const squad = createDefaultSquad();
        const def1 = squad[1];
        const med1 = squad[5];
        const med2 = squad[6];
        const del1 = squad[9];
        const del2 = squad[10];

        // 5-3-2 con DEF permite 6 cartas y otorga +20 PEGADA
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
            match532.pendingChance.calculation.formationChipsBonus === 20,
          '5-3-2 con DEF debe permitir alinear 6 cartas y sumar +20 PEGADA'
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

        // 4-3-3: +15 PEGADA por cada DEL (2 DEL -> +30)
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
          calc433.formationChipsBonus === 30,
          `4-3-3 con 2 DEL debe otorgar +30 PEGADA (${calc433.formationChipsBonus})`
        );

        // 3-5-2: +0.20 Mult por cada MED (2 MED -> +0.40 Mult)
        const calc352 = calculateChance({
          chain: [med1, med2],
          formation: '3-5-2',
          formationChainBonusApplied: false,
          perks: [],
          revulsivo: null,
          barraRivalBase: 100,
          isExtraTime: false,
        });
        assertClose(calc352.formationMultBonus, 0.4, 0.01, '3-5-2 con 2 MED debe sumar +0.40 Mult');
        assertClose(calc352.finalMult, 2.2, 0.01, '3-5-2 con [Santi, Nico Holo+Crack] debe dar 2.2x');

        return `5-3-2 6 cartas=${match532.selectedCardIds!.length} (+20 PG) · 4-3-3=+${calc433.formationChipsBonus} PG · 3-5-2=+${calc352.formationMultBonus} (${calc352.finalMult}x)`;
      }
    )
  );

  cases.push(
    defineTest(
      'edition-probabilities-and-canterano-win-only',
      'Probabilidades de Edición en Tienda/Sobres (75/15/6/3/1) y Canterano +5 CAL solo al ganar',
      'Perks',
      () => {
        const rng = new RogueFutRng('EDITION-PROB-DIST');
        const counts: Record<CardEdition, number> = {
          NORMAL: 0,
          FOIL: 0,
          HOLOGRAFICO: 0,
          CANTERANO: 0,
          MALDITO: 0,
        };
        const N = 4000;
        const stream = rng.stream('tienda');
        for (let i = 0; i < N; i++) {
          const ed = rollCardEdition(stream.next());
          counts[ed] += 1;
        }
        const pct = (ed: CardEdition) => (counts[ed] / N) * 100;
        assert(pct('NORMAL') >= 71 && pct('NORMAL') <= 79, `NORMAL ~75%, got ${pct('NORMAL').toFixed(1)}%`);
        assert(pct('FOIL') >= 12 && pct('FOIL') <= 18, `FOIL ~15%, got ${pct('FOIL').toFixed(1)}%`);
        assert(pct('HOLOGRAFICO') >= 4 && pct('HOLOGRAFICO') <= 8.5, `HOLO ~6%, got ${pct('HOLOGRAFICO').toFixed(1)}%`);
        assert(pct('CANTERANO') >= 1.5 && pct('CANTERANO') <= 5, `CANTERANO ~3%, got ${pct('CANTERANO').toFixed(1)}%`);
        assert(counts.MALDITO > 0 && pct('MALDITO') <= 2.5, `MALDITO ~1%, got ${pct('MALDITO').toFixed(1)}%`);

        const squad = createDefaultSquad();
        const baseCanteranoCal = squad[2].attributes.calidad;
        const afterLoss = applyCanteranoMatchGrowth(squad, false);
        assert(
          afterLoss[2].attributes.calidad === baseCanteranoCal,
          'Canterano NO debe subir Calidad si se pierde el partido'
        );
        const afterWin = applyCanteranoMatchGrowth(squad, true);
        assert(
          afterWin[2].attributes.calidad === baseCanteranoCal + 5,
          'Canterano debe subir +5 Calidad al ganar el partido'
        );

        return `N=${pct('NORMAL').toFixed(1)}% F=${pct('FOIL').toFixed(1)}% H=${pct('HOLOGRAFICO').toFixed(1)}% C=${pct('CANTERANO').toFixed(1)}% M=${pct('MALDITO').toFixed(1)}%`;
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

        // Paso 1: cambiar formación en PRE_MATCH
        decisiones.push({ tipo: 'CAMBIAR_FORMACION', formacion: '4-3-3' });
        simRun = syncPreMatchEdits(simRun, simRun.squad, simRun.perks, '4-3-3');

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
          semilla: seed,
          esRetoDiario: true,
          decisiones,
          resumenCliente,
        });
        const verifB = verifyRun({
          versionContenido: CONTENT_VERSION,
          semilla: seed,
          esRetoDiario: true,
          decisiones,
          resumenCliente,
        });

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
            { tipo: 'CAMBIAR_FORMACION', formacion: '4-3-3' },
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

  return cases;
}

export function runAllUnitTests(): UnitTestResult[] {
  return getUnitTestCases().map((testCase) => testCase.run());
}
