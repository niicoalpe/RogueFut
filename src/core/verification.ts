import {
  applyDailyModifierToCard,
  parseDateKeyFromDailySeed,
  resolveDailyContextForServerDate,
} from './daily';
import { round2 } from './formulas';
import { RogueFutRng } from './rng';
import {
  abandonRunToGameOver,
  advanceFromShopToNextMatch,
  applySkipShopReward,
  buyBoosterPackInRun,
  buyShopCardAndReplace,
  buyShopPerk,
  chooseStarterFormation,
  chooseStarterPerk,
  STARTER_FORMATION_OPTIONS,
  createDailyRun,
  createInitialRun,
  dismissBoosterPack,
  enterShopAfterPromotion,
  generateStarterPerkChoices,
  levelUpCardInShop,
  pickCardFromBoosterPack,
  proceedAfterPostMatch,
  rerollShopInRun,
  restockRevulsivoInShop,
  runActivateInyeccion,
  runActivateSuero,
  runClearCardSelection,
  runEmergencyLastBreath,
  runInsertCardAt,
  runReorderPerks,
  runResolveDuel,
  runSelectRevulsivo,
  runSellPerk,
  startRunMatch,
  syncPreMatchEdits,
} from './run';
import {
  applyMutatorShopPrice,
  canReplaceSquadCardWithPosition,
  canSkipShop,
  getCardLevelUpCost,
  getShopCardEffectivePrice,
  REVULSIVO_RESTOCK_COST,
} from './shop';
import {
  AccionJugador,
  RunClientSummary,
  RunReplayPayload,
  RunState,
  VerificationResult,
} from './types';

export const CONTENT_VERSION = '1.0.0';
export const RULES_VERSION = '2.9.0';

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

/**
 * Pure synchronous FIPS 180-4 SHA-256 cryptographic digest (hex) over UTF-8 strings.
 */
export function sha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

function moveArrayItem<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

function summarizeRun(run: RunState): RunClientSummary {
  return {
    partidosGanados: run.matchesWon,
    divisionesSuperadas: run.divisionsCleared ?? 0,
    peligroAcumulado: round2(run.totalPeligro ?? 0),
    golesTotales: run.totalGoalsScored,
    faseFinal: run.phase,
  };
}

function kickoffMatchHeadless(run: RunState): {
  readyRun: RunState;
  matchRng: RogueFutRng;
} {
  const readyRun = run.phase === 'PRE_MATCH' ? startRunMatch(run) : run;
  return {
    readyRun,
    matchRng: new RogueFutRng(readyRun.matchState.config.seed),
  };
}

/**
 * Pure headless anti-cheat verification engine:
 * Replays every recorded player decision from scratch using Mulberry32
 * and compares outcomes + computes a SHA-256 cryptographic certificate hash.
 */
