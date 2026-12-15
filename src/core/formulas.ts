import { createMutatorRngStream, getMutatorById } from './daily';
import { getScaledPerkValue, PERK_BALANCE } from './data/perksData';
import {
  BossModifierId,
  CardContribution,
  ChanceCalculation,
  DailyModifierId,
  DivisionInfo,
  DuelOutcome,
  DuelResolution,
  FormationDefinition,
  FormationId,
  MatchType,
  Mutator,
  Perk,
  PerkEvaluationStep,
  PlayerCard,
  PokerCombo,
  Position,
  Revulsivo,
  SynergyBonus,
  SynergyTag,
  TacticalCardRole,
  TacticalRoleKind,
  TacticalSequenceSummary,
} from './types';

export const B0 = 140;
export const GROWTH_FACTOR_G = 2.2;
export const COMBO_SOFTCAP_K = 3;
export const MALDITO_BAR_MULTIPLIER = 1.2;
export const MIN_RIVAL_BAR_FLOOR_RATIO = 0.25;
export const PALO_WEAR_RIVAL_BARRA_PCT = -0.1;

export const FACTOR_TIPO: Record<MatchType, number> = {
  normal: 1.0,
  'mini-jefe': 1.25,
  jefe: 1.4,
};

export const DIVISIONS: readonly DivisionInfo[] = [
  { id: 1, name: 'Liga del Barro', tierLabel: '3ª División', b0: B0 },
  { id: 2, name: 'Copa de Cemento', tierLabel: '2ª División', b0: B0 },
  { id: 3, name: 'Superliga de Plata', tierLabel: '1ª División', b0: B0 },
  { id: 4, name: 'Olimpo Continental', tierLabel: 'División de Élite', b0: B0 },
  { id: 5, name: 'Modo Infinito · Élite', tierLabel: 'Élite Infinita', b0: B0 },
] as const;

export const BOSS_FACTOR_BY_DIVISION: Record<number, number> = {
  1: 1.4,
  2: 1.55,
  3: 1.8,
  4: 2.15,
};

export function getMatchesInDivision(division: number): number {
  return division <= 1 ? 3 : 4;
}

export function getInfiniteSeason(division: number): number {
  return division >= 5 ? division - 4 : 0;
}

export function getMatchFactor(division: number, matchType: MatchType): number {
  if (matchType !== 'jefe') {
    return FACTOR_TIPO[matchType];
  }
  return BOSS_FACTOR_BY_DIVISION[division] ?? 2.15;
}

/** Formation bonus tuning. */
export const FORMATION_442_BALANCED_MULT = 0.2;
export const FORMATION_433_CHIPS_PER_DEL = 12;
export const FORMATION_352_MULT_PER_MED = 0.08;
export const FORMATION_532_CHIPS_PER_DEF = 12;

export const FORMATIONS: Record<FormationId, FormationDefinition> = {
  '4-4-2': {
    id: '4-4-2',
    label: '4-4-2 Clásica',
    summary:
      '+0.20 Mult en jugadas equilibradas (3+ líneas distintas, ej. DEF+MED+DEL).',
    i18n: {
      es: {
        label: '4-4-2 Clásica',
        summary:
          '+0.20 Mult en jugadas equilibradas (3+ líneas distintas, ej. DEF+MED+DEL).',
      },
      en: {
        label: '4-4-2 Classic',
        summary:
          '+0.20 Mult on balanced plays (3+ distinct lines, e.g. DEF+MID+FWD).',
      },
    },
  },
  '5-3-2': {
    id: '5-3-2',
    label: '5-3-2 Muro Defensivo',
    summary:
      'Las jugadas con DEF tienen +1 carta de capacidad (hasta 6) y +12 PEGADA por cada DEF en la jugada.',
    i18n: {
      es: {
        label: '5-3-2 Muro Defensivo',
        summary:
          'Las jugadas con DEF tienen +1 carta de capacidad (hasta 6) y +12 PEGADA por cada DEF en la jugada.',
      },
      en: {
        label: '5-3-2 Defensive Wall',
        summary:
          'Plays including a DEF get +1 card capacity (up to 6) and +12 POWER for each DEF in the play.',
      },
    },
  },
  '4-3-3': {
    id: '4-3-3',
    label: '4-3-3 Tridente Ofensivo',
    summary:
      '+12 PEGADA por cada DEL que participe en la jugada.',
    i18n: {
      es: {
        label: '4-3-3 Tridente Ofensivo',
        summary:
          '+12 PEGADA por cada DEL que participe en la jugada.',
      },
      en: {
        label: '4-3-3 Attacking Trident',
        summary:
          '+12 POWER for each FWD in the play.',
      },
    },
  },
  '3-5-2': {
    id: '3-5-2',
    label: '3-5-2 Tiki-Taka',
    summary:
      '+0.08 Mult por cada MED que participe en la jugada.',
    i18n: {
      es: {
        label: '3-5-2 Tiki-Taka',
        summary:
          '+0.08 Mult por cada MED que participe en la jugada.',
      },
      en: {
        label: '3-5-2 Tiki-Taka',
        summary:
          '+0.08 Mult for each MID in the play.',
      },
    },
  },
};
export function getLocalizedFormationText(
  formationId: FormationId,
  lang: 'es' | 'en' = 'es'
): { label: string; summary: string } {
  const spec = FORMATIONS[formationId];
  return spec.i18n?.[lang] ?? { label: spec.label, summary: spec.summary };
}

