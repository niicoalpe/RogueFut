import { CardEdition, LocalizedText, Position, SynergyTag } from './types';

export type RulesLang = 'es' | 'en';

export interface TagComboMeta {
  id: string;
  name: LocalizedText;
  requirement: LocalizedText;
  effect: LocalizedText;
  pegadaText?: LocalizedText;
  multText?: LocalizedText;
}

export interface SynergyTagRuleMeta {
  tag: SynergyTag;
  label: LocalizedText;
  synergyEffect: LocalizedText;
  associatedCombo: TagComboMeta | null;
}

/**
 * Fuente única de verdad para las 6 etiquetas de sinergia (evaluateSynergies)
 * y sus 4 combos de pizarra acumulables (evaluatePokerCombos).
 */
export const SYNERGY_TAG_RULES: Record<SynergyTag, SynergyTagRuleMeta> = {
  Canterano: {
    tag: 'Canterano',
    label: { es: 'Canterano', en: 'Academy' },
    synergyEffect: {
      es: '+8 PEGADA por cada cromo Canterano (2+ en jugada; incluye edición Promesa).',
      en: '+8 POWER per Academy card (2+ in play; includes Prospect edition).',
    },
    associatedCombo: {
      id: 'quimica-cantera',
      name: { es: 'Química de Cantera', en: 'Academy Chemistry' },
      requirement: { es: '2+ cromos Canteranos', en: '2+ Academy cards' },
      effect: { es: '+25 PEGADA', en: '+25 POWER' },
      pegadaText: { es: '+25 Pegada', en: '+25 Power' },
    },
  },
  Veterano: {
    tag: 'Veterano',
    label: { es: 'Veterano', en: 'Veteran' },
    synergyEffect: {
      es: '+0.15 Mult si Mentalidad media ≥ 60, o +0.08 Mult (2+ en jugada).',
      en: '+0.15 Mult if avg Mentality ≥ 60, or +0.08 Mult (2+ in play).',
    },
    associatedCombo: null,
  },
  Crack: {
    tag: 'Crack',
    label: { es: 'Crack', en: 'Star' },
    synergyEffect: {
      es: '+0.25 Mult al juntar 2+ en jugada.',
      en: '+0.25 Mult with 2+ in play.',
    },
    associatedCombo: {
      id: 'sociedad-galactica',
      name: { es: 'Sociedad Galáctica', en: 'Galactic Partnership' },
      requirement: { es: '2+ cromos Crack', en: '2+ Star cards' },
      effect: { es: 'x1.4 Mult', en: 'x1.4 Mult' },
      multText: { es: 'x1.4 Mult', en: 'x1.4 Mult' },
    },
  },
  Bocazas: {
    tag: 'Bocazas',
    label: { es: 'Bocazas', en: 'Loudmouth' },
    synergyEffect: {
      es: '+0.30 Mult y +5% Barra Rival al juntar 2+ en jugada.',
      en: '+0.30 Mult & +5% Rival Bar with 2+ in play.',
    },
    associatedCombo: null,
  },
  Muro: {
    tag: 'Muro',
    label: { es: 'Muro', en: 'Wall' },
    synergyEffect: {
      es: '−8% Barra Rival al juntar 2+ en jugada.',
      en: '−8% Rival Bar with 2+ in play.',
    },
    associatedCombo: {
      id: 'muro-infranqueable',
      name: { es: 'Muro Infranqueable', en: 'Impenetrable Wall' },
      requirement: { es: '2+ cromos Muro', en: '2+ Wall cards' },
      effect: { es: '+30 PEGADA', en: '+30 POWER' },
      pegadaText: { es: '+30 Pegada', en: '+30 Power' },
    },
  },
  Tanque: {
    tag: 'Tanque',
    label: { es: 'Tanque', en: 'Tank' },
    synergyEffect: {
      es: '+15 PEGADA si Físico medio ≥ 65, o +8 PEGADA (2+ en jugada).',
      en: '+15 POWER if avg Physical ≥ 65, or +8 POWER (2+ in play).',
    },
    associatedCombo: {
      id: 'tanque-rompedor',
      name: { es: 'Tanque Rompedor', en: 'Battering Tank' },
      requirement: { es: 'Cromo Tanque rematando último', en: 'Tank card finishing last' },
      effect: { es: '+40 PEGADA', en: '+40 POWER' },
      pegadaText: { es: '+40 Pegada', en: '+40 Power' },
    },
  },
};