export function verifyRun(
  payload: Omit<RunReplayPayload, 'versionContenido'> & {
    versionContenido?: string;
  }
): VerificationResult {
  const versionContenido = payload.versionContenido ?? CONTENT_VERSION;
  const versionReglas = payload.versionReglas ?? RULES_VERSION;
  const semilla = (payload.semilla ?? '').trim();
  const decisiones: readonly AccionJugador[] = Array.isArray(payload.decisiones)
    ? payload.decisiones
    : [];
  const esRetoDiario =
    Boolean(payload.esRetoDiario) || semilla.toUpperCase().startsWith('DAILY-');

  const buildInvalid = (
    reason: string,
    validatedCount: number,
    currentRun: RunState | null
  ): VerificationResult => {
    const summary: RunClientSummary = currentRun
      ? summarizeRun(currentRun)
      : {
          partidosGanados: 0,
          divisionesSuperadas: 0,
          peligroAcumulado: 0,
          golesTotales: 0,
          faseFinal: 'PRE_MATCH',
        };
    const digestInput = JSON.stringify({
      versionContenido,
      versionReglas,
      semilla,
      esRetoDiario,
      valida: false,
      reason,
      decisionesValidadas: validatedCount,
      resumenVerificado: summary,
    });
    return {
      valida: false,
      motivoInvalidez: reason,
      hashCriptografico: sha256Hex(digestInput),
      versionContenido,
      versionReglas,
      semilla,
      esRetoDiario,
      decisionesValidadas: validatedCount,
      resumenVerificado: summary,
      finalRunState: currentRun,
    };
  };

  if (!semilla) {
    return buildInvalid('La semilla de la partida está vacía.', 0, null);
  }

  if (versionContenido !== CONTENT_VERSION) {
    return buildInvalid(
      `Versión de contenido incompatible (${versionContenido} !== ${CONTENT_VERSION}).`,
      0,
      null
    );
  }

  if (versionReglas !== RULES_VERSION) {
    return buildInvalid(
      `Versión de reglas incompatible (${versionReglas} !== ${RULES_VERSION}).`,
      0,
      null
    );
  }

  let run: RunState = esRetoDiario
    ? createDailyRun(semilla)
    : createInitialRun(semilla);
  const runRng = new RogueFutRng(run.runSeed);
  let matchRng = new RogueFutRng(run.matchState.config.seed);

  for (let i = 0; i < decisiones.length; i++) {
    const accion = decisiones[i];
    if (!accion || typeof accion !== 'object' || !('tipo' in accion)) {
      return buildInvalid(`Decisión #${i + 1} malformada.`, i, run);
    }

    switch (accion.tipo) {
      case 'ELEGIR_PERK_INICIAL': {
        if (run.phase !== 'STARTER_PICK') {
          return buildInvalid(
            `Decisión #${i + 1}: ELEGIR_PERK_INICIAL solo es válida en fase STARTER_PICK (fase actual: ${run.phase}).`,
            i,
            run
          );
        }
        const offers =
          run.starterPerkOffers && run.starterPerkOffers.length === 3
            ? run.starterPerkOffers
            : generateStarterPerkChoices(run.runSeed);
        if (
          typeof accion.perkId !== 'string' ||
          !offers.some((p) => p.id === accion.perkId)
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: el talento inicial "${String(accion.perkId)}" no pertenece a las 3 opciones válidas para esta semilla.`,
            i,
            run
          );
        }
        run = chooseStarterPerk(run, accion.perkId);
        break;
      }

      case 'ELEGIR_FORMACION_INICIAL': {
        if (esRetoDiario) {
          return buildInvalid(
            `Decisión #${i + 1}: en el Reto Diario la formación es fija por semilla (${run.formation}); no se puede elegir.`,
            i,
            run
          );
        }
        if (
          run.phase !== 'PRE_MATCH' ||
          run.division !== 1 ||
          run.matchNumber !== 1 ||
          run.retryCount !== 0
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: la formación inicial solo puede elegirse en la previa del Partido 1 de 3ª División (fase actual: ${run.phase}, D${run.division}-P${run.matchNumber}); queda bloqueada al empezar el partido.`,
            i,
            run
          );
        }
        if (
          typeof accion.formacion !== 'string' ||
          !STARTER_FORMATION_OPTIONS.includes(accion.formacion)
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: formación inicial inválida "${String(accion.formacion)}".`,
            i,
            run
          );
        }
        run = chooseStarterFormation(run, accion.formacion);
        break;
      }
      case 'MOVER_CROMO_PLANTILLA': {
        if (run.phase !== 'PRE_MATCH' && run.phase !== 'SHOP') {
          return buildInvalid(
            `Decisión #${i + 1}: no se puede reordenar plantilla en fase ${run.phase}.`,
            i,
            run
          );
        }
        if (
          !Number.isInteger(accion.desde) ||
          !Number.isInteger(accion.hasta) ||
          accion.desde < 0 ||
          accion.hasta < 0 ||
          accion.desde >= run.squad.length ||
          accion.hasta >= run.squad.length
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: índices inválidos al mover cromo.`,
            i,
            run
          );
        }
        const nextSquad = moveArrayItem(run.squad, accion.desde, accion.hasta);
        run = syncPreMatchEdits(run, nextSquad, run.perks);
        break;
      }

      case 'REORDENAR_PERKS': {
        const maxAllowed = Math.min(run.perks.length, run.maxPerkSlots);
        if (
          !Number.isInteger(accion.desde) ||
          !Number.isInteger(accion.hasta) ||
          accion.desde < 0 ||
          accion.hasta < 0 ||
          accion.desde >= maxAllowed ||
          accion.hasta >= maxAllowed
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: índices de perks fuera de rango.`,
            i,
            run
          );
        }
        if (run.phase === 'IN_MATCH') {
          run = runReorderPerks(run, accion.desde, accion.hasta);
        } else {
          const nextPerks = moveArrayItem(run.perks, accion.desde, accion.hasta);
          run = syncPreMatchEdits(run, run.squad, nextPerks);
        }
        break;
      }

      case 'VENDER_PERK': {
        if (
          run.phase !== 'PRE_MATCH' &&
          run.phase !== 'IN_MATCH' &&
          run.phase !== 'SHOP'
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: VENDER_PERK no permitido en fase ${run.phase}.`,
            i,
            run
          );
        }
        if (
          !Number.isInteger(accion.hueco) ||
          accion.hueco < 0 ||
          accion.hueco >= run.perks.length
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: hueco de perk inválido (${accion.hueco}).`,
            i,
            run
          );
        }
        run = runSellPerk(run, accion.hueco);
        break;
      }

      case 'INICIAR_PARTIDO': {
        if (run.phase !== 'PRE_MATCH') {
          return buildInvalid(
            `Decisión #${i + 1}: INICIAR_PARTIDO requiere fase PRE_MATCH.`,
            i,
            run
          );
        }
        const kicked = kickoffMatchHeadless(run);
        run = kicked.readyRun;
        matchRng = kicked.matchRng;
        break;
      }

      case 'ACTIVAR_INYECCION': {
        if (run.phase !== 'IN_MATCH') {
          return buildInvalid(
            `Decisión #${i + 1}: Inyección solo puede usarse en partido.`,
            i,
            run
          );
        }
        const beforeUsed = Boolean(run.matchState.inyeccionUsedThisMatch);
        run = runActivateInyeccion(run, accion.targetCardIds);
        if (beforeUsed || !run.matchState.inyeccionUsedThisMatch) {
          return buildInvalid(
            `Decisión #${i + 1}: activación ilegal de Inyección Milagrosa.`,
            i,
            run
          );
        }
        break;
      }

      case 'ACTIVAR_SUERO': {
        if (run.phase !== 'IN_MATCH') {
          return buildInvalid(
            `Decisión #${i + 1}: Suero solo puede usarse en partido.`,
            i,
            run
          );
        }
        const beforeUsed = Boolean(run.matchState.sueroUsedThisMatch);
        run = runActivateSuero(run, accion.targetCardId);
        if (beforeUsed || !run.matchState.sueroUsedThisMatch) {
          return buildInvalid(
            `Decisión #${i + 1}: activación ilegal de Suero Fisiológico.`,
            i,
            run
          );
        }
        break;
      }

      case 'ULTIMO_ALIENTO': {
        if (run.phase !== 'IN_MATCH') {
          return buildInvalid(
            `Decisión #${i + 1}: Último Aliento solo válido en partido.`,
            i,
            run
          );
        }
        run = runEmergencyLastBreath(run);
        break;
      }

      case 'EJECUTAR_ATAQUE': {
        if (run.phase !== 'IN_MATCH') {
          return buildInvalid(
            `Decisión #${i + 1}: EJECUTAR_ATAQUE fuera de partido (${run.phase}).`,
            i,
            run
          );
        }
        const expectedIdx = run.matchState.history.length + 1;
        if (
          !Number.isInteger(accion.indiceAtaque) ||
          accion.indiceAtaque !== expectedIdx
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: índice de ataque inconsistente (${accion.indiceAtaque} !== ${expectedIdx}).`,
            i,
            run
          );
        }

        if (!Array.isArray(accion.cardIds)) {
          return buildInvalid(
            `Decisión #${i + 1}: lista de cromos malformada.`,
            i,
            run
          );
        }

        const uniqueIds = new Set(accion.cardIds);
        if (uniqueIds.size !== accion.cardIds.length) {
          return buildInvalid(
            `Decisión #${i + 1}: cromos duplicados en una misma jugada.`,
            i,
            run
          );
        }

        const squadIds = new Set(run.squad.map((c) => c.id));
        const exhaustedIds = new Set(run.matchState.exhaustedCardIds ?? []);
        for (const cid of accion.cardIds) {
          if (!squadIds.has(cid)) {
            return buildInvalid(
              `Decisión #${i + 1}: el cromo "${cid}" no pertenece al once titular.`,
              i,
              run
            );
          }
          if (exhaustedIds.has(cid)) {
            return buildInvalid(
              `Decisión #${i + 1}: el cromo "${cid}" estaba agotado.`,
              i,
              run
            );
          }
        }

        run = runClearCardSelection(run);
        for (const cid of accion.cardIds) {
          run = runInsertCardAt(run, cid);
        }

        if (!run.matchState.pendingChance) {
          return buildInvalid(
            `Decisión #${i + 1}: selección de cromos insuficiente o inválida para disparar.`,
            i,
            run
          );
        }

        if (accion.revulsivoSlot !== null) {
          if (
            !Number.isInteger(accion.revulsivoSlot) ||
            accion.revulsivoSlot < 0 ||
            accion.revulsivoSlot >= run.matchState.revulsivos.length
          ) {
            return buildInvalid(
              `Decisión #${i + 1}: índice de revulsivo inválido (hueco ${String(accion.revulsivoSlot)}).`,
              i,
              run
            );
          }
          const rev = run.matchState.revulsivos[accion.revulsivoSlot];
          if (!rev || rev.used) {
            return buildInvalid(
              `Decisión #${i + 1}: revulsivo inválido o ya consumido (hueco ${accion.revulsivoSlot}).`,
              i,
              run
            );
          }
          run = runSelectRevulsivo(run, accion.revulsivoSlot);
        }

        run = runResolveDuel(run, matchRng);
        break;
      }

      case 'AVANZAR_POST_PARTIDO': {
        if (run.phase !== 'POST_MATCH') {
          return buildInvalid(
            `Decisión #${i + 1}: AVANZAR_POST_PARTIDO inválido en fase ${run.phase}.`,
            i,
            run
          );
        }
        run = proceedAfterPostMatch(run, runRng);
        if (run.phase === 'PRE_MATCH') {
          const kicked = kickoffMatchHeadless(run);
          run = kicked.readyRun;
          matchRng = kicked.matchRng;
        }
        break;
      }

      case 'ENTRAR_TIENDA_ASCENSO': {
        if (run.phase !== 'PROMOTED') {
          return buildInvalid(
            `Decisión #${i + 1}: ENTRAR_TIENDA_ASCENSO inválido en fase ${run.phase}.`,
            i,
            run
          );
        }
        run = enterShopAfterPromotion(run, runRng);
        break;
      }

      case 'REFRESCAR_TIENDA': {
        if (
          run.phase !== 'SHOP' ||
          !run.shop ||
          run.shop.mutatorRules?.closed ||
          run.shop.mutatorRules?.disableReroll ||
          run.coins < run.shop.rerollCost
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: refresco de tienda inválido o sin MON suficientes.`,
            i,
            run
          );
        }
        run = rerollShopInRun(run, runRng);
        break;
      }

      case 'COMPRAR_CROMO_TIENDA': {
        if (run.phase !== 'SHOP' || !run.shop) {
          return buildInvalid(
            `Decisión #${i + 1}: compra de cromo fuera de tienda.`,
            i,
            run
          );
        }
        const offer = run.shop.cards.find((c) => c.offerId === accion.offerId);
        const effectivePrice = offer
          ? getShopCardEffectivePrice(
              offer,
              run.perks.slice(0, run.maxPerkSlots)
            )
          : 0;
        if (!offer || offer.sold || run.coins < effectivePrice) {
          return buildInvalid(
            `Decisión #${i + 1}: oferta de cromo inválida, vendida o sin saldo.`,
            i,
            run
          );
        }
        if (
          !Number.isInteger(accion.replaceSquadIndex) ||
          accion.replaceSquadIndex < 0 ||
          accion.replaceSquadIndex >= run.squad.length
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: índice de sustitución en once inválido.`,
            i,
            run
          );
        }
        const draftedShopCard = applyDailyModifierToCard(
          { ...offer.card },
          run.dailyChallenge?.modifierId ?? null,
          run.mutatorOverride ?? null
        );
        if (
          !canReplaceSquadCardWithPosition(
            run.squad,
            accion.replaceSquadIndex,
            draftedShopCard.position
          )
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: solo se puede sustituir por un jugador de su misma posición (${draftedShopCard.position}).`,
            i,
            run
          );
        }
        run = buyShopCardAndReplace(
          run,
          accion.offerId,
          accion.replaceSquadIndex
        );
        break;
      }

      case 'COMPRAR_PERK_TIENDA': {
        if (run.phase !== 'SHOP' || !run.shop) {
          return buildInvalid(
            `Decisión #${i + 1}: compra de perk fuera de tienda.`,
            i,
            run
          );
        }
        const perkOffer = run.shop.perks.find(
          (p) => p.offerId === accion.offerId
        );
        const validReplaceSlot =
          accion.replaceSlotIndex === null
            ? run.perks.length < run.maxPerkSlots
            : Number.isInteger(accion.replaceSlotIndex) &&
              accion.replaceSlotIndex >= 0 &&
              accion.replaceSlotIndex < run.maxPerkSlots;
        if (
          !perkOffer ||
          perkOffer.sold ||
          run.coins < perkOffer.price ||
          !validReplaceSlot
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: compra de perk inválida o sin saldo.`,
            i,
            run
          );
        }
        run = buyShopPerk(run, accion.offerId, accion.replaceSlotIndex);
        break;
      }

      case 'COMPRAR_SOBRE': {
        if (
          run.phase !== 'SHOP' ||
          !run.shop ||
          run.shop.mutatorRules?.closed ||
          run.shop.mutatorRules?.disablePack ||
          run.shop.packBought ||
          run.coins < run.shop.packPrice
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: compra de sobre inválida o sin saldo.`,
            i,
            run
          );
        }
        run = buyBoosterPackInRun(run, runRng);
        break;
      }

      case 'ELEGIR_CROMO_SOBRE': {
        if (
          !run.activePack ||
          !Number.isInteger(accion.packCardIndex) ||
          accion.packCardIndex < 0 ||
          accion.packCardIndex >= run.activePack.cards.length ||
          !run.activePack.cards[accion.packCardIndex] ||
          !Number.isInteger(accion.replaceSquadIndex) ||
          accion.replaceSquadIndex < 0 ||
          accion.replaceSquadIndex >= run.squad.length
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: selección de cromo de sobre inválida.`,
            i,
            run
          );
        }
        const chosenPackCard = run.activePack.cards[accion.packCardIndex];
        const draftedPackCard = applyDailyModifierToCard(
          { ...chosenPackCard },
          run.dailyChallenge?.modifierId ?? null,
          run.mutatorOverride ?? null
        );
        if (
          !canReplaceSquadCardWithPosition(
            run.squad,
            accion.replaceSquadIndex,
            draftedPackCard.position
          )
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: solo se puede sustituir un cromo del sobre por otro de su misma posición (${draftedPackCard.position}).`,
            i,
            run
          );
        }
        run = pickCardFromBoosterPack(
          run,
          accion.packCardIndex,
          accion.replaceSquadIndex
        );
        if (run.phase === 'PRE_MATCH') {
          const kicked = kickoffMatchHeadless(run);
          run = kicked.readyRun;
          matchRng = kicked.matchRng;
        }
        break;
      }

      case 'DESCARTAR_SOBRE': {
        if (!run.activePack) {
          return buildInvalid(
            `Decisión #${i + 1}: no hay sobre activo para descartar.`,
            i,
            run
          );
        }
        run = dismissBoosterPack(run);
        if (run.phase === 'PRE_MATCH') {
          const kicked = kickoffMatchHeadless(run);
          run = kicked.readyRun;
          matchRng = kicked.matchRng;
        }
        break;
      }

      case 'REPONER_REVULSIVO': {
        if (
          !Number.isInteger(accion.slotIndex) ||
          accion.slotIndex < 0 ||
          accion.slotIndex >= run.revulsivos.length
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: índice de revulsivo inválido.`,
            i,
            run
          );
        }
        const rev = run.revulsivos[accion.slotIndex];
        const restockCost = applyMutatorShopPrice(
          REVULSIVO_RESTOCK_COST,
          run.shop?.mutatorRules
        );
        if (
          run.phase !== 'SHOP' ||
          !run.shop ||
          run.shop.mutatorRules?.closed ||
          run.shop.mutatorRules?.disableRevulsivos ||
          !rev ||
          !rev.used ||
          run.coins < restockCost
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: reposición de revulsivo inválida.`,
            i,
            run
          );
        }
        run = restockRevulsivoInShop(run, accion.slotIndex);
        break;
      }

      case 'ENTRENAR_CROMO': {
        if (
          !Number.isInteger(accion.squadIndex) ||
          accion.squadIndex < 0 ||
          accion.squadIndex >= run.squad.length
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: índice de cromo inválido para entrenar.`,
            i,
            run
          );
        }
        const card = run.squad[accion.squadIndex];
        if (
          run.phase !== 'SHOP' ||
          !run.shop ||
          run.shop.mutatorRules?.closed ||
          run.shop.mutatorRules?.disableTraining ||
          run.shop.trainingUsed ||
          !card ||
          card.attributes.calidad >= 99 ||
          run.coins < getCardLevelUpCost(card, run.shop.mutatorRules)
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: entrenamiento de cromo inválido.`,
            i,
            run
          );
        }
        run = levelUpCardInShop(run, accion.squadIndex);
        break;
      }

      case 'SALTAR_TIENDA': {
        if (run.phase !== 'SHOP' || !canSkipShop(run.shop)) {
          return buildInvalid(
            `Decisión #${i + 1}: no se puede saltar la tienda en fase ${run.phase} o tras realizar compras.`,
            i,
            run
          );
        }
        if (
          accion.rewardType !== 'FREE_PACK' &&
          accion.rewardType !== 'BONUS_COINS' &&
          accion.rewardType !== 'FOIL_UPGRADE'
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: recompensa al saltar tienda inválida (${String(accion.rewardType)}).`,
            i,
            run
          );
        }
        if (
          accion.foilTargetSquadIndex !== undefined &&
          (!Number.isInteger(accion.foilTargetSquadIndex) ||
            accion.foilTargetSquadIndex < 0 ||
            accion.foilTargetSquadIndex >= run.squad.length)
        ) {
          return buildInvalid(
            `Decisión #${i + 1}: índice de cromo para mejora FOIL inválido.`,
            i,
            run
          );
        }
        run = applySkipShopReward(
          run,
          accion.rewardType,
          runRng,
          accion.foilTargetSquadIndex
        );
        if (run.phase === 'PRE_MATCH') {
          const kicked = kickoffMatchHeadless(run);
          run = kicked.readyRun;
          matchRng = kicked.matchRng;
        }
        break;
      }

      case 'SIGUIENTE_PARTIDO': {
        if (run.phase !== 'SHOP') {
          return buildInvalid(
            `Decisión #${i + 1}: SIGUIENTE_PARTIDO inválido en fase ${run.phase}.`,
            i,
            run
          );
        }
        run = advanceFromShopToNextMatch(run);
        const kicked = kickoffMatchHeadless(run);
        run = kicked.readyRun;
        matchRng = kicked.matchRng;
        break;
      }

      case 'ABANDONAR_RUN': {
        if (run.phase === 'GAME_OVER' || run.matchesWon < 1) {
          return buildInvalid(
            `Decisión #${i + 1}: ABANDONAR_RUN requiere >= 1 partido ganado y run activa.`,
            i,
            run
          );
        }
        run = abandonRunToGameOver(run);
        break;
      }

      default:
        return buildInvalid(`Acción desconocida en decisión #${i + 1}.`, i, run);
    }
  }

  const resumenVerificado = summarizeRun(run);

  if (payload.resumenCliente) {
    const cli = payload.resumenCliente;
    if (
      cli.partidosGanados !== resumenVerificado.partidosGanados ||
      cli.divisionesSuperadas !== resumenVerificado.divisionesSuperadas ||
      cli.golesTotales !== resumenVerificado.golesTotales ||
      cli.faseFinal !== resumenVerificado.faseFinal ||
      Math.abs(cli.peligroAcumulado - resumenVerificado.peligroAcumulado) > 0.05
    ) {
      return buildInvalid(
        `Discrepancia detectada entre el cliente y la simulación determinista (Cliente: ${cli.partidosGanados}V/${cli.peligroAcumulado}P vs Motor: ${resumenVerificado.partidosGanados}V/${resumenVerificado.peligroAcumulado}P).`,
        decisiones.length,
        run
      );
    }
  }

  const digestInput = JSON.stringify({
    versionContenido,
    versionReglas,
    semilla,
    esRetoDiario,
    valida: true,
    decisiones,
    resumenVerificado,
  });

  return {
    valida: true,
    motivoInvalidez: null,
    hashCriptografico: sha256Hex(digestInput),
    versionContenido,
    versionReglas,
    semilla,
    esRetoDiario,
    decisionesValidadas: decisiones.length,
    resumenVerificado,
    finalRunState: run,
  };
}