export function hasFourFourTwoBalancedBonus(chain: readonly PlayerCard[]): boolean {
  return new Set<Position>(chain.map((c) => c.position)).size >= 3;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function clampAttribute(value: number): number {
  return Math.max(1, Math.min(99, Math.round(value)));
}

export function getDivisionInfo(division: number): DivisionInfo {
  if (division >= 5) {
    const season = getInfiniteSeason(division);
    return {
      id: division,
      name: season === 1 ? 'Modo Infinito · Élite' : `Modo Infinito · Temporada ${season}`,
      tierLabel: season === 1 ? 'Élite Infinita' : `Élite Infinita T${season}`,
      b0: B0,
    };
  }
  const clamped = Math.max(1, Math.min(4, division));
  return DIVISIONS[clamped - 1];
}

/**
 * Soft-cap threshold for Infinite Mode season s >= 1:
 * C = 100000 * (3 ^ (s - 1))
 */
export function computeSoftCapThreshold(infiniteSeason: number): number {
  if (infiniteSeason < 1) return Infinity;
  const raw = 100000 * Math.pow(3, infiniteSeason - 1);
  return Number.isFinite(raw) ? raw : Number.MAX_VALUE;
}

/**
 * Applies smooth logarithmic soft-cap compression above C = 100000 * (3^(s-1))
 * to prevent numeric overflow while preserving strict monotonicity.
 */
export function applyInfiniteSoftCap(value: number, infiniteSeason: number): number {
  if (!Number.isFinite(value)) return computeSoftCapThreshold(Math.max(1, infiniteSeason));
  if (infiniteSeason < 1) return round2(Math.max(0, value));
  const threshold = computeSoftCapThreshold(infiniteSeason);
  if (value <= threshold) {
    return round2(Math.max(0, value));
  }
  const ratio = value / threshold;
  const logFactor = Number.isFinite(ratio) ? Math.log10(ratio) : 300;
  return round2(threshold * (1 + logFactor));
}

/**
 * Soft-cap compression for total poker combo multiplier m >= 1:
 * m_efectivo = 1 + (m - 1) / (1 + (m - 1) / COMBO_SOFTCAP_K)
 */
export function applyComboSoftCap(rawComboMult: number): number {
  if (!Number.isFinite(rawComboMult) || rawComboMult <= 1) {
    return rawComboMult <= 0 ? 0 : round2(Math.max(1, rawComboMult));
  }
  const excess = rawComboMult - 1;
  return round2(1 + excess / (1 + excess / COMBO_SOFTCAP_K));
}

/**
 * Danger formula: Peligro = fichas * mult (with optional Infinite Mode soft-cap)
 */
export function computePeligro(
  fichas: number,
  mult: number,
  infiniteSeason = 0
): number {
  const raw = Math.max(0, fichas) * Math.max(0.1, mult);
  if (infiniteSeason >= 1) {
    return applyInfiniteSoftCap(raw, infiniteSeason);
  }
  return round2(raw);
}

/**
 * Rival Bar scaling:
 * - Divisions 1..4:
 *   BarraRival(d, k) = B0 * (G^(d-1)) * (1 + 0.15 * (k-1)) * MatchFactor(d, tipo)
 * - Infinite Mode (division >= 5, season s = division - 4):
 *   BarraÉlite(k, tipo) = B0 * (G^4) * (1 + 0.15 * (k-1)) * MatchFactor(5, tipo)
 *   BarraRival(s, k, tipo) = BarraÉlite(k, tipo) * (2.5 ^ (s - 1))
 */
export function computeBarraRival(
  division: number,
  matchNumber: number,
  matchType: MatchType
): number {
  const d = Math.max(1, division);
  const k = Math.max(1, matchNumber);
  const factor = getMatchFactor(d, matchType);

  if (d >= 5) {
    const season = getInfiniteSeason(d);
    const barraElite = B0 * Math.pow(GROWTH_FACTOR_G, 4) * (1 + 0.15 * (k - 1)) * factor;
    const raw = barraElite * Math.pow(2.5, season - 1);
    return Number.isFinite(raw) ? round2(raw) : computeSoftCapThreshold(season);
  }

  return round2(B0 * Math.pow(GROWTH_FACTOR_G, d - 1) * (1 + 0.15 * (k - 1)) * factor);
}

/**
 * Duel resolution:
 * BarraEfectiva = BarraRival * (1 + e) with e in [-0.10, +0.10]
 * GOL if Peligro >= BarraEfectiva
 * PALO if 0.90 * BarraEfectiva <= Peligro < BarraEfectiva
 * PARADA otherwise
 */
export function resolveDuel(
  peligro: number,
  barraRivalBase: number,
  adjustedBarraRival: number,
  varianceE: number
): DuelResolution {
  const clampedE = Math.max(-0.1, Math.min(0.1, varianceE));
  const barraEfectiva = round2(adjustedBarraRival * (1 + clampedE));
  const finalPeligro = round2(peligro);
  const rawPaloThreshold = 0.9 * barraEfectiva;
  const paloThreshold = round2(rawPaloThreshold);

  let outcome: DuelOutcome;
  if (finalPeligro >= barraEfectiva) {
    outcome = 'GOL';
  } else if (finalPeligro >= rawPaloThreshold || finalPeligro >= paloThreshold) {
    outcome = 'PALO';
  } else {
    outcome = 'PARADA';
  }

  return {
    barraRivalBase,
    adjustedBarraRival,
    varianceE: round2(clampedE),
    barraEfectiva,
    paloThreshold,
    peligro: finalPeligro,
    outcome,
  };
}

export interface PerkEvaluationContext {
  isHomeGame?: boolean;
  bossModifier?: BossModifierId;
  chain?: readonly PlayerCard[];
  chanceNumber?: number;
  chancesRegularTotal?: number;
  isExtraTime?: boolean;
  falso9CardId?: string | null;
  totalRunGoals?: number;
}

export function isRareOrSuperiorOrFoilCard(card: PlayerCard): boolean {
  if (card.edition === 'FOIL') return true;
  if (card.rarity === 'RARA' || card.rarity === 'LEGENDARIA') return true;
  if (card.rarity === 'COMUN') return false;
  return card.attributes.calidad >= 36;
}

/**
 * Evaluates active perks strictly from left to right (index 0 .. N-1).
 */
export function evaluatePerksLeftToRight(
  perks: readonly Perk[],
  initialFichas: number,
  initialMult: number,
  initialRivalBarraPct: number,
  context: PerkEvaluationContext = {}
): {
  fichas: number;
  mult: number;
  rivalBarraPct: number;
  steps: PerkEvaluationStep[];
} {
  let fichas = round2(initialFichas);
  let mult = round2(initialMult);
  let rivalBarraPct = round2(initialRivalBarraPct);
  const steps: PerkEvaluationStep[] = [];
  const isHomeGame = context.isHomeGame ?? true;
  const bossModifier = context.bossModifier ?? 'NONE';
  const chain = context.chain ?? [];
  const chanceNumber = context.chanceNumber ?? 1;
  const chancesRegularTotal = Math.max(1, context.chancesRegularTotal ?? 4);
  const isExtraTime = context.isExtraTime ?? false;
  const falso9CardId = context.falso9CardId ?? null;
  const totalRunGoals = Math.max(0, context.totalRunGoals ?? 0);

  const defCount = chain.filter((c) => c.position === 'DEF').length;
  const porCount = chain.filter((c) => c.position === 'POR').length;
  const defPorCount = defCount + porCount;
  const medCount = chain.filter((c) => c.position === 'MED').length;
  const delCount = chain.filter(
    (c) => c.position === 'DEL' || (falso9CardId !== null && c.id === falso9CardId)
  ).length;
  const hasPor = porCount > 0;
  const canteranoCount = chain.filter(
    (c) => c.tags.includes('Canterano') || c.edition === 'CANTERANO'
  ).length;
  const crackCount = chain.filter((c) => c.tags.includes('Crack')).length;
  const hasConsecutiveMeds = chain.some(
    (c, idx) => idx > 0 && chain[idx - 1].position === 'MED' && c.position === 'MED'
  );
  const lastCard = chain[chain.length - 1];
  const lastIsDel = Boolean(
    lastCard &&
      (lastCard.position === 'DEL' ||
        (falso9CardId !== null && lastCard.id === falso9CardId))
  );
  const hasDirectDefToDelJump = chain.some(
    (c, idx) =>
      idx > 0 &&
      chain[idx - 1].position === 'DEF' &&
      (c.position === 'DEL' || (falso9CardId !== null && c.id === falso9CardId))
  );

  for (let i = 0; i < perks.length; i++) {
    const perk = perks[i];
    const fichasBefore = fichas;
    const multBefore = mult;
    const rivalBarraPctBefore = rivalBarraPct;
    const special = perk.specialEffect ?? 'NONE';
    let blockedByBossModifier = false;
    let stepValue = perk.value;

    switch (special) {
      case 'MALETIN_KICKOFF_15':
      case 'MALETIN_KICKOFF_25':
      case 'RULETA_X3_OR_PALO':
      case 'INYECCION_REVIVE_2':
      case 'SUERO_REVIVE_1':
      case 'PRIMA_POR_GOL_2':
      case 'FALSO_9':
      case 'LASER_VERDE_MULT3':
      case 'MANO_DE_DIOS_PALO_GOL':
      case 'CAJA_B_MASIA_WIN_COINS':
      case 'OJEADOR_ELITE_RARE_DISCOUNT':
        // Regla especial aplicada en inicio, duelo, tienda o post-partido
        break;

      case 'HOOLIGANS_HOME_15':
      case 'HOOLIGANS_HOME_25':
        if (isHomeGame) {
          rivalBarraPct = round2(rivalBarraPct + perk.value);
        }
        break;

      case 'FACTOR_ESTADIO_HOME_20':
        if (isHomeGame) {
          fichas = round2(fichas + perk.value);
        }
        break;

      case 'PASE_HUECO_2_MED_25':
        if (medCount >= 2) {
          fichas = round2(fichas + (perk.value || 25));
        }
        break;

      case 'AUTOBUS_DEF_35':
        if (defCount >= 1) {
          fichas = round2(fichas + (perk.value || 35));
        }
        break;

      case 'CORNER_3PLUS_30':
        if (chain.length >= 3) {
          fichas = round2(fichas + (perk.value || 30));
        }
        break;

      case 'CANTERA_CHIPS_18':
        if (canteranoCount > 0) {
          fichas = round2(fichas + canteranoCount * (perk.value || 18));
        }
        break;

      case 'POR_MULT_60':
        if (hasPor) {
          mult = round2(mult + (perk.value || 0.6));
        }
        break;

      case 'FISICO70_CHIPS_28':
        if (chain.some((c) => c.attributes.fisico >= 70)) {
          fichas = round2(fichas + (perk.value || 28));
        }
        break;

      case 'FIRST_ATTACK_CHIPS_35':
        if (chanceNumber === 1) {
          fichas = round2(fichas + (perk.value || 35));
        }
        break;

      case 'GRADA_HOME_MULT_45':
        if (isHomeGame) {
          mult = round2(mult + (perk.value || 0.45));
        }
        break;

      case 'DEL_CHIPS_15':
        if (delCount > 0) {
          fichas = round2(fichas + delCount * (perk.value || 15));
        }
        break;

      case 'ALL_FIS60_MULT_50':
        if (chain.length > 0 && chain.every((c) => c.attributes.fisico >= 60)) {
          mult = round2(mult + (perk.value || 0.5));
        }
        break;

      case 'MARCAJE_DEF_10':
        if (defCount >= 1) {
          rivalBarraPct = round2(rivalBarraPct + (perk.value || -0.1));
        }
        break;

      case 'CATENACCIO_ROTO_2DEF_X2':
        if (defCount >= 2) {
          const factor = perk.value || 2.0;
          if (bossModifier === 'PETRODOLARES_MIN_X2' && factor < 2.0) {
            blockedByBossModifier = true;
          } else {
            mult = round2(mult * factor);
          }
        }
        break;

      case 'ASPERSOR_2CARDS_X2_PEGADA':
        if (chain.length === 2) {
          fichas = round2(fichas * 2);
        }
        break;

      case 'NUEVE_TANQUE_50': {
        let extraNueveChips = 0;
        for (let idx = 1; idx < chain.length; idx++) {
          const curr = chain[idx];
          const prev = chain[idx - 1];
          const isCurrDel =
            curr.position === 'DEL' ||
            (falso9CardId !== null && curr.id === falso9CardId);
          const afterWingOrForward =
            prev.position === 'MED' || prev.position === 'DEL';
          const blockedBarro =
            bossModifier === 'BARRO_FISICO_60' && curr.attributes.fisico < 60;
          if (isCurrDel && afterWingOrForward && !blockedBarro) {
            extraNueveChips = round2(
              extraNueveChips + clampAttribute(curr.attributes.calidad) * 0.5
            );
          }
        }
        if (extraNueveChips > 0) {
          fichas = round2(fichas + extraNueveChips);
        }
        break;
      }

      case 'PARED_INFINITA_MULT_50':
        if (hasConsecutiveMeds) {
          mult = round2(mult + (perk.value || 0.5));
        }
        break;

      case 'CLIMAX_BARRA_MINUS_18':
        if (chanceNumber >= chancesRegularTotal || isExtraTime) {
          rivalBarraPct = round2(rivalBarraPct + (perk.value || -0.18));
        }
        break;

      case 'CRACK_DUO_X2':
        if (crackCount >= 2) {
          const factor = perk.value || 2.0;
          if (bossModifier === 'PETRODOLARES_MIN_X2' && factor < 2.0) {
            blockedByBossModifier = true;
          } else {
            mult = round2(mult * factor);
          }
        }
        break;

      case 'REMATE_DEL_CHIPS_55': {
        const lastCard = chain[chain.length - 1];
        if (
          lastCard &&
          (lastCard.position === 'DEL' ||
            (falso9CardId !== null && lastCard.id === falso9CardId))
        ) {
          fichas = round2(fichas + (perk.value || 55));
        }
        break;
      }

      case 'BARRILETE_CHANCE4_X3_PEGADA':
        if (chanceNumber >= chancesRegularTotal && chain.length > 0) {
          let bestCalidad = 0;
          for (const card of chain) {
            const blockedBarro =
              bossModifier === 'BARRO_FISICO_60' && card.attributes.fisico < 60;
            if (!blockedBarro) {
              bestCalidad = Math.max(
                bestCalidad,
                clampAttribute(card.attributes.calidad)
              );
            }
          }
          if (bestCalidad > 0) {
            // Base 1x + 2x extra = x3.0 PEGADA del mejor cromo
            fichas = round2(fichas + bestCalidad * 2);
          }
        }
        break;

      case 'RONDO_ETERNO_PARED_CONTROL':
        stepValue = getScaledPerkValue(perk, totalRunGoals);
        fichas = round2(fichas + stepValue);
        break;

      case 'CAZAGOLES_CONTRA_GOALS_MULT':
        stepValue = getScaledPerkValue(perk, totalRunGoals);
        mult = round2(mult + stepValue);
        break;

      case 'FORTIN_INEXPUGNABLE_2DEF_WIN':
        stepValue = getScaledPerkValue(perk, totalRunGoals);
        fichas = round2(fichas + stepValue);
        break;

      case 'CLAUSULA_RESCISION_SHOP_MULT':
        stepValue = getScaledPerkValue(perk, totalRunGoals);
        mult = round2(mult + stepValue);
        break;

      case 'METRONOMO_CENTRO_4CARDS_2MED_MULT': {
        const cfg = PERK_BALANCE.METRONOMO_CENTRO;
        stepValue = cfg.multBonus;
        if (chain.length >= cfg.minCards && medCount >= cfg.minMed) {
          mult = round2(mult + cfg.multBonus);
        }
        break;
      }

      case 'CEREBRO_TOTAL_5CARDS_3MED_XMULT': {
        const cfg = PERK_BALANCE.CEREBRO_TOTAL;
        stepValue = cfg.multFactor;
        if (chain.length === cfg.exactCards && medCount >= cfg.minMed) {
          if (bossModifier === 'PETRODOLARES_MIN_X2' && cfg.multFactor < 2.0) {
            blockedByBossModifier = true;
          } else {
            mult = round2(mult * cfg.multFactor);
          }
        }
        break;
      }

      case 'BALON_LARGO_FAST_CHIPS': {
        const cfg = PERK_BALANCE.BALON_EN_LARGO;
        stepValue = cfg.chipsBonus;
        if (
          chain.length >= cfg.minCards &&
          chain.length <= cfg.maxCards &&
          (medCount === 0 || hasDirectDefToDelJump)
        ) {
          fichas = round2(fichas + cfg.chipsBonus);
        }
        break;
      }

      case 'ZANCADA_SUPERSONICA_DEL_FIS75_MULT': {
        const cfg = PERK_BALANCE.ZANCADA_SUPERSONICA;
        stepValue = cfg.multBonus;
        if (
          chain.length > 0 &&
          chain.length <= cfg.maxCards &&
          lastIsDel &&
          lastCard!.attributes.fisico >= cfg.minFisico
        ) {
          mult = round2(mult + cfg.multBonus);
        }
        break;
      }

      case 'CONTRAGOLPE_QUIRURGICO_FAST_XMULT': {
        const cfg = PERK_BALANCE.CONTRAGOLPE_QUIRURGICO;
        stepValue = cfg.multFactor;
        if (chain.length >= cfg.minCards && chain.length <= cfg.maxCards) {
          if (bossModifier === 'PETRODOLARES_MIN_X2' && cfg.multFactor < 2.0) {
            blockedByBossModifier = true;
          } else {
            mult = round2(mult * cfg.multFactor);
          }
        }
        break;
      }

      case 'DOBLE_CERROJO_DEFPOR_CHIPS': {
        const cfg = PERK_BALANCE.DOBLE_CERROJO;
        stepValue = cfg.chipsPerDefPor;
        if (defPorCount > 0) {
          fichas = round2(fichas + defPorCount * cfg.chipsPerDefPor);
        }
        break;
      }

      case 'HORMIGON_ARMADO_RIVAL_PCT': {
        const cfg = PERK_BALANCE.HORMIGON_ARMADO;
        stepValue = cfg.rivalBarraPct;
        if (defPorCount >= cfg.minDefPor) {
          rivalBarraPct = round2(rivalBarraPct + cfg.rivalBarraPct);
        }
        break;
      }

      case 'BUS_DOS_PISOS_3DEFPOR_XMULT': {
        const cfg = PERK_BALANCE.BUS_DOS_PISOS;
        stepValue = cfg.multFactor;
        if (defPorCount >= cfg.minDefPor) {
          if (bossModifier === 'PETRODOLARES_MIN_X2' && cfg.multFactor < 2.0) {
            blockedByBossModifier = true;
          } else {
            mult = round2(mult * cfg.multFactor);
          }
        }
        break;
      }

      case 'EGO_GALACTICO_SHORT_STAR_MULT': {
        const cfg = PERK_BALANCE.EGO_GALACTICO;
        stepValue = cfg.multBonus;
        if (
          chain.length > 0 &&
          chain.length <= cfg.maxCards &&
          chain.some((c) => isRareOrSuperiorOrFoilCard(c))
        ) {
          mult = round2(mult + cfg.multBonus);
        }
        break;
      }

      case 'TRIDENTE_GALACTICO_3STARS_XMULT': {
        const cfg = PERK_BALANCE.TRIDENTE_GALACTICO;
        stepValue = cfg.multFactor;
        if (
          chain.length === cfg.exactCards &&
          chain.every((c) => isRareOrSuperiorOrFoilCard(c))
        ) {
          if (bossModifier === 'PETRODOLARES_MIN_X2' && cfg.multFactor < 2.0) {
            blockedByBossModifier = true;
          } else {
            mult = round2(mult * cfg.multFactor);
          }
        }
        break;
      }

      case 'NONE':
      default:
        switch (perk.operation) {
          case '+fichas':
            fichas = round2(fichas + perk.value);
            break;
          case '+mult':
            mult = round2(mult + perk.value);
            break;
          case 'x_mult':
            if (bossModifier === 'PETRODOLARES_MIN_X2' && perk.value < 2.0) {
              blockedByBossModifier = true;
            } else {
              mult = round2(mult * perk.value);
            }
            break;
          case 'rival_barra_pct':
            rivalBarraPct = round2(rivalBarraPct + perk.value);
            break;
        }
        break;
    }

    steps.push({
      slotIndex: i,
      perkId: perk.id,
      perkName: perk.name,
      operation: perk.operation,
      value: stepValue,
      fichasBefore,
      multBefore,
      rivalBarraPctBefore,
      fichasAfter: fichas,
      multAfter: mult,
      rivalBarraPctAfter: rivalBarraPct,
      blockedByBossModifier,
    });
  }

  return { fichas, mult, rivalBarraPct, steps };
}

export function evaluateSynergies(chain: readonly PlayerCard[]): SynergyBonus[] {
  const grouped = new Map<SynergyTag, PlayerCard[]>();
  for (const card of chain) {
    const effectiveTags: SynergyTag[] =
      card.edition === 'CANTERANO' && !card.tags.includes('Canterano')
        ? [...card.tags, 'Canterano']
        : card.tags;
    for (const tag of effectiveTags) {
      const list = grouped.get(tag) ?? [];
      list.push(card);
      grouped.set(tag, list);
    }
  }

  const bonuses: SynergyBonus[] = [];
  for (const [tag, cards] of grouped.entries()) {
    if (cards.length < 2) continue;
    const avgFisico =
      cards.reduce((sum, c) => sum + c.attributes.fisico, 0) / cards.length;
    const avgMentalidad =
      cards.reduce((sum, c) => sum + c.attributes.mentalidad, 0) / cards.length;

    switch (tag) {
      case 'Canterano':
        bonuses.push({
          tag,
          count: cards.length,
          chipsBonus: 8 * cards.length,
          multBonus: 0,
          rivalBarraPctBonus: 0,
          description: `+${8 * cards.length} PEGADA (${cards.length} cromos Canterano)`,
        });
        break;
      case 'Veterano': {
        const m = avgMentalidad >= 60 ? 0.15 : 0.08;
        bonuses.push({
          tag,
          count: cards.length,
          chipsBonus: 0,
          multBonus: m,
          rivalBarraPctBonus: 0,
          description: `+${m} mult (Mentalidad media ${Math.round(avgMentalidad)})`,
        });
        break;
      }
      case 'Crack':
        bonuses.push({
          tag,
          count: cards.length,
          chipsBonus: 0,
          multBonus: 0.25,
          rivalBarraPctBonus: 0,
          description: '+0.25 mult (2+ Crack en cadena)',
        });
        break;
      case 'Bocazas':
        bonuses.push({
          tag,
          count: cards.length,
          chipsBonus: 0,
          multBonus: 0.3,
          rivalBarraPctBonus: 0.05,
          description: '+0.30 mult, +5% barra rival',
        });
        break;
      case 'Muro':
        bonuses.push({
          tag,
          count: cards.length,
          chipsBonus: 0,
          multBonus: 0,
          rivalBarraPctBonus: -0.08,
          description: '-8% barra rival',
        });
        break;
      case 'Tanque': {
        const c = avgFisico >= 65 ? 15 : 8;
        bonuses.push({
          tag,
          count: cards.length,
          chipsBonus: c,
          multBonus: 0,
          rivalBarraPctBonus: 0,
          description: `+${c} PEGADA (Físico medio ${Math.round(avgFisico)})`,
        });
        break;
      }
    }
  }

  return bonuses;
}

export function findFalso9CardId(
  chain: readonly PlayerCard[],
  perks: readonly Perk[]
): string | null {
  const hasFalso9 = perks.some((p) => p.specialEffect === 'FALSO_9');
  if (!hasFalso9) return null;

  let best: PlayerCard | null = null;
  for (const card of chain) {
    if (card.position !== 'MED') continue;
    if (!best || card.attributes.calidad >= best.attributes.calidad) {
      best = card;
    }
  }
  return best ? best.id : null;
}

const PITCH_RANK: Record<Position, number> = {
  POR: 0,
  DEF: 1,
  MED: 2,
  DEL: 3,
};

export function isStrictPitchProgression(
  chain: readonly PlayerCard[],
  falso9CardId: string | null = null
): boolean {
  if (chain.length < 3) return false;

  const progressionPos = (idx: number): Position => {
    const card = chain[idx];
    if (
      idx === chain.length - 1 &&
      falso9CardId &&
      card.id === falso9CardId &&
      card.position === 'MED'
    ) {
      return 'DEL';
    }
    return card.position;
  };

  const firstPos = progressionPos(0);
  const lastPos = progressionPos(chain.length - 1);
  if (firstPos !== 'POR' && firstPos !== 'DEF') return false;
  if (lastPos !== 'DEL') return false;

  const hasMidfield = chain.some(
    (c, idx) => idx > 0 && idx < chain.length - 1 && c.position === 'MED'
  );
  if (!hasMidfield) return false;

  for (let i = 0; i < chain.length - 1; i++) {
    if (PITCH_RANK[progressionPos(i)] > PITCH_RANK[progressionPos(i + 1)]) {
      return false;
    }
  }
  return true;
}

export function evaluateTacticalSequence(
  chain: readonly PlayerCard[],
  options: {
    falso9CardId?: string | null;
    bossModifier?: BossModifierId;
  } = {}
): TacticalSequenceSummary {
  const falso9Id = options.falso9CardId ?? null;
  const bossModifier = options.bossModifier ?? 'NONE';

  if (chain.length === 0) {
    return {
      cardRoles: [],
      salidaLimpiaActive: false,
      salidaLimpiaChips: 0,
      middleMedCount: 0,
      middleMedMultBonus: 0,
      paredRapidaActive: false,
      paredRapidaChips: 0,
      definicionActive: false,
      definicionChips: 0,
      jugadaDePizarraActive: false,
    };
  }

  let salidaLimpiaActive = false;
  let salidaLimpiaChips = 0;
  let middleMedCount = 0;
  let middleMedMultBonus = 0;
  let paredRapidaActive = false;
  let paredRapidaChips = 0;
  let definicionActive = false;
  let definicionChips = 0;

  const cardRoles: TacticalCardRole[] = [];

  for (let i = 0; i < chain.length; i++) {
    const card = chain[i];
    const isFirst = i === 0;
    const isLast = chain.length >= 2 && i === chain.length - 1;
    const isMiddle = !isFirst && !isLast;
    const isFalso9Final =
      isLast && falso9Id === card.id && card.position === 'MED';
    const effectivePosition: Position = isFalso9Final ? 'DEL' : card.position;

    const paredWithPrevious =
      i > 0 && chain[i - 1].position === 'MED' && card.position === 'MED';
    if (paredWithPrevious && !paredRapidaActive) {
      paredRapidaActive = true;
      paredRapidaChips = 30;
    }

    let role: TacticalRoleKind;
    let roleLabel: string;
    let bonusLabel: string | null = null;
    let bonusActive = false;
    let chipsBonus = 0;
    let multBonus = 0;

    if (isFirst) {
      role = 'SALIDA';
      roleLabel = `1º Salida: ${card.position}`;
      if (card.position === 'DEF' || card.position === 'POR') {
        salidaLimpiaActive = true;
        salidaLimpiaChips = 25;
        bonusActive = true;
        chipsBonus = 25;
        bonusLabel = 'Salida Limpia +25 PEGADA';
      }
    } else if (isLast) {
      role = 'REMATE';
      roleLabel = `${i + 1}º Remate: ${card.position}`;
      if (effectivePosition === 'DEL') {
        const blocked =
          bossModifier === 'BARRO_FISICO_60' && card.attributes.fisico < 60;
        const calidad = clampAttribute(card.attributes.calidad);
        definicionActive = !blocked;
        definicionChips = blocked ? 0 : round2(calidad * 0.5);
        bonusActive = !blocked;
        chipsBonus = definicionChips;
        bonusLabel = blocked
          ? 'Bloqueado (FÍS < 60)'
          : `Definición +50% (+${definicionChips} PEGADA)`;
      } else {
        bonusLabel = 'Sin remate (No DEL)';
      }
    } else if (isMiddle) {
      role = 'PASE';
      roleLabel = `${i + 1}º Pase: ${card.position}`;
      if (card.position === 'MED') {
        middleMedCount += 1;
        middleMedMultBonus = round2(middleMedMultBonus + 0.35);
        bonusActive = true;
        multBonus = 0.35;
        bonusLabel = '+0.35 Mult';
      }
    } else {
      role = 'PASE';
      roleLabel = `${i + 1}º Pase: ${card.position}`;
    }

    cardRoles.push({
      index: i,
      cardId: card.id,
      position: card.position,
      effectivePosition,
      role,
      roleLabel,
      bonusLabel,
      bonusActive,
      chipsBonus,
      multBonus,
      paredWithPrevious,
    });
  }

  const jugadaDePizarraActive = isStrictPitchProgression(chain, falso9Id);

  return {
    cardRoles,
    salidaLimpiaActive,
    salidaLimpiaChips,
    middleMedCount,
    middleMedMultBonus,
    paredRapidaActive,
    paredRapidaChips,
    definicionActive,
    definicionChips,
    jugadaDePizarraActive,
  };
}

export function evaluatePokerCombos(
  chain: readonly PlayerCard[],
  options: { falso9CardId?: string | null } = {}
): PokerCombo[] {
  if (chain.length < 2) return [];

  const falso9Id = options.falso9CardId ?? null;
  const hasFalso9InChain = Boolean(
    falso9Id && chain.some((c) => c.id === falso9Id && c.position === 'MED')
  );

  const defCount = chain.filter((c) => c.position === 'DEF').length;
  const medCount = chain.filter((c) => c.position === 'MED').length;
  const delOriginalCount = chain.filter((c) => c.position === 'DEL').length;
  const delCount = delOriginalCount + (hasFalso9InChain ? 1 : 0);

  const highQualityCount = chain.filter(
    (c) => clampAttribute(c.attributes.calidad) >= 60
  ).length;
  const canteranoCount = chain.filter(
    (c) => c.tags.includes('Canterano') || c.edition === 'CANTERANO'
  ).length;
  const crackCount = chain.filter((c) => c.tags.includes('Crack')).length;
  const muroCount = chain.filter((c) => c.tags.includes('Muro')).length;
  const finisherCard = chain[chain.length - 1];
  const hasTanqueFinisher = Boolean(finisherCard && finisherCard.tags.includes('Tanque'));

  const combos: PokerCombo[] = [];

  // 2-Card Combos
  if (chain.length === 2) {
    if (defCount === 1 && delCount === 1) {
      combos.push({
        id: 'CONTRAGOLPE_DIRECTO',
        name: 'Contragolpe Directo',
        requirementLabel: 'DEF + DEL',
        effectLabel: 'x1.3 Mult',
        chipsBonus: 0,
        multFactor: 1.3,
      });
    }

    if (medCount === 2) {
      combos.push({
        id: 'PARED_CORTA',
        name: 'Pared Corta',
        requirementLabel: 'MED + MED',
        effectLabel: '+25 PEGADA',
        chipsBonus: 25,
        multFactor: 1,
      });
    }

    if (delCount === 2) {
      combos.push({
        id: 'DOBLE_DELANTERO',
        name: 'Doble Delantero',
        requirementLabel: 'DEL + DEL',
        effectLabel: '+35 PEGADA',
        chipsBonus: 35,
        multFactor: 1,
      });
    }
  }

  // Perfect Buildup Super-Combo: Strict Pitch Progression (e.g. DEF -> MED -> DEL or DEF -> MED -> MED -> DEL)
  if (isStrictPitchProgression(chain, falso9Id)) {
    combos.push({
      id: 'JUGADA_DE_PIZARRA',
      name: '¡JUGADA DE PIZARRA!',
      requirementLabel: 'Progresión estricta DEF → MED → DEL',
      effectLabel: 'x2.0 Mult',
      chipsBonus: 0,
      multFactor: 2.0,
    });
  }

  if (chain.length >= 4 && highQualityCount >= 4) {
    combos.push({
      id: 'TIKI_TAKA_TOTAL',
      name: 'Tiki-Taka Total',
      requirementLabel: '4+ cromos con CAL ≥ 60',
      effectLabel: '+60 PEGADA · x1.5 Mult',
      chipsBonus: 60,
      multFactor: 1.5,
    });
  }

  if (chain.length >= 5) {
    combos.push({
      id: 'ASEDIO_DESESPERADA',
      name: 'Asedio Masivo',
      requirementLabel: '5+ cromos (agota al grupo)',
      effectLabel: 'x2.5 Mult',
      chipsBonus: 0,
      multFactor: 2.5,
    });
  }

  // Standard 3+ Card Combos
  if (defCount >= 2 && delCount >= 1) {
    combos.push({
      id: 'CONTRAGOLPE_LETAL',
      name: 'Contragolpe Letal',
      requirementLabel: '2 DEF + 1 DEL',
      effectLabel: 'x1.8 Mult',
      chipsBonus: 0,
      multFactor: 1.8,
    });
  }

  if (defCount >= 1 && medCount >= 1 && delCount >= 1) {
    combos.push({
      id: 'TRANSICION_PERFECTA',
      name: 'Transición Perfecta',
      requirementLabel: 'DEF + MED + DEL',
      effectLabel: 'x1.5 Mult',
      chipsBonus: 0,
      multFactor: 1.5,
    });
  }

  if (delCount >= 3) {
    combos.push({
      id: 'TRIDENTE_OFENSIVO',
      name: 'Tridente Ofensivo',
      requirementLabel: '3 DEL',
      effectLabel: '+50 PEGADA',
      chipsBonus: 50,
      multFactor: 1,
    });
  }

  if (medCount >= 3) {
    combos.push({
      id: 'CONTROL_TOTAL',
      name: 'Control Total',
      requirementLabel: '3 MED',
      effectLabel: '+40 PEGADA',
      chipsBonus: 40,
      multFactor: 1,
    });
  }

  if (canteranoCount >= 2) {
    combos.push({
      id: 'QUIMICA_CANTERA',
      name: 'Química de Cantera',
      requirementLabel: '2+ Canteranos',
      effectLabel: '+25 PEGADA',
      chipsBonus: 25,
      multFactor: 1,
    });
  }

  if (crackCount >= 2) {
    combos.push({
      id: 'SOCIEDAD_GALACTICA',
      name: 'Sociedad Galáctica',
      requirementLabel: '2+ Cracks',
      effectLabel: 'x1.4 Mult',
      chipsBonus: 0,
      multFactor: 1.4,
    });
  }

  if (muroCount >= 2) {
    combos.push({
      id: 'MURO_INFRANQUEABLE',
      name: 'Muro Infranqueable',
      requirementLabel: '2+ Muros',
      effectLabel: '+30 PEGADA',
      chipsBonus: 30,
      multFactor: 1,
    });
  }

  if (hasTanqueFinisher) {
    combos.push({
      id: 'TANQUE_ROMPEDOR',
      name: 'Tanque Rompedor',
      requirementLabel: 'Tanque rematando',
      effectLabel: '+40 PEGADA',
      chipsBonus: 40,
      multFactor: 1,
    });
  }

  return combos;
}

export interface CalculateChanceInput {
  chain: readonly PlayerCard[];
  formation: FormationId;
  formationChainBonusApplied: boolean;
  perks: readonly Perk[];
  revulsivo: Revulsivo | null;
  barraRivalBase: number;
  kickoffBarraOriginal?: number;
  paloWearActive?: boolean;
  isExtraTime: boolean;
  bossModifier?: BossModifierId;
  dailyModifierId?: DailyModifierId | null;
  mutatorOverride?: Mutator | null;
  division?: number;
  matchNumber?: number;
  matchSeed?: string;
  enablePokerCombos?: boolean;
  enableTacticalOrder?: boolean;
  isHomeGame?: boolean;
  chanceNumber?: number;
  chancesRegularTotal?: number;
  infiniteSeason?: number;
  totalRunGoals?: number;
}

/**
 * Calculates full Peligro breakdown for an extracted chain of cards,
 * applying Tactical Selection Order (or legacy finisher), Falso 9, Editions, Formation,
 * Synergies, High-Tier Poker Combos, Left-to-Right Perks, Boss Modifiers, Soft-Cap, and optional Revulsivo.
 */
export function calculateChance(input: CalculateChanceInput): ChanceCalculation {
  const {
    chain,
    formation,
    formationChainBonusApplied,
    perks,
    revulsivo,
    barraRivalBase,
    kickoffBarraOriginal,
    paloWearActive = false,
    isExtraTime,
    bossModifier = 'NONE',
    dailyModifierId = null,
    mutatorOverride = null,
    division = 1,
    matchNumber = 1,
    matchSeed = 'NO-SEED',
    enablePokerCombos = false,
    enableTacticalOrder = false,
    isHomeGame = true,
    chanceNumber = 1,
    chancesRegularTotal = 4,
    infiniteSeason = 0,
    totalRunGoals = 0,
  } = input;

  if (chain.length === 0) {
    throw new Error('Cannot calculate chance with an empty card chain');
  }

  const finisherCard = chain[chain.length - 1];
  const falso9CardId = findFalso9CardId(chain, perks);
  const tacticalSequence = enableTacticalOrder
    ? evaluateTacticalSequence(chain, { falso9CardId, bossModifier })
    : undefined;
  const cardContributions: CardContribution[] = [];

  let fichas = 0;
  let mult = 1.0;
  let malditoCount = 0;

  for (let i = 0; i < chain.length; i++) {
    const card = chain[i];
    const isFinisher = i === chain.length - 1;
    const isFalso9 = falso9CardId === card.id;
    const baseCalidad = clampAttribute(card.attributes.calidad);
    const blockedByBossModifier =
      bossModifier === 'BARRO_FISICO_60' && card.attributes.fisico < 60;

    const effectiveCalidad = blockedByBossModifier ? 0 : baseCalidad;

    let finisherBonusChips = 0;
    if (enableTacticalOrder) {
      if (isFinisher) {
        // Strict tactical finisher: +50% Calidad ONLY if final card is DEL (or Falso 9)
        finisherBonusChips = tacticalSequence?.definicionChips ?? 0;
      } else if (isFalso9 && !blockedByBossModifier) {
        // Falso 9 middle midfielder also gains finisher bonus
        finisherBonusChips = round2(baseCalidad * 0.25);
      }
    } else {
      finisherBonusChips =
        (isFinisher || isFalso9) && !blockedByBossModifier
          ? round2(baseCalidad * 0.25)
          : 0;
    }

    let editionChips = 0;
    let editionMultFactor = 1;
    let editionRivalBarraPct = 0;
    let blockedMultByBossModifier = false;

    switch (card.edition) {
      case 'FOIL':
        editionChips = blockedByBossModifier ? 0 : 20;
        break;
      case 'HOLOGRAFICO':
        if (bossModifier === 'PETRODOLARES_MIN_X2') {
          blockedMultByBossModifier = true;
          editionMultFactor = 1;
        } else {
          editionMultFactor = 1.5;
        }
        break;
      case 'MALDITO':
        editionMultFactor = 2.0;
        editionRivalBarraPct = round2(MALDITO_BAR_MULTIPLIER - 1);
        malditoCount += 1;
        break;
      case 'CANTERANO':
      case 'NORMAL':
        break;
    }

    fichas = round2(fichas + effectiveCalidad + finisherBonusChips + editionChips);
    mult = round2(mult * editionMultFactor);

    cardContributions.push({
      cardId: card.id,
      cardName: card.name,
      position: card.position,
      edition: card.edition,
      isFinisher,
      isFalso9,
      baseCalidad: effectiveCalidad,
      finisherBonusChips,
      editionChips,
      editionMultFactor,
      editionRivalBarraPct,
      blockedByBossModifier,
      blockedMultByBossModifier,
    });
  }

  // Tactical Selection Order bonuses (Salida Limpia, Constructores MED, Pared Rápida)
  if (tacticalSequence) {
    fichas = round2(
      fichas +
        tacticalSequence.salidaLimpiaChips +
        tacticalSequence.paredRapidaChips
    );
    mult = round2(mult + tacticalSequence.middleMedMultBonus);
  }

  // Formation modifiers
  let formationChipsBonus = 0;
  let formationMultBonus = 0;
  if (formation === '4-4-2') {
    if (hasFourFourTwoBalancedBonus(chain)) {
      formationMultBonus = FORMATION_442_BALANCED_MULT;
      mult = round2(mult + formationMultBonus);
    }
  } else if (formation === '5-3-2') {
    const defCount = chain.filter((c) => c.position === 'DEF').length;
    if (defCount > 0) {
      formationChipsBonus = defCount * FORMATION_532_CHIPS_PER_DEF;
      fichas = round2(fichas + formationChipsBonus);
    }
  } else if (formation === '4-3-3') {
    const delCount = chain.filter(
      (c) => c.position === 'DEL' || c.id === falso9CardId
    ).length;
    formationChipsBonus = delCount * FORMATION_433_CHIPS_PER_DEL;
    fichas = round2(fichas + formationChipsBonus);
  } else if (formation === '3-5-2') {
    const medCount = chain.filter((c) => c.position === 'MED').length;
    formationMultBonus = round2(medCount * FORMATION_352_MULT_PER_MED);
    mult = round2(mult + formationMultBonus);
  }

  // Synergy tag bonuses
  const synergies = evaluateSynergies(chain);
  let synergyRivalPct = 0;
  for (const syn of synergies) {
    fichas = round2(fichas + syn.chipsBonus);
    mult = round2(mult + syn.multBonus);
    synergyRivalPct = round2(synergyRivalPct + syn.rivalBarraPctBonus);
  }

  // Football "Poker-Hand" Combos (active hand selection)
  const pokerCombos = enablePokerCombos
    ? evaluatePokerCombos(chain, { falso9CardId })
    : [];
  let rawComboMult = 1;
  for (const combo of pokerCombos) {
    fichas = round2(fichas + combo.chipsBonus);
    const effectiveComboMult =
      bossModifier === 'PETRODOLARES_MIN_X2' &&
      combo.multFactor > 1 &&
      combo.multFactor < 2.0
        ? 1
        : combo.multFactor;
    rawComboMult *= effectiveComboMult;
  }
  const compressedComboMult = applyComboSoftCap(rawComboMult);
  mult = round2(mult * compressedComboMult);

  // Attribute resilience bonuses (Físico & Mentalidad)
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

  // Daily Global Challenge combat modifiers (via Mutator hook)
  const activeMutator = getMutatorById(dailyModifierId, mutatorOverride);
  let preMutatorRivalPct = 0;
  if (activeMutator?.modificarPeligro) {
    const preMutatorResult = activeMutator.modificarPeligro({
      phase: 'PRE_PERKS',
      fichas,
      mult,
      peligro: round2(fichas * mult),
      chain,
      division,
      matchNumber,
      chanceNumber,
      isExtraTime,
      rng: createMutatorRngStream(
        matchSeed,
        division,
        matchNumber,
        chanceNumber,
        'peligro-pre'
      ),
    });
    if (preMutatorResult) {
      if (typeof preMutatorResult.fichas === 'number') {
        fichas = round2(preMutatorResult.fichas);
      }
      if (typeof preMutatorResult.mult === 'number') {
        mult = round2(preMutatorResult.mult);
      }
      if (typeof preMutatorResult.rivalBarraPct === 'number') {
        preMutatorRivalPct = round2(preMutatorResult.rivalBarraPct);
      }
    }
  }

  const malditoBarMultiplier = Math.pow(MALDITO_BAR_MULTIPLIER, malditoCount);
  const malditoRivalPct = round2(malditoBarMultiplier - 1);

  const baseFichasBeforePerks = fichas;
  const baseMultBeforePerks = mult;
  const baseRivalPctBeforePerks = round2(
    synergyRivalPct + preMutatorRivalPct
  );

  // Left-to-right active perks evaluation
  const perkEval = evaluatePerksLeftToRight(
    perks,
    baseFichasBeforePerks,
    baseMultBeforePerks,
    baseRivalPctBeforePerks,
    {
      isHomeGame,
      bossModifier,
      chain,
      chanceNumber,
      chancesRegularTotal,
      isExtraTime,
      falso9CardId,
      totalRunGoals,
    }
  );

  let finalFichas = perkEval.fichas;
  let finalMult = perkEval.mult;
  let nonMalditoRivalPct = perkEval.rivalBarraPct;

  // Optional single-use Revulsivo before duel
  if (revulsivo) {
    switch (revulsivo.operation) {
      case '+fichas':
        finalFichas = round2(finalFichas + revulsivo.value);
        break;
      case '+mult':
        finalMult = round2(finalMult + revulsivo.value);
        break;
      case 'x_mult':
        if (!(bossModifier === 'PETRODOLARES_MIN_X2' && revulsivo.value < 2.0)) {
          finalMult = round2(finalMult * revulsivo.value);
        }
        break;
      case 'rival_barra_pct':
        nonMalditoRivalPct = round2(nonMalditoRivalPct + revulsivo.value);
        break;
    }
  }

  // Recompensa «¡Al palo!»: desgaste de -10% a la Barra rival en la siguiente ocasión
  if (paloWearActive) {
    nonMalditoRivalPct = round2(nonMalditoRivalPct + PALO_WEAR_RIVAL_BARRA_PCT);
  }

  // Galácticos Continentales: +25% rival defense in final occasion (last regular chance or extra time)
  if (
    bossModifier === 'GALACTICOS_LAST_CHANCE_25' &&
    (chanceNumber >= Math.max(1, chancesRegularTotal) || isExtraTime)
  ) {
    nonMalditoRivalPct = round2(nonMalditoRivalPct + 0.25);
  }

  const effectiveKickoffOriginal = Math.max(
    barraRivalBase,
    kickoffBarraOriginal ?? barraRivalBase
  );
  const minBarraFloor = round2(
    effectiveKickoffOriginal * MIN_RIVAL_BAR_FLOOR_RATIO
  );
  const computeAdjustedBarra = (pct: number): number => {
    const baseFactor = Math.max(MIN_RIVAL_BAR_FLOOR_RATIO, 1 + pct);
    const scaled = round2(barraRivalBase * baseFactor * malditoBarMultiplier);
    return round2(Math.max(minBarraFloor, scaled));
  };

  let totalRivalBarraPctModifier = round2(
    (1 + nonMalditoRivalPct) * malditoBarMultiplier - 1
  );
  let adjustedBarraRival = computeAdjustedBarra(nonMalditoRivalPct);
  let rawPeligroBeforeSoftCap = round2(
    Math.max(0, finalFichas) * Math.max(0.1, finalMult)
  );
  const softCapThreshold =
    infiniteSeason >= 1 ? computeSoftCapThreshold(infiniteSeason) : null;
  let peligro = computePeligro(finalFichas, finalMult, infiniteSeason);
  let softCapApplied =
    softCapThreshold !== null && rawPeligroBeforeSoftCap > softCapThreshold;

  if (activeMutator?.modificarPeligro) {
    const postMutatorResult = activeMutator.modificarPeligro({
      phase: 'POST_PERKS',
      fichas: finalFichas,
      mult: finalMult,
      peligro,
      chain,
      division,
      matchNumber,
      chanceNumber,
      isExtraTime,
      rng: createMutatorRngStream(
        matchSeed,
        division,
        matchNumber,
        chanceNumber,
        'peligro-post'
      ),
    });
    if (postMutatorResult) {
      let recalcPeligro = false;
      if (typeof postMutatorResult.fichas === 'number') {
        finalFichas = round2(postMutatorResult.fichas);
        recalcPeligro = true;
      }
      if (typeof postMutatorResult.mult === 'number') {
        finalMult = round2(postMutatorResult.mult);
        recalcPeligro = true;
      }
      if (typeof postMutatorResult.rivalBarraPct === 'number') {
        nonMalditoRivalPct = round2(
          nonMalditoRivalPct + postMutatorResult.rivalBarraPct
        );
        totalRivalBarraPctModifier = round2(
          (1 + nonMalditoRivalPct) * malditoBarMultiplier - 1
        );
        adjustedBarraRival = computeAdjustedBarra(nonMalditoRivalPct);
      }
      if (recalcPeligro) {
        rawPeligroBeforeSoftCap = round2(
          Math.max(0, finalFichas) * Math.max(0.1, finalMult)
        );
        peligro = computePeligro(finalFichas, finalMult, infiniteSeason);
        softCapApplied =
          softCapThreshold !== null && rawPeligroBeforeSoftCap > softCapThreshold;
      }
      if (typeof postMutatorResult.peligro === 'number') {
        peligro = round2(Math.max(0, postMutatorResult.peligro));
      }
    }
  }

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
    paloWearApplied: Boolean(paloWearActive),
    bossModifier,
    dailyModifierId,
    chanceNumber,
  };
}