export const SYNERGY_TAG_ORDER: readonly SynergyTag[] = [
  'Canterano',
  'Muro',
  'Tanque',
  'Crack',
  'Veterano',
  'Bocazas',
];

export interface PlaybookComboRuleMeta {
  id: string;
  title: LocalizedText;
  requirement: LocalizedText;
  pegadaText?: LocalizedText;
  multText?: LocalizedText;
  secondary?: boolean;
  associatedTag?: SynergyTag;
}

export const PLAYBOOK_COMBO_RULES: Record<string, PlaybookComboRuleMeta> = {
  'jugada-pizarra': {
    id: 'jugada-pizarra',
    title: { es: '¡Jugada de Pizarra!', en: 'Set-Piece Masterclass!' },
    requirement: {
      es: 'Orden estricto POR/DEF → MED → DEL',
      en: 'Strict order GK/DEF → MID → FWD',
    },
    multText: { es: 'x2.0 Mult', en: 'x2.0 Mult' },
  },
  'contragolpe-directo': {
    id: 'contragolpe-directo',
    title: { es: 'Contragolpe Directo', en: 'Direct Counter' },
    requirement: { es: 'Solo 2 cartas: DEF + DEL', en: 'Exact 2 cards: DEF + FWD' },
    multText: { es: 'x1.3 Mult', en: 'x1.3 Mult' },
  },
  'pared-rapida': {
    id: 'pared-rapida',
    title: { es: 'Pared Rápida', en: 'Quick One-Two' },
    requirement: {
      es: '2 MED consecutivos en la jugada (1× por jugada)',
      en: '2 consecutive MIDs in play (1× per play)',
    },
    pegadaText: { es: '+30 Pegada', en: '+30 Power' },
  },
  'tridente-ofensivo': {
    id: 'tridente-ofensivo',
    title: { es: 'Tridente Ofensivo', en: 'Attacking Trident' },
    requirement: {
      es: '3 DEL en el ataque (requiere Falso 9 con 2 DEL base)',
      en: '3 FWDs in play (requires False 9 with 2 base FWDs)',
    },
    pegadaText: { es: '+50 Pegada', en: '+50 Power' },
  },
  'tiki-taka-total': {
    id: 'tiki-taka-total',
    title: { es: 'Tiki-Taka Total', en: 'Total Tiki-Taka' },
    requirement: {
      es: '4+ cartas con Calidad ≥ 60',
      en: '4+ cards with Quality ≥ 60',
    },
    pegadaText: { es: '+60 Pegada', en: '+60 Power' },
    multText: { es: 'x1.5 Mult', en: 'x1.5 Mult' },
  },
  'asedio-masivo': {
    id: 'asedio-masivo',
    title: { es: 'Asedio Masivo', en: 'Massive Siege' },
    requirement: {
      es: '5+ cartas cualesquiera (agota al grupo)',
      en: '5+ cards of any kind (exhausts the group)',
    },
    multText: { es: 'x2.5 Mult', en: 'x2.5 Mult' },
  },
  'quimica-cantera': {
    id: 'quimica-cantera',
    title: SYNERGY_TAG_RULES.Canterano.associatedCombo!.name,
    requirement: SYNERGY_TAG_RULES.Canterano.associatedCombo!.requirement,
    pegadaText: SYNERGY_TAG_RULES.Canterano.associatedCombo!.pegadaText,
    associatedTag: 'Canterano',
  },
  'sociedad-galactica': {
    id: 'sociedad-galactica',
    title: SYNERGY_TAG_RULES.Crack.associatedCombo!.name,
    requirement: SYNERGY_TAG_RULES.Crack.associatedCombo!.requirement,
    multText: SYNERGY_TAG_RULES.Crack.associatedCombo!.multText,
    associatedTag: 'Crack',
  },
  'muro-infranqueable': {
    id: 'muro-infranqueable',
    title: SYNERGY_TAG_RULES.Muro.associatedCombo!.name,
    requirement: SYNERGY_TAG_RULES.Muro.associatedCombo!.requirement,
    pegadaText: SYNERGY_TAG_RULES.Muro.associatedCombo!.pegadaText,
    associatedTag: 'Muro',
  },
  'tanque-rompedor': {
    id: 'tanque-rompedor',
    title: SYNERGY_TAG_RULES.Tanque.associatedCombo!.name,
    requirement: SYNERGY_TAG_RULES.Tanque.associatedCombo!.requirement,
    pegadaText: SYNERGY_TAG_RULES.Tanque.associatedCombo!.pegadaText,
    associatedTag: 'Tanque',
  },
  'transicion-perfecta': {
    id: 'transicion-perfecta',
    title: { es: 'Transición Perfecta', en: 'Perfect Transition' },
    requirement: { es: 'DEF + MED + DEL', en: 'DEF + MID + FWD' },
    multText: { es: 'x1.5 Mult', en: 'x1.5 Mult' },
    secondary: true,
  },
  'contragolpe-letal': {
    id: 'contragolpe-letal',
    title: { es: 'Contragolpe Letal', en: 'Lethal Counter' },
    requirement: { es: '2 DEF + 1 DEL', en: '2 DEF + 1 FWD' },
    multText: { es: 'x1.8 Mult', en: 'x1.8 Mult' },
    secondary: true,
  },
  'control-total': {
    id: 'control-total',
    title: { es: 'Control Total', en: 'Total Control' },
    requirement: { es: '3 MED', en: '3 MID' },
    pegadaText: { es: '+40 Pegada', en: '+40 Power' },
    secondary: true,
  },
  'pared-corta': {
    id: 'pared-corta',
    title: { es: 'Pared Corta', en: 'Short Wall-Pass' },
    requirement: { es: 'Solo 2 cartas: MED + MED', en: 'Exact 2 cards: MID + MID' },
    pegadaText: { es: '+25 Pegada', en: '+25 Power' },
    secondary: true,
  },
  'doble-delantero': {
    id: 'doble-delantero',
    title: { es: 'Doble Delantero', en: 'Twin Strikers' },
    requirement: { es: 'Solo 2 cartas: DEL + DEL', en: 'Exact 2 cards: FWD + FWD' },
    pegadaText: { es: '+35 Pegada', en: '+35 Power' },
    secondary: true,
  },
};