// ============================================================================
// Verificación SERVIDOR del Reto Diario (Edge Function / modo local simulado)
// ============================================================================

/** Límite defensivo del log de decisiones aceptado por el servidor. */
export const DAILY_SERVER_MAX_DECISIONS = 5000;

export type DailyServerErrorCode =
  | 'DAILY_DATE_EXPIRED'
  | 'DAILY_DATE_INVALID'
  | 'DAILY_SEED_INVALID'
  | 'RULES_VERSION_MISMATCH'
  | 'CONTENT_VERSION_MISMATCH'
  | 'CATALOG_VERSION_MISMATCH'
  | 'MUTATOR_MISMATCH'
  | 'DECISIONS_MISSING'
  | 'DECISIONS_TOO_MANY'
  | 'REPLAY_INVALID';

export interface DailyServerVerifyPayload {
  semilla: string;
  versionContenido?: string;
  versionReglas?: string;
  versionCatalogo?: number;
  /**
   * Mutador que el cliente DICE haber jugado. Se ignora para derivar la run:
   * solo se usa para detectar falsificaciones (si difiere del derivado => rechazo).
   */
  modificadorId?: string | null;
  decisiones: AccionJugador[];
  resumenCliente?: RunClientSummary;
}

export interface DailyServerVerificationResult {
  ok: boolean;
  errorCode: DailyServerErrorCode | null;
  message: string | null;
  /** Contexto autoritativo derivado de la hora del servidor */
  dateKey: string;
  catalogVersion: number;
  modifierId: string;
  verification: VerificationResult | null;
}

