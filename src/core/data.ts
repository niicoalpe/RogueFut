import { FormationId, Perk, PlayerCard, Revulsivo } from './types';
import { PERK_CATALOG } from './data/perksData';

export {
  getLocalizedPerkText,
  getPerkArchetype,
  getPerkPurchasePrice,
  getPerkSellPrice,
  getScaledPerkValue,
  PERK_BALANCE,
  PERK_CATALOG,
  PERK_CATALOG_STATS,
  PERK_RARITY_PRICE,
} from './data/perksData';

export function createDefaultSquad(): PlayerCard[] {
  return [
    {
      id: 'card-01',
      name: 'Iker Valdés',
      position: 'POR',
      attributes: { calidad: 24, fisico: 68, mentalidad: 78 },
      edition: 'NORMAL',
      tags: ['Muro', 'Veterano'],
      matchesPlayed: 0,
    },
    {
      id: 'card-02',
      name: 'Mateo Rojas',
      position: 'DEF',
      attributes: { calidad: 22, fisico: 74, mentalidad: 65 },
      edition: 'NORMAL',
      tags: ['Muro', 'Tanque'],
      matchesPlayed: 0,
    },
    {
      id: 'card-03',
      name: 'Lucas Navarro',
      position: 'DEF',
      attributes: { calidad: 25, fisico: 76, mentalidad: 62 },
      edition: 'CANTERANO',
      tags: ['Canterano', 'Muro'],
      matchesPlayed: 0,
    },
    {
      id: 'card-04',
      name: 'Bruno Silva',
      position: 'DEF',
      attributes: { calidad: 23, fisico: 79, mentalidad: 71 },
      edition: 'NORMAL',
      tags: ['Tanque', 'Veterano'],
      matchesPlayed: 0,
    },
    {
      id: 'card-05',
      name: 'Hugo Méndez',
      position: 'DEF',
      attributes: { calidad: 26, fisico: 71, mentalidad: 68 },
      edition: 'FOIL',
      tags: ['Muro'],
      matchesPlayed: 0,
    },
    {
      id: 'card-06',
      name: 'Santi Vega',
      position: 'MED',
      attributes: { calidad: 30, fisico: 66, mentalidad: 76 },
      edition: 'NORMAL',
      tags: ['Canterano', 'Crack'],
      matchesPlayed: 0,
    },
    {
      id: 'card-07',
      name: 'Nico Pizarro',
      position: 'MED',
      attributes: { calidad: 32, fisico: 64, mentalidad: 80 },
      edition: 'HOLOGRAFICO',
      tags: ['Veterano', 'Crack'],
      matchesPlayed: 0,
    },
    {
      id: 'card-08',
      name: 'Álex Torres',
      position: 'MED',
      attributes: { calidad: 28, fisico: 56, mentalidad: 69 },
      edition: 'NORMAL',
      tags: ['Canterano'],
      matchesPlayed: 0,
    },
    {
      id: 'card-09',
      name: 'Dani Quiroga',
      position: 'MED',
      attributes: { calidad: 27, fisico: 54, mentalidad: 73 },
      edition: 'NORMAL',
      tags: ['Bocazas'],
      matchesPlayed: 0,
    },
    {
      id: 'card-10',
      name: 'Kike Morales',
      position: 'DEL',
      attributes: { calidad: 35, fisico: 75, mentalidad: 74 },
      edition: 'MALDITO',
      tags: ['Crack', 'Bocazas'],
      matchesPlayed: 0,
    },
    {
      id: 'card-11',
      name: 'Leo Benítez',
      position: 'DEL',
      attributes: { calidad: 34, fisico: 70, mentalidad: 82 },
      edition: 'CANTERANO',
      tags: ['Canterano', 'Crack'],
      matchesPlayed: 0,
    },
  ];
}

export function createDefaultPerks() {
  return [
    { ...PERK_CATALOG[0] },
    { ...PERK_CATALOG[1] },
    { ...PERK_CATALOG[2] },
  ];
}