export interface PositionRoleRuleMeta {
  position: Position;
  detailHint: LocalizedText;
}

export const POSITION_ROLE_RULES: Record<Position, PositionRoleRuleMeta> = {
  POR: {
    position: 'POR',
    detailHint: {
      es: '1º en jugada (Salida Limpia): +25 PEGADA.',
      en: '1st in play (Clean Build): +25 POWER.',
    },
  },
  DEF: {
    position: 'DEF',
    detailHint: {
      es: '1º en jugada (Salida Limpia): +25 PEGADA · En 5-3-2: 6º cromo y +12 PEGADA por cada DEF.',
      en: '1st in play (Clean Build): +25 POWER · In 5-3-2: 6th card & +12 POWER per DEF.',
    },
  },
  MED: {
    position: 'MED',
    detailHint: {
      es: 'Intermedio en jugada (Pase): +0.35 Mult · 2 MED seguidos: +30 PEGADA (1× por jugada).',
      en: 'Middle of play (Pass): +0.35 Mult · 2 consecutive MIDs: +30 POWER (1× per play).',
    },
  },
  DEL: {
    position: 'DEL',
    detailHint: {
      es: 'Último en jugada (Remate): +50% Calidad en PEGADA.',
      en: 'Last in play (Finish): +50% Quality as POWER.',
    },
  },
};

export interface CardEditionRuleMeta {
  edition: CardEdition;
  label: LocalizedText;
  shortEffect: LocalizedText;
  fullDescription: LocalizedText;
  synergyTip: LocalizedText;
  shopRatePct: number;
}

