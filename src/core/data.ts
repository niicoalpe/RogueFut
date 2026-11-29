import { Perk, PlayerCard, Revulsivo } from './types';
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

const STARTER_POSITIONS: readonly PlayerCard['position'][] = [
  'POR',
  'DEF',
  'DEF',
  'DEF',
  'DEF',
  'MED',
  'MED',
  'MED',
  'MED',
  'DEL',
  'DEL',
] as const;

const CORE_SYNERGY_TAGS: readonly PlayerCard['tags'][number][] = [
  'Canterano',
  'Veterano',
  'Crack',
  'Muro',
  'Tanque',
] as const;

const STARTER_TAG_BLUEPRINTS: readonly (readonly [
  PlayerCard['tags'][number],
  PlayerCard['tags'][number]?,
])[] = [
  ['Muro', 'Veterano'],     // POR
  ['Muro', 'Tanque'],       // DEF 1
  ['Canterano', 'Muro'],    // DEF 2
  ['Tanque', 'Veterano'],   // DEF 3
  ['Muro', 'Canterano'],    // DEF 4
  ['Canterano', 'Crack'],   // MED 1
  ['Veterano', 'Crack'],    // MED 2
  ['Canterano', 'Veterano'],// MED 3
  ['Crack', 'Tanque'],      // MED 4
  ['Crack', 'Tanque'],      // DEL 1
  ['Canterano', 'Crack'],   // DEL 2
] as const;

/**
 * Generates a genuinely randomized, balanced Starting XI (1 POR, 4 DEF, 4 MED, 2 DEL)
 * with diverse international names, nationalities, traits, 1-2 native synergy tags, and occasional special editions.
 */
export function createProceduralStartingSquad(
  rng: { stream: (name: 'partido' | 'duelo' | 'tienda' | 'sobres' | 'cosmetico') => {
    next: () => number;
    nextInt: (min: number, max: number) => number;
    pick: <T>(items: readonly T[]) => T;
  } }
): PlayerCard[] {
  const s = rng.stream('partido');
  const usedNames = new Set<string>();

  return STARTER_POSITIONS.map((position, idx) => {
    let pool = s.pick(INTERNATIONAL_PLAYER_POOLS);
    let fullName = `${s.pick(pool.firstNames)} ${s.pick(pool.lastNames)}`;
    let guard = 0;
    while (usedNames.has(fullName) && guard < 16) {
      pool = s.pick(INTERNATIONAL_PLAYER_POOLS);
      fullName = `${s.pick(pool.firstNames)} ${s.pick(pool.lastNames)}`;
      guard++;
    }
    usedNames.add(fullName);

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

    // Weighted starter edition roll: ~65% Normal, 15% Canterano, 10% Foil, 6% Holo, 4% Maldito
    const edRoll = s.next();
    let edition: PlayerCard['edition'] = 'NORMAL';
    if (edRoll >= 0.96) edition = 'MALDITO';
    else if (edRoll >= 0.9) edition = 'HOLOGRAFICO';
    else if (edRoll >= 0.8) edition = 'FOIL';
    else if (edRoll >= 0.65) edition = 'CANTERANO';

    const blueprint = STARTER_TAG_BLUEPRINTS[idx] ?? ['Canterano'];
    const primaryTag = blueprint[0];
    const secondaryCandidate =
      s.next() < 0.72 ? blueprint[1] ?? s.pick(CORE_SYNERGY_TAGS) : s.pick(CORE_SYNERGY_TAGS);
    const rawTags: PlayerCard['tags'] =
      edition === 'CANTERANO' && primaryTag !== 'Canterano'
        ? ['Canterano', primaryTag]
        : secondaryCandidate && secondaryCandidate !== primaryTag && s.next() < 0.82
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