export function createDefaultRevulsivos(): Revulsivo[] {
  return [
    {
      id: 'rev-sprint-final',
      name: 'Sprint Final',
      description: 'Un solo uso: +35 PEGADA para este duelo.',
      operation: '+fichas',
      value: 35,
      used: false,
    },
    {
      id: 'rev-chilena',
      name: 'Remate de Chilena',
      description: 'Un solo uso: x1.50 mult para este duelo.',
      operation: 'x_mult',
      value: 1.5,
      used: false,
    },
    {
      id: 'rev-marcaje',
      name: 'Marcaje Férreo',
      description: 'Un solo uso: -15% Barra Rival para este duelo.',
      operation: 'rival_barra_pct',
      value: -0.15,
      used: false,
    },
  ];
}

/**
 * Starting bench for a fresh run: 0 available revulsivos (all 3 slots start empty/used
 * and can be purchased in the shop).
 */
export function createStartingRevulsivos(): Revulsivo[] {
  return createDefaultRevulsivos().map((rev) => ({
    ...rev,
    used: true,
    acquired: false,
  }));
}

export interface NationalityPoolEntry {
  country: string;
  code: string;
  firstNames: readonly string[];
  lastNames: readonly string[];
}

export const INTERNATIONAL_PLAYER_POOLS: readonly NationalityPoolEntry[] = [
  {
    country: 'España',
    code: 'ESP',
    firstNames: ['Iker', 'Unai', 'Gorka', 'Pau', 'Javi', 'Álvaro', 'Sergi', 'Pablo'],
    lastNames: ['Valdés', 'Soler', 'Ibarra', 'Cano', 'Aranda', 'Navarro', 'Vidal', 'Méndez'],
  },
  {
    country: 'Argentina',
    code: 'ARG',
    firstNames: ['Mateo', 'Leo', 'Thiago', 'Enzo', 'Julián', 'Lautaro', 'Franco', 'Nahuel'],
    lastNames: ['Benítez', 'Pizarro', 'Quiroga', 'Rojas', 'Peralta', 'Linares', 'Acuña', 'Vega'],
  },
  {
    country: 'Brasil',
    code: 'BRA',
    firstNames: ['Vinícius', 'Caio', 'Bruno', 'Gabriel', 'Matheus', 'Rafael', 'Danilo', 'Lucas'],
    lastNames: ['Silva', 'Santos', 'Barbosa', 'Teixeira', 'Oliveira', 'Costa', 'Moura', 'Ribeiro'],
  },
  {
    country: 'Francia',
    code: 'FRA',
    firstNames: ['Théo', 'Kylian', 'Antoine', 'Ousmane', 'Jules', 'Aurélien', 'Romain', 'Hugo'],
    lastNames: ['Morel', 'Laurent', 'Dupont', 'Mercier', 'Diaby', 'Gauthier', 'Fofana', 'Roux'],
  },
  {
    country: 'Italia',
    code: 'ITA',
    firstNames: ['Marco', 'Gianluca', 'Lorenzo', 'Niccolò', 'Matteo', 'Federico', 'Davide', 'Sandro'],
    lastNames: ['Conti', 'Bellini', 'Moretti', 'Rinaldi', 'Ferrari', 'Lombardi', 'Esposito', 'Galli'],
  },
  {
    country: 'Alemania',
    code: 'GER',
    firstNames: ['Lukas', 'Kai', 'Jonas', 'Timo', 'Julian', 'Niklas', 'Florian', 'Bastian'],
    lastNames: ['Weber', 'Keller', 'Hoffmann', 'Schreiber', 'Bauer', 'Vogt', 'Richter', 'Brandt'],
  },
  {
    country: 'Inglaterra',
    code: 'ENG',
    firstNames: ['Jude', 'Declan', 'Mason', 'Bukayo', 'Kieran', 'Callum', 'Harry', 'Cole'],
    lastNames: ['Sterling', 'Bennett', 'Fletcher', 'Ward', 'Brooks', 'Palmer', 'Barker', 'Hayes'],
  },
  {
    country: 'Portugal',
    code: 'POR',
    firstNames: ['Diogo', 'Gonçalo', 'Rúben', 'João', 'Tiago', 'Vítor', 'Pedro', 'Nuno'],
    lastNames: ['Ferreira', 'Mendes', 'Carvalho', 'Tavares', 'Neves', 'Almeida', 'Bastos', 'Ramos'],
  },
  {
    country: 'Colombia',
    code: 'COL',
    firstNames: ['Luis', 'James', 'Mateo', 'Camilo', 'Jhon', 'Yerry', 'Sebastián', 'Duván'],
    lastNames: ['Mendoza', 'Salazar', 'Cárdenas', 'Zapata', 'Ospina', 'Murillo', 'Arias', 'Borrero'],
  },
  {
    country: 'Uruguay',
    code: 'URU',
    firstNames: ['Fede', 'Darwin', 'Rodrigo', 'Ronald', 'Maxi', 'Facundo', 'Nahitan', 'Diego'],
    lastNames: ['Valverde', 'Giménez', 'Bentancur', 'Godín', 'Núñez', 'Olivera', 'Suárez', 'Cáceres'],
  },
  {
    country: 'Marruecos',
    code: 'MAR',
    firstNames: ['Achraf', 'Hakim', 'Sofyan', 'Youssef', 'Brahim', 'Azzedine', 'Nayef', 'Bilal'],
    lastNames: ['Hakimi', 'Ziyech', 'Amrabat', 'Bounou', 'Mazraoui', 'Ounahi', 'Aguerd', 'Saïss'],
  },
  {
    country: 'Japón',
    code: 'JPN',
    firstNames: ['Takefusa', 'Kaoru', 'Ritsu', 'Wataru', 'Daichi', 'Takumi', 'Ao', 'Koji'],
    lastNames: ['Kubo', 'Mitoma', 'Doan', 'Endo', 'Kamada', 'Minamino', 'Tanaka', 'Tomiyasu'],
  },
  {
    country: 'Países Bajos',
    code: 'NED',
    firstNames: ['Frenkie', 'Virgil', 'Denzel', 'Cody', 'Tijjani', 'Xavi', 'Jurriën', 'Micky'],
    lastNames: ['De Jong', 'Van Dijk', 'Dumfries', 'Gakpo', 'Koopmeiners', 'Simons', 'Timber', 'Aké'],
  },
  {
    country: 'Croacia',
    code: 'CRO',
    firstNames: ['Luka', 'Mateo', 'Josko', 'Marcelo', 'Ivan', 'Andrej', 'Lovro', 'Borna'],
    lastNames: ['Modrić', 'Kovačić', 'Gvardiol', 'Brozović', 'Perišić', 'Kramarić', 'Majer', 'Sosa'],
  },
] as const;