/**
 * Verificación autoritativa de una run del Reto Diario.
 * - La fecha, el mutador y la versión de catálogo se derivan SIEMPRE de `serverNow` (UTC).
 * - Rechazo estricto si la semilla no es la del día UTC del servidor (`DAILY_DATE_EXPIRED`).
 * - Comprueba RULES_VERSION, CONTENT_VERSION y versión de catálogo de la era vigente.
 * - Rejuega las decisiones con el motor determinista (ganchos del mutador y RNG aislado incluidos).
 * - La puntuación válida es `verification.resumenVerificado`, nunca el resumen del cliente.
 */
export function verifyDailyRunServer(
  payload: DailyServerVerifyPayload,
  serverNow: Date
): DailyServerVerificationResult {
  const ctx = resolveDailyContextForServerDate(serverNow);
  const fail = (
    errorCode: DailyServerErrorCode,
    message: string,
    verification: VerificationResult | null = null
  ): DailyServerVerificationResult => ({
    ok: false,
    errorCode,
    message,
    dateKey: ctx.dateKey,
    catalogVersion: ctx.catalogVersion,
    modifierId: ctx.modifierId,
    verification,
  });

  const semilla = (payload?.semilla ?? '').toString().trim().toUpperCase();
  if (!semilla.startsWith('DAILY-')) {
    return fail('DAILY_SEED_INVALID', 'La semilla no corresponde a un reto diario.');
  }
  const seedDate = parseDateKeyFromDailySeed(semilla);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(seedDate)) {
    return fail('DAILY_SEED_INVALID', `Fecha de semilla malformada (${seedDate}).`);
  }
  if (seedDate < ctx.dateKey) {
    return fail(
      'DAILY_DATE_EXPIRED',
      `El reto del ${seedDate} ha caducado (hoy es ${ctx.dateKey} UTC).`
    );
  }
  if (seedDate > ctx.dateKey) {
    return fail(
      'DAILY_DATE_INVALID',
      `La semilla (${seedDate}) es posterior a la fecha del servidor (${ctx.dateKey}).`
    );
  }

  const versionReglas = payload.versionReglas;
  if (versionReglas !== RULES_VERSION) {
    return fail(
      'RULES_VERSION_MISMATCH',
      `Versión de reglas incompatible (${String(versionReglas)} !== ${RULES_VERSION}).`
    );
  }
  const versionContenido = payload.versionContenido;
  if (versionContenido !== CONTENT_VERSION) {
    return fail(
      'CONTENT_VERSION_MISMATCH',
      `Versión de contenido incompatible (${String(versionContenido)} !== ${CONTENT_VERSION}).`
    );
  }
  if (payload.versionCatalogo !== ctx.catalogVersion) {
    return fail(
      'CATALOG_VERSION_MISMATCH',
      `Versión de catálogo incompatible (${String(payload.versionCatalogo)} !== ${ctx.catalogVersion}).`
    );
  }
  if (
    payload.modificadorId !== undefined &&
    payload.modificadorId !== null &&
    payload.modificadorId !== ctx.modifierId
  ) {
    return fail(
      'MUTATOR_MISMATCH',
      `El mutador declarado (${payload.modificadorId}) no coincide con el del día (${ctx.modifierId}).`
    );
  }

  if (!Array.isArray(payload.decisiones) || payload.decisiones.length === 0) {
    return fail('DECISIONS_MISSING', 'El registro de decisiones está vacío.');
  }
  if (payload.decisiones.length > DAILY_SERVER_MAX_DECISIONS) {
    return fail(
      'DECISIONS_TOO_MANY',
      `Demasiadas decisiones (${payload.decisiones.length} > ${DAILY_SERVER_MAX_DECISIONS}).`
    );
  }

  const verification = verifyRun({
    versionContenido: CONTENT_VERSION,
    versionReglas: RULES_VERSION,
    semilla: ctx.dailySeed,
    esRetoDiario: true,
    decisiones: payload.decisiones,
    resumenCliente: payload.resumenCliente,
  });
  if (!verification.valida) {
    return fail(
      'REPLAY_INVALID',
      verification.motivoInvalidez ?? 'La re-simulación determinista falló.',
      verification
    );
  }
  if (verification.resumenVerificado.faseFinal !== 'GAME_OVER') {
    return fail(
      'REPLAY_INVALID',
      `La run del Reto Diario debe finalizar en GAME_OVER (fase final: ${verification.resumenVerificado.faseFinal}).`,
      verification
    );
  }

  const finalMeta = verification.finalRunState?.dailyChallenge;
  if (
    !finalMeta ||
    finalMeta.modifierId !== ctx.modifierId ||
    finalMeta.catalogVersion !== ctx.catalogVersion
  ) {
    return fail(
      'MUTATOR_MISMATCH',
      'La run rejugada no usa el mutador/catálogo derivado de la fecha del servidor.',
      verification
    );
  }

  return {
    ok: true,
    errorCode: null,
    message: null,
    dateKey: ctx.dateKey,
    catalogVersion: ctx.catalogVersion,
    modifierId: ctx.modifierId,
    verification,
  };
}

