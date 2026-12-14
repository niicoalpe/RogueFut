import { PokerComboId } from '../core/types';

export const DISCOVERED_COMBOS_STORAGE_KEY = 'roguefut_discovered_combos';

/**
 * Los 4 combos básicos visibles desde el inicio.
 */
export const BASIC_COMBO_IDS: readonly PokerComboId[] = [
  'CONTRAGOLPE_DIRECTO',
  'PARED_CORTA',
  'DOBLE_DELANTERO',
  'JUGADA_DE_PIZARRA',
] as const;

/**
 * Los 14 combos totales del juego (4 básicos + 10 descubribles).
 */
export const ALL_COMBO_IDS: readonly PokerComboId[] = [
  'CONTRAGOLPE_DIRECTO',
  'PARED_CORTA',
  'DOBLE_DELANTERO',
  'JUGADA_DE_PIZARRA',
  'TIKI_TAKA_TOTAL',
  'ASEDIO_DESESPERADA',
  'CONTRAGOLPE_LETAL',
  'TRANSICION_PERFECTA',
  'TRIDENTE_OFENSIVO',
  'CONTROL_TOTAL',
  'QUIMICA_CANTERA',
  'SOCIEDAD_GALACTICA',
  'MURO_INFRANQUEABLE',
  'TANQUE_ROMPEDOR',
] as const;

export const TOTAL_DISCOVERABLE_COMBOS = ALL_COMBO_IDS.length;

const VALID_COMBO_SET = new Set<string>(ALL_COMBO_IDS);
const BASIC_COMBO_SET = new Set<PokerComboId>(BASIC_COMBO_IDS);

/**
 * Mapeo entre los IDs de `PLAYBOOK_COMBO_RULES` (kebab-case) y `PokerComboId`.
 */
export const PLAYBOOK_ID_TO_COMBO_ID: Record<string, PokerComboId> = {
  'jugada-pizarra': 'JUGADA_DE_PIZARRA',
  'contragolpe-directo': 'CONTRAGOLPE_DIRECTO',
  'pared-corta': 'PARED_CORTA',
  'doble-delantero': 'DOBLE_DELANTERO',
  'tridente-ofensivo': 'TRIDENTE_OFENSIVO',
  'tiki-taka-total': 'TIKI_TAKA_TOTAL',
  'asedio-masivo': 'ASEDIO_DESESPERADA',
  'quimica-cantera': 'QUIMICA_CANTERA',
  'sociedad-galactica': 'SOCIEDAD_GALACTICA',
  'muro-infranqueable': 'MURO_INFRANQUEABLE',
  'tanque-rompedor': 'TANQUE_ROMPEDOR',
  'transicion-perfecta': 'TRANSICION_PERFECTA',
  'contragolpe-letal': 'CONTRAGOLPE_LETAL',
  'control-total': 'CONTROL_TOTAL',
};

export function isBasicCombo(id: PokerComboId): boolean {
  return BASIC_COMBO_SET.has(id);
}

export function loadDiscoveredCombos(): PokerComboId[] {
  const merged = new Set<PokerComboId>(BASIC_COMBO_IDS);
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(DISCOVERED_COMBOS_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (typeof item === 'string' && VALID_COMBO_SET.has(item)) {
              merged.add(item as PokerComboId);
            }
          }
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return ALL_COMBO_IDS.filter((id) => merged.has(id));
}

export function saveDiscoveredCombos(ids: readonly PokerComboId[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      const unique = Array.from(new Set([...BASIC_COMBO_IDS, ...ids])).filter((id) =>
        VALID_COMBO_SET.has(id)
      );
      localStorage.setItem(DISCOVERED_COMBOS_STORAGE_KEY, JSON.stringify(unique));
    }
  } catch {
    // Ignore storage write errors
  }
}

export function markCombosDiscovered(
  comboIds: readonly PokerComboId[]
): { discoveredIds: PokerComboId[]; newlyDiscovered: PokerComboId[] } {
  const current = loadDiscoveredCombos();
  const currentSet = new Set<PokerComboId>(current);
  const newlyDiscovered: PokerComboId[] = [];

  for (const id of comboIds) {
    if (VALID_COMBO_SET.has(id) && !currentSet.has(id)) {
      currentSet.add(id);
      newlyDiscovered.push(id);
    }
  }

  const discoveredIds = ALL_COMBO_IDS.filter((id) => currentSet.has(id));
  if (newlyDiscovered.length > 0) {
    saveDiscoveredCombos(discoveredIds);
  }
  return { discoveredIds, newlyDiscovered };
}