export const TRAITS_BY_POSITION: Record<
  PlayerCard['position'],
  readonly string[]
> = {
  POR: [
    'Guante de Hierro',
    'Saque en Largo',
    'Reflejos Felinos',
    'Muro Bajo Palos',
    'Voz de Mando',
  ],
  DEF: [
    'Salida Lavolpiana',
    'Barrida Limpia',
    'Juego Aéreo',
    'Cobertura Total',
    'Central Mariscal',
    'Anticipación Pura',
  ],
  MED: [
    'Visión de Túnel',
    'Pared Eléctrica',
    'Motor Inagotable',
    'Pase Filtrado',
    'Brújula Táctica',
    'Control Orientado',
  ],
  DEL: [
    'Disparo a la Escuadra',
    'Vaselina Letal',
    'Instinto de Área',
    'Cañonero',
    'Desmarque Fantasma',
    'Sangre Fría',
  ],
};

/** Starting XI composition per formation (always 11 cards, 1 POR). */
export const FORMATION_STARTER_COUNTS: Record<
  FormationId,
  { POR: number; DEF: number; MED: number; DEL: number }
> = {
  '4-4-2': { POR: 1, DEF: 4, MED: 4, DEL: 2 },
  '4-3-3': { POR: 1, DEF: 4, MED: 3, DEL: 3 },
  '3-5-2': { POR: 1, DEF: 3, MED: 5, DEL: 2 },
  '5-3-2': { POR: 1, DEF: 5, MED: 3, DEL: 2 },
};

