/**
 * RoguFut Procedural Universe - Massive Naming Pools & Club Matrix
 * Over 75 first names and 100 surnames yielding 7,500+ unique player combinations.
 */

export const FIRST_NAMES_EXTENDED: readonly string[] = [
  'Mateo', 'Lucas', 'Iker', 'Thiago', 'Enzo', 'Gorka', 'Brahim', 'Facundo', 'Lautaro', 'Declan',
  'Fede', 'Darwin', 'Rodrigo', 'Ronald', 'Maxi', 'Antoine', 'Kylian', 'Virgil', 'Frenkie', 'Luka',
  'Marco', 'Gianluca', 'Takefusa', 'Ritsu', 'Achraf', 'Hakim', 'Sofyan', 'Diogo', 'Gonçalo', 'Rúben',
  'Camilo', 'Duván', 'Sebastián', 'Nahuel', 'Franco', 'Leandro', 'Jesús', 'Pablo', 'Alexis', 'Vinícius',
  'Rodrygo', 'Endrick', 'Gavi', 'Pedri', 'Ferran', 'Dani', 'Ansu', 'Mikel', 'Oihan', 'Álex',
  'Jon', 'Unai', 'João', 'Rafael', 'Renato', 'Nuno', 'Vitinha', 'Willian', 'Reece', 'Trent',
  'Bukayo', 'Jude', 'Cole', 'Phil', 'Harry', 'Sandro', 'Niccolò', 'Davide', 'Bastian', 'Florian',
  'Julian', 'Théo', 'Jules', 'Aurélien', 'Nico', 'Santi', 'Hugo', 'Bruno', 'Kike', 'Leo',
] as const;

export const LAST_NAMES_EXTENDED: readonly string[] = [
  'Navarro', 'Valdés', 'Méndez', 'Pizarro', 'Benítez', 'Barreto', 'Oyarzabal', 'Larsson', 'Kovacic', 'Modric',
  'Gvardiol', 'Musiala', 'Bellingham', 'Saka', 'Foden', 'Palmer', 'Gallagher', 'Rice', 'Alexander-Arnold', 'Trippier',
  'Dias', 'Stones', 'Walker', 'Raya', 'Flekken', 'Cancelo', 'Neves', 'Carvalho', 'Trincao', 'Horta',
  'Conceicao', 'Doku', 'De Bruyne', 'Haaland', 'Salah', 'Nunez', 'Mac Allister', 'Szoboszlai', 'Jota', 'Gravenberch',
  'Van Dijk', 'Alisson', 'Gomez', 'Konate', 'Robertson', 'Tsimikas', 'Branthwaite', 'Mykolenko', 'Lindstrom', 'Calvert-Lewin',
  'Barkley', 'Tarkowski', 'Silva', 'Santos', 'Barbosa', 'Teixeira', 'Oliveira', 'Costa', 'Moura', 'Ribeiro',
  'Morel', 'Laurent', 'Dupont', 'Mercier', 'Fofana', 'Conti', 'Bellini', 'Moretti', 'Ferrari', 'Lombardi',
  'Weber', 'Keller', 'Hoffmann', 'Bauer', 'Brandt', 'Zapata', 'Ospina', 'Murillo', 'Valverde', 'Giménez',
  'Hakimi', 'Ziyech', 'Amrabat', 'Bounou', 'Kubo', 'Mitoma', 'Doan', 'Endo', 'Rojas', 'Quiroga',
  'Peralta', 'Linares', 'Acuña', 'Vega', 'Soler', 'Ibarra', 'Cano', 'Aranda', 'Vidal', 'Morales',
] as const;

export const CLUB_PREFIXES: readonly string[] = [
  'Atlético',
  'Real',
  'Sporting',
  'Dinamo',
  'Deportivo',
  'CF',
  'Rayo',
  'Unión',
  'Club',
  'Racing',
  'Olimpia',
  'Victoria',
  'Estrella',
  'Hierro',
  'Balompié',
  'Inter',
  'Polideportivo',
  'Alianza',
] as const;

