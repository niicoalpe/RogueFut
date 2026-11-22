import { PERK_CATALOG } from './data/perksData';

export const PERK_DISCOVERY_STORAGE_KEY = 'roguefut_discovered_perks_v1';
export const PERK_DISCOVERY_STORAGE_VERSION = 1;

export interface PerkDiscoveryStorageData {
  version: number;
  discoveredIds: string[];
  updatedAt: string;
}

export interface PerkDiscoveryStats {
  discoveredCount: number;
  totalCount: number;
  percentage: number;
  discoveredSet: Set<string>;
}

const VALID_PERK_ID_SET = new Set(PERK_CATALOG.map((p) => p.id));

function normalizeDiscoveredIds(rawIds: unknown): string[] {
  if (!Array.isArray(rawIds)) return [];
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const item of rawIds) {
    if (typeof item !== 'string') continue;
    if (!VALID_PERK_ID_SET.has(item)) continue;
    if (seen.has(item)) continue;
    seen.add(item);
    normalized.push(item);
  }
  return normalized;
}

function migratePerkDiscoveryData(raw: unknown): PerkDiscoveryStorageData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const version = typeof obj.version === 'number' ? obj.version : 1;

  if (version === PERK_DISCOVERY_STORAGE_VERSION) {
    return {
      version: PERK_DISCOVERY_STORAGE_VERSION,
      discoveredIds: normalizeDiscoveredIds(obj.discoveredIds),
      updatedAt:
        typeof obj.updatedAt === 'string'
          ? obj.updatedAt
          : new Date().toISOString(),
    };
  }

  // Migración defensiva si en el futuro cambia la versión o llegara un formato previo
  if (version < PERK_DISCOVERY_STORAGE_VERSION && Array.isArray(obj.discoveredIds)) {
    return {
      version: PERK_DISCOVERY_STORAGE_VERSION,
      discoveredIds: normalizeDiscoveredIds(obj.discoveredIds),
      updatedAt: new Date().toISOString(),
    };
  }

  return null;
}

export function loadDiscoveredPerkIds(): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PERK_DISCOVERY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    const migrated = migratePerkDiscoveryData(parsed);
    return migrated ? migrated.discoveredIds : [];
  } catch {
    return [];
  }
}

export function saveDiscoveredPerkIds(ids: Iterable<string>): string[] {
  const normalized = normalizeDiscoveredIds(Array.from(ids));
  try {
    if (typeof localStorage !== 'undefined') {
      const payload: PerkDiscoveryStorageData = {
        version: PERK_DISCOVERY_STORAGE_VERSION,
        discoveredIds: normalized,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(PERK_DISCOVERY_STORAGE_KEY, JSON.stringify(payload));
    }
  } catch {
    // Ignorar fallos de cuota o almacenamiento restringido
  }
  return normalized;
}

export function markPerksDiscovered(perkIds: Iterable<string>): {
  discoveredIds: string[];
  newlyDiscovered: string[];
} {
  const current = loadDiscoveredPerkIds();
  const currentSet = new Set(current);
  const newlyDiscovered: string[] = [];

  for (const rawId of perkIds) {
    if (typeof rawId !== 'string') continue;
    if (!VALID_PERK_ID_SET.has(rawId)) continue;
    if (currentSet.has(rawId)) continue;
    currentSet.add(rawId);
    newlyDiscovered.push(rawId);
  }

  if (newlyDiscovered.length === 0) {
    return { discoveredIds: current, newlyDiscovered };
  }

  const saved = saveDiscoveredPerkIds(currentSet);
  return { discoveredIds: saved, newlyDiscovered };
}

export function clearDiscoveredPerks(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(PERK_DISCOVERY_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function getPerkDiscoveryStats(
  discoveredIds: Iterable<string>
): PerkDiscoveryStats {
  const normalized = normalizeDiscoveredIds(Array.from(discoveredIds));
  const discoveredSet = new Set(normalized);
  const totalCount = PERK_CATALOG.length;
  const discoveredCount = discoveredSet.size;
  const percentage =
    totalCount > 0 ? Math.round((discoveredCount / totalCount) * 100) : 0;

  return {
    discoveredCount,
    totalCount,
    percentage,
    discoveredSet,
  };
}