// ============================================================================
// Verificación SERVIDOR del Modo Carrera (Edge Function / modo local simulado)
// ============================================================================

/** Límite defensivo del log de decisiones aceptado por el servidor para Carrera. */
export const CAREER_SERVER_MAX_DECISIONS = 5000;

const CAREER_SEED_REGEX = /^RUN-[A-Za-z0-9_-]{4,64}$/;

export type CareerServerErrorCode =
  | 'CAREER_SEED_INVALID'
  | 'RULES_VERSION_MISMATCH'
  | 'CONTENT_VERSION_MISMATCH'
  | 'DECISIONS_MISSING'
  | 'DECISIONS_TOO_MANY'
  | 'REPLAY_INVALID';

export interface CareerServerVerifyPayload {
  semilla: string;
  versionContenido?: string;
  versionReglas?: string;
  decisiones: AccionJugador[];
  resumenCliente?: RunClientSummary;
}

export interface CareerServerVerificationResult {
  ok: boolean;
  errorCode: CareerServerErrorCode | null;
  message: string | null;
  semilla: string;
  verification: VerificationResult | null;
}

/**
 * Verificación autoritativa de una run de Modo Carrera (Nivel 1: replay determinista).
 * - Valida formato de semilla `RUN-*` (rechaza semillas diarias o arbitrarias).
 * - Comprueba RULES_VERSION, CONTENT_VERSION y límite defensivo de decisiones.
 * - Rejuega las decisiones con el motor determinista (`verifyRun`, `esRetoDiario: false`).
 * - Exige fase final `GAME_OVER` o `PROMOTED` con `division >= 4` (título continental / infinito).
 * - La puntuación válida es `verification.resumenVerificado`, nunca el resumen del cliente.
 */