export function getFormationStarterPositions(
  formation: FormationId
): PlayerCard['position'][] {
  const counts = FORMATION_STARTER_COUNTS[formation] ?? FORMATION_STARTER_COUNTS['4-4-2'];
  const out: PlayerCard['position'][] = [];
  (['POR', 'DEF', 'MED', 'DEL'] as const).forEach((pos) => {
    for (let i = 0; i < counts[pos]; i++) out.push(pos);
  });
  return out;
}
const CORE_SYNERGY_TAGS: readonly PlayerCard['tags'][number][] = [
  'Canterano',
  'Veterano',
  'Crack',
  'Muro',
  'Tanque',
] as const;

type StarterTagBlueprint = readonly [
  PlayerCard['tags'][number],
  PlayerCard['tags'][number]?,
];

const STARTER_TAG_BLUEPRINTS_BY_POSITION: Record<
  PlayerCard['position'],
  readonly StarterTagBlueprint[]
> = {
  POR: [['Muro', 'Veterano']],
  DEF: [
    ['Muro', 'Tanque'],
    ['Canterano', 'Muro'],
    ['Tanque', 'Veterano'],
    ['Muro', 'Canterano'],
  ],
  MED: [
    ['Canterano', 'Crack'],
    ['Veterano', 'Crack'],
    ['Canterano', 'Tanque'],
    ['Crack', 'Tanque'],
  ],
  DEL: [
    ['Crack', 'Tanque'],
    ['Canterano', 'Crack'],
  ],
};
function normalizeStarterName(name: string): string {
  return name
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function extractStarterSurnames(name: string): string[] {
  const parts = normalizeStarterName(name).split(' ').filter(Boolean);
  if (parts.length === 0) return [];
  const lastWord = parts[parts.length - 1];
  if (parts.length === 1) return [lastWord];
  const fullSurname = parts.slice(1).join(' ');
  return fullSurname === lastWord ? [lastWord] : [fullSurname, lastWord];
}

/**
 * Generates a genuinely randomized Starting XI whose composition matches the formation
 * (4-4-2: 1/4/4/2 · 4-3-3: 1/4/3/3 · 3-5-2: 1/3/5/2 · 5-3-2: 1/5/3/2)
 * with diverse international names, nationalities, traits, 1-2 native synergy tags, and occasional special editions.
 */
export function createProceduralStartingSquad(
  rng: { stream: (name: 'partido' | 'duelo' | 'tienda' | 'sobres' | 'cosmetico') => {
    next: () => number;
    nextInt: (min: number, max: number) => number;
    pick: <T>(items: readonly T[]) => T;
  } },
  formation: FormationId = '4-4-2'
): PlayerCard[] {
  const s = rng.stream('partido');
  const positionSeen: Record<PlayerCard['position'], number> = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
  const usedNames = new Set<string>();
  const usedSurnames = new Set<string>();

  const hasNameOrSurnameConflict = (candidate: string): boolean => {
    const normalized = normalizeStarterName(candidate);
    if (normalized && usedNames.has(normalized)) return true;
    for (const surname of extractStarterSurnames(candidate)) {
      if (surname && usedSurnames.has(surname)) return true;
    }
    return false;
  };

  return getFormationStarterPositions(formation).map((position, idx) => {
    let pool = s.pick(INTERNATIONAL_PLAYER_POOLS);
    let fullName = `${s.pick(pool.firstNames)} ${s.pick(pool.lastNames)}`;
    let guard = 0;
    while (hasNameOrSurnameConflict(fullName) && guard < 64) {
      pool = s.pick(INTERNATIONAL_PLAYER_POOLS);
      fullName = `${s.pick(pool.firstNames)} ${s.pick(pool.lastNames)}`;
      guard++;
    }
    if (usedNames.has(normalizeStarterName(fullName))) {
      let suffix = 2;
      while (usedNames.has(normalizeStarterName(`${fullName} ${suffix}`))) suffix++;
      fullName = `${fullName} ${suffix}`;
    }
    usedNames.add(normalizeStarterName(fullName));
    for (const surname of extractStarterSurnames(fullName)) {
      if (surname) usedSurnames.add(surname);
    }

    const calidadRange =
      position === 'DEL'
        ? [29, 37]
        : position === 'MED'
        ? [26, 34]
        : position === 'POR'
        ? [22, 29]
        : [21, 29];
    const fisicoRange =
      position === 'DEF'
        ? [68, 84]
        : position === 'DEL'
        ? [64, 80]
        : position === 'POR'
        ? [62, 78]
        : [55, 76];
    const mentalidadRange = [60, 84];

    // Clean start: every starting XI card begins with NORMAL edition (special editions are acquired in shop/packs).
    const edition = 'NORMAL' as PlayerCard['edition'];

    const posBlueprints = STARTER_TAG_BLUEPRINTS_BY_POSITION[position];
    const blueprint: StarterTagBlueprint =
      posBlueprints[positionSeen[position]++ % posBlueprints.length] ?? ['Canterano'];
    const isMutuallyExclusive = (
      a: PlayerCard['tags'][number],
      b: PlayerCard['tags'][number]
    ): boolean =>
      (a === 'Canterano' && b === 'Veterano') ||
      (a === 'Veterano' && b === 'Canterano');
    const primaryTag =
      edition === 'CANTERANO' && blueprint[0] === 'Veterano'
        ? 'Canterano'
        : blueprint[0];
    const compatibleSecondaryPool = CORE_SYNERGY_TAGS.filter(
      (tag) =>
        tag !== primaryTag &&
        !isMutuallyExclusive(primaryTag, tag) &&
        !(edition === 'CANTERANO' && tag === 'Veterano')
    );
    const blueprintSecondary = blueprint[1];
    const isBlueprintSecondaryValid =
      Boolean(blueprintSecondary) &&
      blueprintSecondary !== primaryTag &&
      !isMutuallyExclusive(primaryTag, blueprintSecondary!) &&
      !(edition === 'CANTERANO' && blueprintSecondary === 'Veterano');
    const secondaryCandidate =
      s.next() < 0.72 && isBlueprintSecondaryValid
        ? blueprintSecondary
        : s.pick(compatibleSecondaryPool);
    const rawTags: PlayerCard['tags'] =
      secondaryCandidate && secondaryCandidate !== primaryTag && s.next() < 0.82
        ? [primaryTag, secondaryCandidate]
        : [primaryTag];
    const tags = Array.from(new Set(rawTags)).slice(0, 2);

    const trait = s.pick(TRAITS_BY_POSITION[position]);

    return {
      id: `starter-${idx + 1}-${Math.floor(s.next() * 100000)}`,
      name: fullName,
      position,
      attributes: {
        calidad: s.nextInt(calidadRange[0], calidadRange[1]),
        fisico: s.nextInt(fisicoRange[0], fisicoRange[1]),
        mentalidad: s.nextInt(mentalidadRange[0], mentalidadRange[1]),
      },
      edition,
      tags,
      matchesPlayed: 0,
      nationality: pool.country,
      nationalityCode: pool.code,
      trait,
    };
  });
}
