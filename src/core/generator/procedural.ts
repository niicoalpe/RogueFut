import { RogueFutRng } from '../rng';
import { PlayerCard } from '../types';
import {
  CLUB_COLOR_PALETTES,
  CLUB_MONIKERS,
  CLUB_PREFIXES,
  ClubColorPalette,
  FIRST_NAMES_EXTENDED,
  LAST_NAMES_EXTENDED,
  POSITION_TRAITS,
} from './namesData';

export interface ClubIdentity {
  name: string;
  shortName: string;
  prefix: string;
  moniker: string;
  palette: ClubColorPalette;
  stadiumGoalpostColor: string;
  crestShape: 'shield' | 'circle' | 'diamond' | 'banner';
}

/**
 * Procedurally generates a club identity deterministically from a seed string.
 */
export function generateClubIdentity(seed: string | number): ClubIdentity {
  const rng = new RogueFutRng(String(seed)).stream('partido');
  const prefix = rng.pick(CLUB_PREFIXES);
  const moniker = rng.pick(CLUB_MONIKERS);
  const palette = rng.pick(CLUB_COLOR_PALETTES);

  const shapes: readonly ('shield' | 'circle' | 'diamond' | 'banner')[] = [
    'shield',
    'circle',
    'diamond',
    'banner',
  ];
  const crestShape = rng.pick(shapes);

  const name = `${prefix} ${moniker}`;

  // Generate 3-letter initials (e.g. "Atlético del Acero" -> "ADA", "CF Bohemios" -> "CFB")
  const words = name.split(' ').filter(Boolean);
  let shortName = words.map((w) => w[0].toUpperCase()).join('').slice(0, 3);
  if (shortName.length < 2) {
    shortName = name.slice(0, 3).toUpperCase();
  }

  return {
    name,
    shortName,
    prefix,
    moniker,
    palette,
    stadiumGoalpostColor: palette.goalpostColor,
    crestShape,
  };
}

/**
 * Returns a unique procedural player name from the extended naming pool (4,800+ combinations).
 */
export function pickProceduralPlayerName(rngStream: {
  pick: <T>(items: readonly T[]) => T;
}): { fullName: string; firstName: string; lastName: string } {
  const firstName = rngStream.pick(FIRST_NAMES_EXTENDED);
  const lastName = rngStream.pick(LAST_NAMES_EXTENDED);
  return {
    fullName: `${firstName} ${lastName}`,
    firstName,
    lastName,
  };
}

/**
 * Generates procedural player attributes and traits for a given position.
 */
export function generateProceduralPlayer(
  seed: string | number,
  position: PlayerCard['position'],
  index: number = 1
): PlayerCard {
  const rng = new RogueFutRng(String(seed)).stream('partido');
  const { fullName } = pickProceduralPlayerName(rng);

  const calidadRange =
    position === 'DEL'
      ? [29, 38]
      : position === 'MED'
      ? [26, 35]
      : position === 'POR'
      ? [22, 29]
      : [21, 30];

  const fisicoRange =
    position === 'DEF'
      ? [68, 86]
      : position === 'DEL'
      ? [64, 82]
      : position === 'POR'
      ? [62, 79]
      : [55, 78];

  const mentalidadRange = [60, 85];

  const roll = rng.next();
  let edition: PlayerCard['edition'] = 'NORMAL';
  if (roll >= 0.96) edition = 'MALDITO';
  else if (roll >= 0.9) edition = 'HOLOGRAFICO';
  else if (roll >= 0.8) edition = 'FOIL';
  else if (roll >= 0.65) edition = 'CANTERANO';

  const traitsList = POSITION_TRAITS[position] ?? POSITION_TRAITS.MED;
  const trait = rng.pick(traitsList);

  const tagsList: PlayerCard['tags'][number][] = ['Canterano', 'Veterano', 'Crack', 'Muro', 'Tanque'];
  const nonCanteranoNonVeterano: PlayerCard['tags'][number][] = ['Crack', 'Muro', 'Tanque'];
  let tags: PlayerCard['tags'];
  if (edition === 'CANTERANO') {
    if (rng.next() < 0.6) {
      const tag2 = rng.pick(nonCanteranoNonVeterano);
      tags = ['Canterano', tag2];
    } else {
      const tag1 = rng.pick(nonCanteranoNonVeterano);
      const tag2 = rng.pick(nonCanteranoNonVeterano);
      tags = tag1 === tag2 ? [tag1] : [tag1, tag2];
    }
  } else {
    const tag1 = rng.pick(tagsList);
    const compatible = tagsList.filter(
      (t) =>
        !(tag1 === 'Canterano' && t === 'Veterano') &&
        !(tag1 === 'Veterano' && t === 'Canterano')
    );
    const tag2 = rng.pick(compatible);
    tags = tag1 === tag2 ? [tag1] : [tag1, tag2];
  }

  return {
    id: `proc-${position.toLowerCase()}-${index}-${Math.floor(rng.next() * 100000)}`,
    name: fullName,
    position,
    attributes: {
      calidad: rng.nextInt(calidadRange[0], calidadRange[1]),
      fisico: rng.nextInt(fisicoRange[0], fisicoRange[1]),
      mentalidad: rng.nextInt(mentalidadRange[0], mentalidadRange[1]),
    },
    edition,
    tags,
    matchesPlayed: 0,
    trait,
  };
}

const STARTER_POSITIONS: readonly PlayerCard['position'][] = [
  'POR',
  'DEF', 'DEF', 'DEF', 'DEF',
  'MED', 'MED', 'MED', 'MED',
  'DEL', 'DEL',
];

/**
 * Generates a full 11-player squad (1 POR, 4 DEF, 4 MED, 2 DEL) with unique procedural names.
 */
export function generateProceduralSquad(seed: string | number): PlayerCard[] {
  const usedNames = new Set<string>();
  const rng = new RogueFutRng(String(seed));

  return STARTER_POSITIONS.map((pos, idx) => {
    let card = generateProceduralPlayer(`${seed}-P${idx + 1}`, pos, idx + 1);
    let guard = 0;
    while (usedNames.has(card.name) && guard < 10) {
      guard++;
      card = generateProceduralPlayer(`${seed}-P${idx + 1}-R${guard}`, pos, idx + 1);
    }
    usedNames.add(card.name);
    return card;
  });
}