export function verifyCareerRunServer(
  payload: CareerServerVerifyPayload
): CareerServerVerificationResult {
  const semilla = (payload?.semilla ?? '').toString().trim();
  const fail = (
    errorCode: CareerServerErrorCode,
    message: string,
    verification: VerificationResult | null = null
  ): CareerServerVerificationResult => ({
    ok: false,
    errorCode,
    message,
    semilla,
    verification,
  });

  if (
    !semilla ||
    semilla.toUpperCase().startsWith('DAILY-') ||
    !CAREER_SEED_REGEX.test(semilla)
  ) {
    return fail(
      'CAREER_SEED_INVALID',
      'La semilla no corresponde a una run de Carrera válida (formato RUN-*).'
    );
  }

  const versionReglas = payload.versionReglas;
  if (versionReglas !== RULES_VERSION) {
    return fail(
      'RULES_VERSION_MISMATCH',
      `Versión de reglas incompatible (${String(versionReglas)} !== ${RULES_VERSION}).`
    );
  }

  const versionContenido = payload.versionContenido;
  if (versionContenido !== CONTENT_VERSION) {
    return fail(
      'CONTENT_VERSION_MISMATCH',
      `Versión de contenido incompatible (${String(versionContenido)} !== ${CONTENT_VERSION}).`
    );
  }

  if (!Array.isArray(payload.decisiones) || payload.decisiones.length === 0) {
    return fail('DECISIONS_MISSING', 'El registro de decisiones está vacío.');
  }
  if (payload.decisiones.length > CAREER_SERVER_MAX_DECISIONS) {
    return fail(
      'DECISIONS_TOO_MANY',
      `Demasiadas decisiones (${payload.decisiones.length} > ${CAREER_SERVER_MAX_DECISIONS}).`
    );
  }

  const verification = verifyRun({
    versionContenido: CONTENT_VERSION,
    versionReglas: RULES_VERSION,
    semilla,
    esRetoDiario: false,
    decisiones: payload.decisiones,
    resumenCliente: payload.resumenCliente,
  });
  if (!verification.valida) {
    return fail(
      'REPLAY_INVALID',
      verification.motivoInvalidez ?? 'La re-simulación determinista falló.',
      verification
    );
  }

  const finalPhase = verification.resumenVerificado.faseFinal;
  const finalDivision = verification.finalRunState?.division ?? 0;
  const isAllowedFinalPhase =
    finalPhase === 'GAME_OVER' ||
    (finalPhase === 'PROMOTED' && finalDivision >= 4);

  if (!isAllowedFinalPhase) {
    return fail(
      'REPLAY_INVALID',
      `La run de Carrera debe finalizar en GAME_OVER o PROMOTED (división >= 4); fase final: ${finalPhase} (D${finalDivision}).`,
      verification
    );
  }

  return {
    ok: true,
    errorCode: null,
    message: null,
    semilla,
    verification,
  };
}