export const CARD_EDITION_RULES: Record<CardEdition, CardEditionRuleMeta> = {
  NORMAL: {
    edition: 'NORMAL',
    label: { es: 'Normal', en: 'Normal' },
    shortEffect: { es: 'Cromo estándar', en: 'Standard card' },
    fullDescription: {
      es: 'Cromo base de colección sin efecto adicional de edición. Aporta su Calidad como PEGADA y cuenta para combos y sinergias.',
      en: 'Base collectible card with no extra edition effect. Contributes its Quality as POWER and counts toward combos and synergies.',
    },
    synergyTip: {
      es: 'Puedes mejorarlo a Foil con la recompensa de Saltar Tienda o subir su Calidad +5 en Entrenamiento.',
      en: 'Upgrade it to Foil via Skip Shop rewards or train it for +5 Quality in the Shop.',
    },
    shopRatePct: 80,
  },
  FOIL: {
    edition: 'FOIL',
    label: { es: 'Foil / Brillante', en: 'Foil / Shiny' },
    shortEffect: { es: '+20 PEGADA', en: '+20 POWER' },
    fullDescription: {
      es: 'Acabado metálico con brillo diagonal. Suma +20 PEGADA fijos a cada jugada donde participe el cromo.',
      en: 'Metallic diagonal-sheen finish. Adds +20 flat POWER to every play featuring this card.',
    },
    synergyTip: {
      es: 'Ideal en jugadas con muchos multiplicadores (3-5-2 o Jugada de Pizarra) y activa Ego Galáctico / Tridente Galáctico.',
      en: 'Great in high-multiplier plays (3-5-2 or Set-Piece) and triggers Galactic Ego / Galactic Trident.',
    },
    shopRatePct: 8,
  },
  HOLOGRAFICO: {
    edition: 'HOLOGRAFICO',
    label: { es: 'Holográfico', en: 'Holographic' },
    shortEffect: { es: 'x1.5 Mult', en: 'x1.5 Mult' },
    fullDescription: {
      es: 'Brillo arcoíris prismático. Multiplica el Multiplicador de la jugada por x1.5 (ojo: bloqueado ante el Jefe Petrodólares < x2.0).',
      en: 'Prismatic rainbow sheen. Multiplies play Mult by x1.5 (note: blocked against Petrodollars Boss < x2.0).',
    },
    synergyTip: {
      es: 'Escala de maravilla junto a cromos con alta Calidad y Talentos de +Mult.',
      en: 'Scales great alongside high-Quality cards and +Mult Talents.',
    },
    shopRatePct: 4,
  },
  CANTERANO: {
    edition: 'CANTERANO',
    label: { es: 'Promesa', en: 'Prospect' },
    shortEffect: { es: '+3 CAL (victoria si juega)', en: '+3 QUA (win if played)' },
    fullDescription: {
      es: 'Promesa de la Academia. Solo la edición Promesa (no la etiqueta Canterano) gana +3 de Calidad permanente tras cada victoria en la que haya jugado (hasta 99). También cuenta para la sinergia y combo Canterano.',
      en: 'Academy prospect. Only the Prospect edition (not the Academy tag) gains +3 permanent Quality after every win in which the card played (up to 99). Also counts toward Academy synergy and combo.',
    },
    synergyTip: {
      es: 'Fíchalo en Divisiones 1–2 y alinéalo en cada victoria para escalar su Calidad; la etiqueta Canterano sola no sube Calidad.',
      en: 'Sign it in Divisions 1–2 and field it in wins to grow Quality; the Academy tag alone does not grant Quality growth.',
    },
    shopRatePct: 6,
  },
  MALDITO: {
    edition: 'MALDITO',
    label: { es: 'Maldito', en: 'Cursed' },
    shortEffect: { es: 'x2.0 Mult · ×1.20 rival', en: 'x2.0 Mult · ×1.20 rival' },
    fullDescription: {
      es: 'Aura oscura de alto riesgo. Duplica tu Mult (x2.0, inmune al bloqueo de Petrodólares), pero multiplica la Barra Rival por ×1.20 por cada cromo Maldito en la jugada.',
      en: 'High-risk dark aura. Doubles your Mult (x2.0, immune to Petrodollars block), but multiplies the Rival Bar by ×1.20 for each Cursed card in the play.',
    },
    synergyTip: {
      es: 'Apilar varios Malditos dispara la Barra rival de forma multiplicativa (×1.20ⁿ); compénsalo con Muros o Presión Alta.',
      en: 'Stacking multiple Cursed cards scales the Rival Bar multiplicatively (×1.20ⁿ); offset it with Walls or High Press.',
    },
    shopRatePct: 2,
  },
};

export const ATTRIBUTE_RULES = {
  calidad: {
    label: { es: 'CALIDAD', en: 'QUALITY' },
    short: { es: 'CAL', en: 'QUA' },
    hint: { es: 'Base PEGADA', en: 'Base POWER' },
  },
  fisico: {
    label: { es: 'FÍSICO', en: 'PHYSICAL' },
    short: { es: 'FÍS', en: 'PHY' },
    hint: {
      es: 'Media FÍS jugada ≥ 70: +6 PEGADA',
      en: 'Play avg PHY ≥ 70: +6 POWER',
    },
  },
  mentalidad: {
    label: { es: 'MENTALIDAD', en: 'MENTALITY' },
    short: { es: 'MEN', en: 'MEN' },
    hint: {
      es: 'Último ≥ 75: +0.05×; Prórr. ≥ 70: +0.15×',
      en: 'Last ≥ 75: +0.05×; ET ≥ 70: +0.15×',
    },
  },
} as const;