export const CLUB_MONIKERS: readonly string[] = [
  'del Acero',
  'Minero',
  'Portuario',
  'de la Ribera',
  'Vulcano',
  'Bohemios',
  'del Valle',
  'del Pinar',
  'San Lorenzo',
  'Albero',
  'del Dique',
  'Olímpico',
  'del Norte',
  'del Sur',
  'de los Andes',
  'del Mar',
  'Caldera',
  'Industrial',
  'Galáctico',
  'Imperial',
  'Eléctrico',
  'del Hierro',
  'de la Cantera',
  'del Asfalto',
  'del Relámpago',
  'de la Costa',
  'de la Sierra',
  'Centenario',
] as const;

export interface ClubColorPalette {
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  goalpostColor: string;
}

export const CLUB_COLOR_PALETTES: readonly ClubColorPalette[] = [
  {
    name: 'Crimson / White',
    primary: '#dc2626',
    secondary: '#ffffff',
    accent: '#facc15',
    goalpostColor: '#ffffff',
  },
  {
    name: 'Navy / Gold',
    primary: '#1e3a8a',
    secondary: '#facc15',
    accent: '#38bdf8',
    goalpostColor: '#facc15',
  },
  {
    name: 'Emerald / Black',
    primary: '#059669',
    secondary: '#09090b',
    accent: '#34d399',
    goalpostColor: '#34d399',
  },
  {
    name: 'Amber / Navy',
    primary: '#f59e0b',
    secondary: '#0f172a',
    accent: '#60a5fa',
    goalpostColor: '#f59e0b',
  },
  {
    name: 'Purple / White',
    primary: '#7c3aed',
    secondary: '#ffffff',
    accent: '#f472b6',
    goalpostColor: '#ffffff',
  },
  {
    name: 'Cyan / Slate',
    primary: '#06b6d4',
    secondary: '#1e293b',
    accent: '#fde047',
    goalpostColor: '#00f0ff',
  },
  {
    name: 'Scarlet / Black',
    primary: '#991b1b',
    secondary: '#09090b',
    accent: '#fbbf24',
    goalpostColor: '#fbbf24',
  },
  {
    name: 'Sky Blue / White',
    primary: '#0284c7',
    secondary: '#ffffff',
    accent: '#fef08a',
    goalpostColor: '#ffffff',
  },
  {
    name: 'Forest Green / Gold',
    primary: '#14532d',
    secondary: '#eab308',
    accent: '#86efac',
    goalpostColor: '#eab308',
  },
  {
    name: 'Deep Indigo / Neon Coral',
    primary: '#312e81',
    secondary: '#fb7185',
    accent: '#a5f3fc',
    goalpostColor: '#fb7185',
  },
  {
    name: 'Rust Orange / Charcoal',
    primary: '#c2410c',
    secondary: '#18181b',
    accent: '#fdba74',
    goalpostColor: '#ffffff',
  },
  {
    name: 'Royal Violet / Bright Amber',
    primary: '#581c87',
    secondary: '#fbbf24',
    accent: '#ffffff',
    goalpostColor: '#fbbf24',
  },
] as const;

export const POSITION_TRAITS: Record<string, readonly string[]> = {
  POR: [
    'Guante de Hierro',
    'Reflejos Felinos',
    'Muro Bajo Palos',
    'Voz de Mando',
    'Saque en Largo',
    'Cerrojo Imbatible',
  ],
  DEF: [
    'Salida Lavolpiana',
    'Barrida Limpia',
    'Juego Aéreo',
    'Cobertura Total',
    'Central Mariscal',
    'Anticipación Pura',
    'Cierre a Destiempo',
    'Pared Blindada',
  ],
  MED: [
    'Visión de Túnel',
    'Pared Eléctrica',
    'Motor Inagotable',
    'Pase Filtrado',
    'Brújula Táctica',
    'Control Orientado',
    'Llegada de Segunda Línea',
    'Pivote Organizador',
  ],
  DEL: [
    'Disparo a la Escuadra',
    'Vaselina Letal',
    'Instinto de Área',
    'Cañonero',
    'Desmarque Fantasma',
    'Sangre Fría',
    'Remate de Tijera',
    'Olfato de Gol',
  ],
};
