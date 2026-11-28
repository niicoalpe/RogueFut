# ARCHITECTURE.md — RogueFut Arcade V1

> **Deterministic football roguelike deck-builder** — jugador de fútbol con cromos coleccionables, perks, tienda del míster y sistema de verificación anti-trampa.

---

## Tabla de Contenidos

1. [Visión General](#1-visión-general)
2. [Stack Tecnológico](#2-stack-tecnológico)
3. [Estructura de Directorios](#3-estructura-de-directorios)
4. [Arquitectura del Core (Motor de Juego)](#4-arquitectura-del-core-motor-de-juego)
5. [Modelo de Datos (Tipos)](#5-modelo-de-datos-tipos)
6. [Sistema RNG Determinista](#6-sistema-rng-determinista)
7. [Fórmulas y Motor de Combate](#7-fórmulas-y-motor-de-combate)
8. [Flujo de una Partida (Run)](#8-flujo-de-una-partida-run)
9. [Sistema de Perks](#9-sistema-de-perks)
10. [Tienda del Míster (Shop)](#10-tienda-del-míster-shop)
11. [Reto Diario](#11-reto-diario)
12. [Verificación Anti-Trampa](#12-verificación-anti-trampa)
13. [Capa de Presentación (React)](#13-capa-de-presentación-react)
14. [Audio Generativo](#14-audio-generativo)
15. [Decisiones Técnicas Clave](#15-decisiones-técnicas-clave)
16. [Cómo Ejecutar el Proyecto](#16-cómo-ejecutar-el-proyecto)

---

## 1. Visión General

RogueFut es un juego de navegador donde el jugador gestiona un equipo de 11 cromos (cards) a lo largo de una **run** roguelike dividida en 4 divisiones (+ Modo Infinito). En cada partido hay 4 ocasiones de gol; el jugador selecciona una cadena de 2–5 cromos, aplica perks, y el motor calcula el **Peligro** (chips × mult) para determinar si es Gol, Palo o Parada contra la **Barra Rival**.

**Principio arquitectónico fundamental:** todo el estado del juego es **100% determinista y reproducible** a partir de una semilla. No existe ninguna llamada a `Math.random()` en la lógica de juego; solo se usa la Web Crypto CSPRNG para generar la semilla inicial de una nueva partida. Esto permite la verificación completa de cualquier run en modo headless.

---

## 2. Stack Tecnológico

| Capa | Tecnología | Versión |
|------|-----------|---------|
| Framework UI | React | 19 |
| Lenguaje | TypeScript | 7 (ES2022) |
| Build / Dev Server | Vite | 8 |
| Estilos | Tailwind CSS v4 (plugin Vite) | 4.3 |
| Animaciones | Motion (Framer Motion) | 12 |
| Iconos | Lucide React | 0.546 |
| Audio | Web Audio API (nativo, sin librerías) | — |
| Hashing / Cripto | SHA-256 puro JS (FIPS 180-4) | — |
| RNG | Mulberry32 + FNV-1a custom | — |
| Backend / Auth (opcional) | Supabase (`@supabase/supabase-js`) + respaldo `localStorage` | 2.x |

> **Modo híbrido cliente + Supabase:** Si `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` están configuradas, `SupabaseBackend` gestiona sesión anónima, vinculación con Google (`linkIdentity`/`signInWithOAuth`), perfiles y rankings en PostgreSQL con respaldo automático a `LocalStorageBackend` ante fallos de red o claves vacías. `express` y `dotenv` permanecen en dependencias para entorno local / AI Studio.

---

## 3. Estructura de Directorios

```
RogueFut/
├── index.html                  # Punto de entrada HTML (SPA, dark mode, fuentes Google)
├── package.json                # Scripts y dependencias
├── vite.config.ts              # Configuración Vite (plugins React + Tailwind, alias @)
├── tsconfig.json               # TypeScript strict, ES2022, bundler resolution
├── metadata.json               # Metadatos del proyecto (AI Studio)
├── .env.example                # Variables de entorno (GEMINI_API_KEY, APP_URL)
├── supabase/
│   ├── schema.sql                       # Esquema PostgreSQL (profiles, runs, función SECURITY DEFINER submit_career_run, índices únicos de ranking, RLS y GRANT)
│   └── migrate_career_unique_best_run.sql # Migración manual (preview SELECT, limpieza de duplicados, índice único CAREER y submit_career_run)
│
└── src/
    ├── main.tsx                # Punto de entrada React (createRoot)
    ├── App.tsx                 # Componente raíz — orquestador de estado global
    ├── index.css               # Estilos globales Tailwind + custom animations
    │
    ├── core/                   # 🎮 Motor de juego puro (sin dependencias React)
    │   ├── index.ts            # Re-exporta todo el core como API pública
    │   ├── types.ts            # Todos los tipos TypeScript del dominio
    │   ├── rng.ts              # Motor RNG determinista (Mulberry32, FNV-1a)
    │   ├── formulas.ts         # Fórmulas de combate, perks, combos, sinergias
    │   ├── engine.ts           # Estado de partido (MatchState), generación de ocasiones
    │   ├── run.ts              # Estado de run completa (RunState), transiciones de fase
    │   ├── data.ts             # Plantillas de squad, pools de nombres internacionales
    │   ├── shop.ts             # Tienda, packs de sobres, recompensas post-partido
    │   ├── daily.ts            # Reto Diario, modificadores, lockout en localStorage
    │   ├── rivalThemes.ts      # Temas visuales de rival (6 arquetipos elementales)
    │   ├── verification.ts     # Motor headless anti-trampa (SHA-256 + replay)
    │   ├── tests.ts            # Suite de tests unitarios ejecutable en cliente
    │   ├── perkDiscovery.ts    # Registro persistente versionado de perks descubiertos (localStorage)
    │   └── data/
    │       └── perksData.ts    # Catálogo completo de 40 Perks (20C + 14R + 6L)
    │
    ├── components/             # Componentes de UI React
    │   ├── GameArena.tsx       # Arena de partido (selección de cromos, duelo)
    │   ├── PreMatchStrategy.tsx# Pantalla pre-partido (formación, talentos, rival)
    │   ├── PostMatchPanel.tsx  # Resumen post-partido y recompensas
    │   ├── MisterShop.tsx      # Tienda del Míster entre partidos
    │   ├── AlbumModal.tsx      # Álbum de cromos coleccionables
    │   ├── DailyChallengeModal.tsx  # Modal del Reto Diario
    │   ├── DailyVerificationModal.tsx # Resultado de verificación de run diaria
    │   ├── SlotMachinePackModal.tsx  # Apertura de sobres (animación slot machine)
    │   ├── ComboPlaybookModal.tsx   # Manual de combos futbolísticos
    │   ├── LeaderboardsModal.tsx    # Clasificaciones (Reto Diario, Mundial, Nacional) con pie fijo «Tu posición» y escudos RivalCrest
    │   ├── RankingsModal.tsx        # Modal legado (reemplazado en UI por LeaderboardsModal)
    │   ├── SettingsModal.tsx        # Perfil del míster, ajustes de audio y utilidades
    │   ├── CollectibleCard.tsx # Cromo individual con edición visual (variante compact en < pc)
    │   ├── ActivePerksBar.tsx  # Barra de talentos activos
    │   ├── CompactPerksBar.tsx # Talentos compactos en cabecera (solo móvil < 768px)
    │   ├── PerksMedalRack.tsx  # Medallero de talentos (visible en tablet y PC >= 768px; oculto en móvil < 768px)
    │   ├── CardQueueInspector.tsx  # Visualizador de cola circular
    │   ├── MatchSimulator.tsx  # Simulador de partido (modo test/debug)
    │   ├── OpponentGoal.tsx    # Portería 3D (oculta en < pc con compact) + barra de defensa rival
    │   ├── ShotImpactOverlay.tsx   # Overlay animado de impacto tras disparo
    │   ├── PreMatchStrategy.tsx
    │   ├── RivalCrest.tsx      # Escudo del rival procedural
    │   ├── PerkIllustration.tsx
    │   ├── PegadaIcon.tsx
    │   ├── ArcadeLogo.tsx      # Logo de cabecera (RogueFutCrest + wordmark ROGUEFUT unificado en dorado/verde)
    │   ├── RogueFutCrest.tsx   # Escudo vectorial principal (verde oscuro + dorado wordmark en menú, cabecera y favicon)
    │   └── UnitTestsConsole.tsx # Consola de tests unitarios en UI
    │
    ├── services/               # 🌐 Capa de servicios / persistencia y Supabase
    │   ├── supabaseConfig.ts   # Exporta SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY (claves públicas)
    │   └── backend.ts          # Interfaz RogueFutBackend, SupabaseBackend (auth anónima/Google) y LocalStorageBackend
    │
    └── utils/
        └── audio.ts            # Motor de audio procedural (Web Audio API)
```

---

## 4. Arquitectura del Core (Motor de Juego)

El core sigue una arquitectura **funcional e inmutable**: todas las funciones reciben estado y devuelven nuevo estado, sin mutación directa. Nunca importa React.

```mermaid
flowchart TD
    A[types.ts\nDomain Types] --> B[rng.ts\nRogueFutRng]
    A --> C[formulas.ts\nBarraRival · Peligro · Perks · Combos]
    B --> C
    C --> D[engine.ts\nMatchState · generateNextChance · resolvePendingDuel]
    A --> D
    D --> E[run.ts\nRunState · startRunMatch · proceedAfterPostMatch]
    C --> E
    D --> E
    F[data.ts\nSquads · Pools] --> E
    G[shop.ts\nShopState · Booster Packs · Rewards] --> E
    H[daily.ts\nReto Diario · Modificadores] --> E
    I[rivalThemes.ts\nTemas visuales] --> E
    E --> J[verification.ts\nReplay headless · SHA-256]
    E --> K[index.ts\nAPI pública]
    K --> L[App.tsx\nReact Orchestrator]
```

### Separación de responsabilidades

| Módulo | Responsabilidad |
|--------|----------------|
| `types.ts` | Contrato de tipos de todo el dominio |
| `rng.ts` | PRNG determinista; nunca toca `Math.random` |
| `formulas.ts` | Matemáticas puras: escalado de Barra, Peligro, evaluación de perks, sinergias, combos poker, secuencia táctica |
| `engine.ts` | Máquina de estados del partido (MatchState); genera ocasiones, resuelve duelos, gestiona cola circular, agotamientos |
| `run.ts` | Máquina de estados de la run completa (RunState); transiciones de fase, creación de partidas, gestión de tienda |
| `data.ts` | Pools de datos: plantillas de squad, nombres internacionales, blueprints de sinergias |
| `shop.ts` | Generación de tienda, sobres, cálculo de recompensas post-partido |
| `daily.ts` | Reto Diario: selección de modificador por fecha UTC, aplicación a cartas, lockout en localStorage |
| `rivalThemes.ts` | Resolución de tema visual (6 arquetipos) según nombre/modificador del rival |
| `verification.ts` | Motor headless anti-trampa: replay completo de decisiones + hash SHA-256 |
| `perkDiscovery.ts` | Registro persistente con versión de formato (`roguefut_discovered_perks_v1`) en `localStorage` para perks equipados/usados en cualquier run |
| `services/supabaseConfig.ts` | Configuración pública del cliente Supabase (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`) desde `VITE_SUPABASE_*` con valores públicos por defecto |
| `services/backend.ts` | Interfaz `RogueFutBackend`, `SupabaseBackend` (sesión anónima al primer uso, `linkIdentity`/`signInWithOAuth` con Google, perfiles y rankings en `profiles`/`runs`) y `LocalStorageBackend` como respaldo automático si faltan claves o falla la red |

---

## 5. Modelo de Datos (Tipos)

### Entidades principales

```
PlayerCard
  id, name, position (POR|DEF|MED|DEL)
  attributes: { calidad, fisico, mentalidad }  // 1–99
  edition: NORMAL|FOIL|HOLOGRAFICO|CANTERANO|MALDITO
  tags: SynergyTag[]  // Canterano|Veterano|Crack|Bocazas|Muro|Tanque
  nationality, nationalityCode, trait, matchesPlayed

Perk
  id, name, description
  operation: +fichas | +mult | x_mult | rival_barra_pct
  value, rarity (COMUN|RARA|LEGENDARIA), specialEffect?

Revulsivo  // Bench card — single use per match
  operation, value, used: boolean

RunState   // Estado completo de la run
  runSeed, phase (PRE_MATCH|IN_MATCH|POST_MATCH|SHOP|PROMOTED|GAME_OVER)
  division (1–4, 5+ = Infinite), matchNumber, lives, coins
  squad: PlayerCard[11], perks: Perk[], revulsivos: Revulsivo[3]
  matchState: MatchState, shop: ShopState | null
  isDailyChallenge, dailyChallenge

MatchState  // Estado del partido en curso
  config: MatchConfig (seed, division, formation, bossModifier, dailyModifierId)
  squad[11], queueCursor, perks, revulsivos
  golesRival, golesUsuario, barraRivalBase
  currentChanceNumber, status (IN_PROGRESS|EXTRA_TIME|VICTORIA|DERROTA)
  pendingChance: PendingChance | null
  history: ChanceRecord[], exhaustedCardIds
```

### Ciclo de ocasión

```
PendingChance  →  ChanceCalculation  →  DuelResolution  →  ChanceRecord
   (cadena)      (fichas, mult,          (GOL|PALO|        (guardado en
                  peligro, perkSteps)     PARADA)           history)
```

---

## 6. Sistema RNG Determinista

```
src/core/rng.ts
```

**Principio:** reproducibilidad total a partir de una semilla de texto.

### Algoritmos

| Algoritmo | Uso |
|-----------|-----|
| **FNV-1a** (32-bit) + Murmur3 finalizer | Hash de semilla de texto |
| **Mulberry32** | PRNG por stream (rápido, alta calidad estadística) |

### 5 Streams aislados

```typescript
type RngStreamName = 'partido' | 'duelo' | 'tienda' | 'sobres' | 'cosmetico'
```

Cada stream se deriva de la semilla maestra con una sal única (`roguefut::stream::<nombre>`), evitando contaminación cruzada. Avanzar `partido` 100 veces no altera el estado de `duelo`.

### Semilla de partida

- **Nueva Partida:** `crypto.getRandomValues()` → `RUN-<16 hex chars>` (CSPRNG, cero Math.random)
- **Reto Diario:** `DAILY-YYYY-MM-DD` (UTC), idéntica para todos los jugadores ese día
- **Match seed:** `${runSeed}-D${division}-P${matchNumber}-R${retryCount}` (`retryCount` queda fijado a `0` por compatibilidad con el autoguardado y la verificación)

---

## 7. Fórmulas y Motor de Combate

```
src/core/formulas.ts
```

### Barra Rival (defensa del portero)

```
Divisiones 1–4:
  BarraRival(d, k, tipo) = B0 × G^(d-1) × (1 + 0.15×(k-1)) × FactorTipo(d, tipo)

  B0 = 121.5,  G = 2.2 (crecimiento por división)
  FactorTipo: normal×1.0 | mini-jefe×1.25 | jefe×{1.5, 1.7, 2.0, 2.5}

Modo Infinito (d ≥ 5, s = d - 4):
  BarraÉlite(k, tipo) = B0 × G^4 × (1 + 0.15×(k-1)) × FactorTipo(5, tipo)
  BarraRival(s, k, tipo) = BarraÉlite(k, tipo) × 2.5^(s-1)
  + Soft-cap logarítmico: C = 100000 × 3^(s-1)
```

### Peligro (potencia de ataque)

```
Peligro = fichas × mult   (con soft-cap en Infinite Mode)
```

### Contribución de un cromo

```
Fichas base = card.attributes.calidad
  + Bono de rematador (último cromo, calidad × 0.25)
  + Bono físico (físico ≥ 70 → +6)
  + Bono edición (FOIL +20 / HOLO +0 / MALDITO +15% barra rival)
  - Bloqueado si BARRO_FISICO_60 y físico < 60
```

### Resolución del duelo

```
BarraEfectiva = AjustedBarraRival × (1 + e)   // e ∈ [-0.10, +0.10] del stream 'duelo'
GOL    si Peligro ≥ BarraEfectiva
PALO   si 0.90 × BarraEfectiva ≤ Peligro < BarraEfectiva
PARADA en otro caso
```

### Goles del Rival (`rollGolesRival` en `src/core/engine.ts`)

Cada partido muestrea una única extracción del stream `'partido'` (`r ∈ [0, 1)`) antes de aplicar modificadores diarios:
- **División 1:** `normal` `0–1`; `mini-jefe` `1–2`; `jefe` `1–3`.
- **División 2+ (normal / mini-jefe):** `0–3`.
- **División 2+ (jefe, incluido `REGIMEN_PENALTIES_2`):** `golesRival = max(BOSS_MIN_GOALS, golesRival - BOSS_GOALS_REDUCTION)` con `BOSS_GOALS_REDUCTION = 1` y `BOSS_MIN_GOALS = 1` → rango `1–2` goles.
- **Orden con `FIEBRE_DE_GOLES`:** `createMatchState` aplica el `+1` (tope `4`) **después** de `rollGolesRival`, resultando en `2–3` goles para jefes de División 2+.

### Combos Futbolísticos (Poker Combos) — 14 combos

Inspirados en combinaciones de naipes poker, se activan según la composición posicional de la cadena:

| Combo | Requisito | Efecto |
|-------|-----------|--------|
| Contragolpe Directo | DEF + DEL (2) | ×1.3 mult |
| Pared Corta | MED + MED (2) | +25 fichas |
| Doble Delantero | DEL + DEL (2) | +35 fichas |
| Jugada de Pizarra | DEF + MED×2 + DEL | ×2.0 mult |
| Tiki-Taka Total | 4+ cromos CAL≥60 | +60 fichas + ×1.5 |
| Asedio Desesperada | 5 cromos | ×2.5 mult |
| Transición Perfecta | DEF + MED + DEL | +45 fichas |
| Tridente Ofensivo | 3+ DEL | +50 fichas |
| Control Total | 3+ MED | +40 fichas |
| Contragolpe Letal | 2+ DEF + DEL | ×1.8 mult |
| Química Cantera | 2+ Canteranos | +30 fichas |
| Sociedad Galáctica | 2+ Crack | ×1.6 mult |
| Muro Infranqueable | 3+ DEF | −20% barra rival |
| Tanque Rompedor | 2+ Tanque + DEL | +35 fichas |

**Compresión suave del multiplicador total de combos (`COMBO_SOFTCAP_K = 3`):** antes de multiplicar `mult`, el producto bruto `m` de los `multFactor` de combos activos (`m ≥ 1`, tras filtros de jefe como `PETRODOLARES_MIN_X2`) se comprime con:

```
m_efectivo = 1 + (m - 1) / (1 + (m - 1) / K)   // K = COMBO_SOFTCAP_K = 3
```

Esto preserva casi intactos los multiplicadores bajos (`m = 1.4 → 1.35`) y aplasta las acumulaciones extremas (`m = 3 → 2.20`, `m = 5 → 2.71`, límite asintótico `4.0`).

### Secuencia Táctica

Cada cromo en la cadena recibe un **rol** según su posición:

| Posición en cadena | Rol | Bono |
|-------------------|-----|------|
| 1º | SALIDA | +25 fichas si DEF/POR (Salida Limpia) |
| Intermedio MED | PASE | +0.35 mult por MED (máximo acumulable) |
| Último | REMATE | +50% de calidad si es DEL (Definición) |
| MED + MED consecutivos | — | +30 fichas (Pared Rápida) |

### Sinergias de etiquetas

Requieren ≥ 2 cromos con la misma tag en la cadena:

| Tag | Efecto |
|-----|--------|
| Canterano | +8 fichas × count |
| Veterano | +0.15 mult (si mentalidad media ≥ 60) |
| Crack | +0.25 mult |
| Bocazas | +0.30 mult, +5% barra rival |
| Muro | −8% barra rival |
| Tanque | +15 fichas (si físico medio ≥ 65) |

---

## 8. Flujo de una Partida (Run)

```mermaid
flowchart TD
    A([Nueva Partida / Reto Diario]) --> B[PRE_MATCH\nFormación · Perks · Rival]
    B --> C[IN_MATCH\n4 Ocasiones regulares]
    C --> D{¿Resultado?}
    D -- Victoria --> E[POST_MATCH\nRecompensas]
    D -- Empate tras 4 --> F[EXTRA_TIME\n5ª Ocasión Gol de Oro]
    F --> G{¿Resultado?}
    G -- GOL --> E
    G -- Fallo --> I[GAME_OVER]
    D -- Derrota --> I
    E --> J{¿Jefe de División?}
    J -- Sí --> K[PROMOTED\nDesbloqueo de hueco Perk]
    J -- No --> L[SHOP\nTienda del Míster]
    K --> L
    L --> B
```

### Fases de RunState

| Fase | Descripción |
|------|-------------|
| `PRE_MATCH` | Configuración táctica: formación, orden de cromos, perks |
| `IN_MATCH` | Partido activo: selección de cadena, aplicación de revulsivos, duelos |
| `POST_MATCH` | Resumen de recompensas: monedas base + ventaja goles + interés |
| `PROMOTED` | División superada: nuevo hueco de perk desbloqueado |
| `SHOP` | Tienda: compra/venta de cromos, perks, sobres, mejora de cromos |
| `GAME_OVER` | Run terminada (derrota por muerte súbita) |

### Cola Circular de 11 Cromos

En `IN_MATCH`, los cromos se consumen de una **cola circular de 11 posiciones**. Cada ocasión automática extrae L cromos (L ∈ {2,3,4} con distribución 30/45/25%) avanzando el cursor, que vuelve al índice 0 al llegar al final. En el modo **Ataque Libre** (Activo), el jugador elige manualmente de 2 a 5 cromos.

Los cromos **agotados** tras participar no pueden volver a usarse hasta que se recuperen con:
- **Inyección Milagrosa** (perk): revive hasta 2 cromos (1 uso/partido)
- **Suero Fisiológico** (perk): revive 1 cromo (1 uso/partido)
- **Último Aliento**: recuperación de emergencia cuando quedan 0 disponibles

---

## 9. Sistema de Perks

```
src/core/data/perksData.ts
```

**40 perks** organizados en 3 raridades:

| Rareza | Count | Precio compra | Precio venta |
|--------|-------|--------------|-------------|
| COMÚN | 20 | 6 MON | 3 MON |
| RARA | 14 | 9 MON | 4 MON |
| LEGENDARIA | 6 | 14 MON | 7 MON |

### Tipos de operación

```typescript
type PerkOperation = '+fichas' | '+mult' | 'x_mult' | 'rival_barra_pct'
```

Los perks se evalúan **de izquierda a derecha** (orden importa: `+mult` antes de `x_mult` maximiza el multiplicador). El jugador arranca cada run sin perks equipados (`perks: []`), adquiere reliquias en La Tienda del Míster y puede reordenarlos libremente en PRE_MATCH y durante el partido.

### Descubrimiento en el Álbum del Míster (`perkDiscovery.ts`)

Los perks equipados o usados en cualquier run (Carrera o Reto Diario) quedan desbloqueados permanentemente en `localStorage` bajo la clave `roguefut_discovered_perks_v1` (con campo `version: 1` y migración defensiva). Abandonar una run o comenzar otra conserva el álbum; únicamente «Borrar Datos Guardados» en Ajustes limpia el registro. En `AlbumModal`, los talentos no descubiertos muestran su silueta oscura con `⛓️🔒` y el título `??? (Sin descubrir)`, y la cabecera muestra una barra de progreso dinámica `X/N (Y%)` calculada sobre `PERK_CATALOG.length`.

### Efectos especiales destacados

| specialEffect | Nombre | Efecto |
|--------------|--------|--------|
| `MALETIN_KICKOFF_15/25` | El Maletín | Reduce 15% ó 25% la Barra Rival desde el pitido inicial |
| `FALSO_9` | Falso 9 | El MED con mayor Calidad cuenta como DEL para combos/remate |
| `RULETA_X3_OR_PALO` | Ruleta Rusa | 50% × 3.0 Peligro / 50% fuerza PALO |
| `MANO_DE_DIOS_PALO_GOL` | Mano de Dios | 1 PALO/partido se convierte en GOL |
| `LASER_VERDE_MULT3` | Láser Verde | Si Mult > 3×, elimina la varianza aleatoria del duelo |
| `PRIMA_POR_GOL_2` | Prima por Gol | +2 MON instantáneos por cada gol marcado |
| `BARRILETE_CHANCE4_X3_PEGADA` | Barrilete Cósmico | En la 4ª ocasión, mejor cromo aporta ×3.0 su Calidad en fichas |
| `CRACK_DUO_X2` | Dupla Dorada | ×2.0 mult si 2+ Crack en la cadena |

### Revulsivos (banco)

3 slots de banco de un solo uso por partido (reponiéndose en la tienda):
- **Sprint Final:** +35 fichas
- **Remate de Chilena:** ×1.50 mult
- **Marcaje Férreo:** −15% barra rival

---

## 10. Tienda del Míster (Shop)

Aparece después de cada victoria (o al ascender de división).

### Oferta estándar

| Ítem | Precio |
|------|--------|
| Cromo COMÚN | 4 MON |
| Cromo RARO | 7 MON |
| Perk (precio según rareza) | 6 / 9 / 14 MON |
| Sobre Booster (3 cromos) | 5 MON |
| Refresco de tienda | 2 MON + 1 MON por refresco adicional |
| Reposición Revulsivo | 3 MON |
| Entrenamiento (Calidad < 35: +X Calidad) | 5 / 8 MON |

### Regla de sustitución por misma posición

Al fichar un jugador (en el mercado de cromos o al elegir un cromo de un sobre), solo puede intercambiarse por un jugador de la plantilla que ocupe su **misma posición** (`POR`, `DEF`, `MED` o `DEL`). Si no existe ningún jugador en esa posición dentro del once titular, se muestra un aviso explicativo y la compra/elección queda bloqueada.

### Recompensas por saltar tienda

El jugador solo puede saltar la tienda si **no ha comprado nada** en ella (ni cromos, ni perk, ni sobre, ni entrenamiento, ni reposición de revulsivo; este bloqueo se mantiene aunque refresque la tienda):
- **Sobre Gratis** (3 cromos, gratis)
- **+8 MON** directos
- **Mejora FOIL** (convierte 1 cromo del XI a edición FOIL, +20 fichas base)

Si ya se ha realizado alguna compra en la tienda actual, el botón **Saltar Tienda** deja de ofrecerse y la acción `SALTAR_TIENDA` no otorga recompensa ni avanza fase.

### Sistema de intereses

Recompensa post-partido: `baseCoins(4) + goalAdvantage + floor(coins/5)` (máximo +5 de interés), incentivando el ahorro.

---

## 11. Reto Diario

```
src/core/daily.ts
```

- Semilla fija: `DAILY-YYYY-MM-DD` (UTC), igual para todos los jugadores ese día.
- **1 sola vida** (muerte súbita, compartida con el modo Carrera; un único intento diario).
- **Modificador del día** (seleccionado deterministamente de la semilla; textos localizados en `{ es, en }` mediante `DAILY_MODIFIER_TEXTS`, `getDailyModifierTexts` y `getDailyModifierTextsByTitle` en `src/core/daily.ts`, sin incluir las descripciones en el hash de verificación ni en el servidor):

| Modificador (`id`) | Descripción ES (`DAILY_MODIFIER_TEXTS`) |
|------------|--------|
| Día del Barro (`DIA_DEL_BARRO`) | Tus cromos ganan +15 Físico y pierden 10 Calidad. |
| Fiebre de Goles (`FIEBRE_DE_GOLES`) | El rival marca 1 gol más en cada partido, pero todas tus jugadas tienen ×1,3 de Mult. |
| Bolsillos Llenos (`BOLSILLOS_LLENOS`) | Empiezas con 10 monedas (4 más de lo normal), pero la Barra Rival sube un 15 %. |
| Césped Rápido (`CESPED_RAPIDO`) | Todas tus jugadas ganan +25 de Pegada base, pero la Barra Rival sube un 15 %. |
| Estadio Caldera (`ESTADIO_CALDERA`) | Todas tus jugadas suman +0,35 de Mult y +10 de Mentalidad, pero tus cromos pierden 10 Físico. |

- **Lockout:** un único intento por día, guardado en `localStorage` (`roguefut_daily_lockout_v1`).
- Al finalizar, se ejecuta verificación automática y se muestra el resultado con hash SHA-256.
- **Score compuesto:** `divisionsCleared × 10000 + matchesWon × 1000 + min(999999, peligroTotal)`.

---

## 12. Verificación Anti-Trampa

```
src/core/verification.ts
```

### Principio

Cada decisión del jugador se registra como `AccionJugador[]` (log de acciones). Al terminar una run, el motor de verificación **replaya** toda la partida desde cero en modo headless usando la misma semilla y compara el resultado con el resumen del cliente.

### Acciones registradas

```typescript
type AccionJugador =
  | { tipo: 'CAMBIAR_FORMACION'; formacion: FormationId }
  | { tipo: 'INICIAR_PARTIDO' }
  | { tipo: 'EJECUTAR_ATAQUE'; indiceAtaque; cardIds; revulsivoSlot }
  | { tipo: 'AVANZAR_POST_PARTIDO' }
  | { tipo: 'COMPRAR_CROMO_TIENDA'; offerId; replaceSquadIndex }
  | { tipo: 'COMPRAR_PERK_TIENDA'; replaceSlotIndex }
  | ... // 16 tipos en total
```

### Hash criptográfico

```
digestInput = JSON.stringify({ versionContenido, semilla, esRetoDiario, valida, decisiones, resumenVerificado })
hashCriptografico = SHA-256(digestInput)   // implementación FIPS 180-4 pura en JS
```

### Envío automático al servicio de backend (`backend.ts`)

Al finalizar una run (`phase === 'GAME_OVER'` en Carrera o Reto Diario, o `phase === 'PROMOTED'` con `division >= 4` al superar temporada continental/infinita), `App.tsx` ejecuta `verifyRun` de forma pura y, **únicamente si `valida === true`**, construye el payload `{ userId, managerName, country, mode: 'DAILY' | 'CAREER', divisionReached, matchesWon, totalScore, verifiedHash, timestamp }` mediante `buildSubmittedRunFromState` y lo envía a `backend.submitRun(...)`.

- **Carrera (`CAREER`, rankings `MUNDIAL` y `NACIONAL`):** solo cuenta y se guarda **una única mejor run por jugador** según el orden `(divisionReached DESC, totalScore DESC, matchesWon DESC, antigüedad ASC)` (en caso de empate exacto conserva la más antigua; runs previas a `SUDDEN_DEATH_SEASON_START_MS` quedan sustituidas por runs de la temporada actual). En Supabase, `SupabaseBackend.submitRun` invoca la función `SECURITY DEFINER` `public.submit_career_run(...)` respaldada por el índice único parcial `runs_unique_career_per_user_idx (user_id) WHERE mode = 'CAREER'` (el cliente sigue sin permiso `UPDATE` sobre puntuaciones). `LocalStorageBackend` aplica exactamente la misma regla de sustitución y deduplicación automática, y `SubmitRunResult` (`status: 'NEW_PERSONAL_BEST' | 'NOT_PERSONAL_BEST'`, `isPersonalBest`, `message`) devuelve `«¡Nuevo récord personal!»` si supera o `«No supera tu mejor run»` si no mejora la marca vigente.
- **Reto Diario (`DAILY`):** mantiene una única run por jugador y día UTC mediante `runs_unique_daily_per_user_day_idx`.
- **Posición exacta y participantes:** `getRankings` cuenta jugadores únicos (`totalParticipants`) y, cuando la marca del jugador queda fuera del bloque `limit` devuelto, calcula su posición exacta contando cuántos jugadores distintos tienen una mejor run estrictamente superior (`+ 1`) por ámbito (`DAILY`, `MUNDIAL`, `NACIONAL` filtrado por `countryCode`). Si falta configuración o falla la red, `LocalStorageBackend` aporta respaldo local marcando la respuesta con `isOfflineFallback: true`.

> **Nota de seguridad (Edge Function):** `verifyRun` se ejecuta actualmente en el cliente para prevalidación inmediata, pero **debe repetirse en el servidor** (por ejemplo, en una Supabase Edge Function sobre el log de decisiones) antes de aceptar una run en producción.

Versión del contenido (`CONTENT_VERSION = '1.0.0'`) y versión de reglas (`RULES_VERSION = '2.0.0'`) garantizan que replays y autoguardados (`src/core/autosave.ts`) de versiones o reglas distintas se detecten e invaliden.

---

## 13. Capa de Presentación (React)

```
src/App.tsx  — Orquestador principal
```

### Gestión de estado

`App.tsx` mantiene en `useState` el único `RunState` global. Usa `useRef` para:
- **`matchRngRef`:** RNG del partido activo (stateful, avanza con cada duelo)
- **`runRngRef`:** RNG de la run (para tienda, sobres, etc.)
- **`decisionLogRef`:** Log de decisiones para verificación

### Patrón de actualización

```
Handler → recordDecision(accion) → commitRun(next: RunState)
```

Todas las funciones del core son **puras** y devuelven nuevo estado; `commitRun` simplemente hace `setRunState(next)`.

### Componentes principales

| Componente | Fase visible | Responsabilidad |
|-----------|-------------|----------------|
| `MainMenu` | MENU | Portada arcade (`100dvh` en móvil/tablet `< 1024px` equilibrada verticalmente para caber sin scroll a `390×844` y con scroll corto admisible a `360×640`; a partir de `>= 1024px` (`lg:`) reorganiza en grid de 3 columnas `clamp(280px,24vw,380px) minmax(0,1fr) clamp(280px,24vw,380px)` con `column-gap: clamp(48px,6vw,140px)`, `max-w-[1600px]` y `align-items: center` sin scroll: columna izquierda con paneles traslúcidos `.menu-side-panel` (opacidad `0.87` → `1` en hover, bordes/sombras sutiles) —«Tu carrera» desde `roguefut_active_run_v1` validada vía `autosave.ts` (`maxLives <= 1` y `rulesVersion === RULES_VERSION`) con división/liga en cabecera, «Partido X/Y», rival con escudo `RivalCrest`, fila de progreso por partido y etiqueta «Muerte súbita»/monedas sin icono de corazón, más «Colección del Míster» desde `perkDiscovery.ts`—; columna central de máximo contraste (`max-w-[440px]`) con hueco opcional `dailyStreakSlot` reservado en cabecera (sin mostrar racha todavía), aviso genérico y acciones «Empezar nueva carrera» / «Descartar» si el autoguardado previo quedó obsoleto, margen `clamp(18px,2.7vh,34px)` entre el subtítulo y el bloque de botones principales —donde la casilla de Reto Diario prescinde del icono lateral grande y se compacta (~90–100 px en móvil, proporcional en tablet/PC) en 3 filas usando `dailyMeta` y `getDailyModifierTexts` (`{es, en}`): a) icono pequeño + «RETO DIARIO» + chip «1 intento/día» a la izquierda y «JUGAR»/«LISTO» a la derecha; b) chip del modificador con su icono + fecha pequeña en una fila; c) descripción completa con salto natural a 12–13 px sin elipsis ni recortes— y la barra inferior de Álbum/Audio/Ajustes debajo; columna derecha centrada verticalmente con separación `clamp(32px,5vh,64px)` entre «Top del Reto Diario» (`.menu-side-panel`) y el abanico de cromos 3D (escala compacta `28.5cqw`/`14.5vh` y paso horizontal `16.2cqw` para leer todos los nombres sin recorte), focos y 26 partículas CSS `transform`/`opacity` pausados si la pestaña está oculta y respetando `prefers-reduced-motion`) |
| `PreMatchStrategy` | PRE_MATCH | Pantalla elástica pre-partido en móvil vertical (`< 768px`): 100% altura bajo cabecera en 3 zonas (Rival con escudo grande y aura, Datos + bloque completo de `Talentos` (`PerksMedalRack` `compactEmbedded`) + Formación 2×2 sin truncar, y barra inferior con Jugar Partido y Álbum a 56 px). En tablet (`md:`, consola `440px`) y PC (`pc:`, `>= 1025px`) conserva la botonera superior y selector de 4 columnas, con la casilla «Tu Once» (`YOUR_XI_TEXTS` `{es, en}`) estructurada en cabecera + 4 insignias diferenciadas por línea (`POR`/`DEF`/`MED`/`DEL`; en `md:` 2×2 compacto, en `pc:` fila única `min-h-[30px]` con separadores verticales y `pc:p-4`) + pie con formación activa y `squad.length/SQUAD_SIZE` cromos sin hueco vacío ni scroll nuevo. |
| `CompactPerksBar` | Siempre (cabecera `< 768px` y apaisado) | Talentos compactos interactivos en la barra superior (`variant="chip"` en móvil vertical con icono estrella `18 px` y huecos circulares `22 px` —`17–19 px` con 4–5 ranuras— dentro del chip de `32 px` de alto, o `w-8 h-8` en variante estándar, ranuras vacías con `+` tenue y fondo verde oscuro coherentes con `PerksMedalRack`, bordes por rareza, animación GPU al equipar e inspector/reordenación/venta en `{es, en}` sin truncar nombres) |
| `PerksMedalRack` | PRE_MATCH (todas en móvil vía `PreMatchStrategy`) / IN_MATCH / SHOP (`>= 768px`) | Bloque visual de `Talentos` / `Talents` (`TALENTS_I18N` `{es, en}`): cabecera condensada en mayúsculas con icono SVG dorado `TalentPowerIcon` (brillo sutil) y píldora contadora `0/3` a la derecha (apagada en 0, dorada en 1–2, verde brillante al llenar), rejilla responsiva de huecos equipables (`#1..#N` como insignia, `+` tenue, «Hueco libre» / «Free slot», borde punteado con brillo al hover/touch), y tarjetas equipadas con icono, nombre completo en múltiples líneas sin `...` y color por rareza (`COMUN`/`RARA`/`LEGENDARIA`), además de entrada GPU (`transform`/`opacity`) con destello dorado al equipar respetando `prefers-reduced-motion` |
| `GameArena` | IN_MATCH | Toque en plantilla para alinear en el siguiente hueco libre, pulsación larga (~250 ms) en móvil para arrastrar de plantilla a un hueco, drag-and-drop entre huecos de la jugada para reordenar, peligrómetro en vivo sincronizado con `calculateChance` (incluyendo `dailyModifierId` e `infiniteSeason` desde el 1.er cromo, sin muestrear el ruido `e`), duelo y revulsivos (en `< 768px` y móvil apaisado `<= 520px` de alto: huecos compactos en 2 filas bajas —`46px`/`52px` alto— o 1 fila horizontal de 5/6 en apaisado con `slotMiniCard` en colocadas y mini casillas `+` en vacías, barras de combo/secuencia fijas, `.mobile-arena-upper` sobre barra inferior fija de disparo y `Tu Plantilla` con altura mínima garantizada `35dvh` y scroll interno `overscroll-contain`; en tablet `768–1024px` conserva cartas completas `compactCard`; en todas las resoluciones: cartas agotadas movidas visualmente al final vía `orderedSquad` sin mutar estado/autoguardado ni reordenar al seleccionar, scroll arriba y transición FLIP `transform`/`opacity`). En la 5ª ocasión (`record.isExtraTime`), suprime `ShotImpactOverlay`: si es gol lanza `GoldenGoalCelebration` (~1,5 s) antes del resumen de victoria, y si falla pasa directo a la pantalla de derrota tras la animación de impacto |
| `GoldenGoalOverlay` | IN_MATCH (`EXTRA_TIME` antes de la 5ª ocasión) | Pantalla intermedia de empate (`EMPATE`, marcador `X – Y`, sello `GOL DE ORO` con latido lento `transform: scale`, textos `{ es, en }` con aviso de muerte súbita en Carrera/Reto Diario, reutilización directa de `OpponentGoal` con `hideGoalScene` e `idPrefix` y botón `CONTINUAR` obligatorio sin mutar `RunState` ni gastar recursos) más `GoldenGoalCelebration` (`¡GOL DE ORO!` con destello dorado `opacity`) |
| `PostMatchPanel` | POST_MATCH / PROMOTED / GAME_OVER | Resumen compacto de victoria/ascenso, delegación de la derrota (`POST_MATCH`) en `DefeatScreen` y del resumen final (`GAME_OVER`) en `GameOverSummary` (montado vía `createPortal` en overlay `fixed inset-0 z-[45]` centrado con `overlay-safe-padding`) |
| `DefeatScreen` | POST_MATCH (`DERROTA`) | Pantalla de derrota con secuencia de revelado de ~2,5 s saltable con un toque (sacudida breve, destello rojo, corazón SVG partido en dos mitades con `transform` y sonido Web Audio `playHeartCrackFx` respetando `soundEnabled`), titular de prensa canalla en `{es, en}` elegido determinísticamente con `hashSeed` sobre `runSeed` + división/partido según causa (`goals`, `goldenGoal`, o `closeCall` si el último `duel.peligro >= 90%` de `barraEfectiva`), mensaje de causa + «Tu carrera termina aquí.», 4 contadores animados 60 FPS escalonados (`matchesWon`, `division`, `bestPlayPeligro`, `totalGoalsScored`), sello «¡NUEVO RÉCORD!» o récord guardado en `localStorage` (`roguefut_best_record_v1`) + progreso del Álbum (`perkDiscovery.ts`), y botones «OTRA CARRERA», «Ver resumen final» y «Menú» sin scroll en `360×640` ni `390×844` y respetando `prefers-reduced-motion` |
| `GameOverSummary` | GAME_OVER | Resumen final rediseñado con entrada escalonada GPU (`transform`/`opacity`, respetando `prefers-reduced-motion`) y sonido breve Web Audio `playGameOverSummaryFx` respetando `soundEnabled`: icono con rebote, causa de eliminación (`Derrota por goles` / `Eliminado en la prórroga`) + titular de `DefeatScreen` repetido + «Tu carrera termina aquí.», 4 tarjetas con `useAnimatedCounter` (`Partidos Ganados`, `Divisiones`, `Peligro Total`, `Goles Marcados`) destacando la de mejor dato relativo frente a `previousBestStats` guardado, sello «¡NUEVO RÉCORD!» o «Tu récord: X partidos · te faltaron N», progreso del Álbum (`perkDiscovery.ts`) solo si hay talentos nuevos descubiertos en la run, resultado y modificador localizado (`getDailyModifierTexts` `{es, en}`) del Reto Diario (con hueco opcional `dailyStreakSlot` sin racha), estado de marca personal en Carrera (`¡Nuevo récord personal!` / `No supera tu mejor run` según `SubmitRunResult`) y posición exacta en ranking si ya está disponible sin peticiones extra, textos en `{es, en}`, y jerarquía táctil de 3 botones (`NUEVA PARTIDA` principal, `Rankings` secundario con icono SVG único y borde cian que vuelve a esta pantalla al cerrar `LeaderboardsModal`, y `Volver al menú` terciario sin ofrecer reanudar la run terminada) en columna (`min-h-[48px]`) en móvil y en fila en tablet/PC |
| `MisterShop` | SHOP | Tienda del míster: en móvil vertical (`< 768px`, `md:hidden`) ocupa `100%` del contenedor `<main>` (`flex-1 min-h-0 flex flex-col`) como escaparate completo sin pestañas ni monedero duplicado: cabecera compacta en una sola fila (icono + «La Tienda del Míster» + «+X MON interés» a la izquierda y los 3 botones `Táctica`/`Refrescar`/`Saltar` a la derecha sin recortes a `360px`), área de mercancía con scroll vertical suave (`overflow-y-auto overscroll-contain`) mostrando todas las secciones apiladas (`Cromos` en `grid-cols-2` con posición, rareza/edición, `CAL/FIS/MEN`, rasgo o etiqueta principal y precio/botón; `Talentos`, `Sobres` y `Revulsivos` en tarjetas horizontales a ancho completo ~60–72 px con icono, nombre/rareza, descripción breve legible y precio/botón o estado vendido/listo; y `Entrenamiento` en `grid-cols-2`), hoja inferior (`createPortal`) al tocar cualquier tarjeta, textos `{es, en}` y barra inferior fija «Siguiente Partido →» con safe area; en consola tablet (`768–1024px`, `hidden md:flex pc:hidden`) conserva sin cambios el diseño previo por pestañas; en PC (`>= 1024px`, `hidden pc:block`) conserva sin cambios la maquetación original |
| `AlbumModal` | Siempre | Álbum de cromos y talentos descubiertos (barra de progreso `X/N`, siluetas `⛓️🔒` para talentos sin descubrir, modal `max-h-[92dvh]` sin desborde en móvil vertical) |
| `DailyChallengeModal` | Siempre | Info y arranque del Reto Diario leyendo título y descripción del modificador desde `getDailyModifierTexts` en `{es, en}` |
| `DailyVerificationModal` | Siempre | Verificación criptográfica SHA-256 de runs diarias mostrando título y descripción del modificador desde `getDailyModifierTexts` en `{es, en}` |
| `ComboPlaybookModal` | Siempre | Manual de combos futbolísticos con diagramas `flex-wrap` |
| `LeaderboardsModal` | Siempre | Clasificación con 3 pestañas (`📅 RETO DIARIO`, `🌍 MUNDIAL`, `${bandera} NACIONAL`), escudos `RivalCrest`, victorias, Peligro total, sello ✅, textos `{es, en}` con formato numérico localizado (`es-ES` / `en-US`), indicador explícito del país en Nacional, esqueleto de carga, aviso con respaldo local marcado como `sin conexión`, y pie fijo siempre visible «Tu posición» (con safe areas en móvil) que muestra `TU POSICIÓN · #X de Y jugadores`, resalta y desplaza a la fila del jugador al tocarlo si está cargada, o muestra «Aún no tienes marca en este ranking» con botón «Jugar» / «Empezar de cero» |
| `UnitTestsConsole` | Debug / Tests | Consola de tests unitarios con filtros por categoría (`RNG`, `Talentos`, `Cola`, `Fórmulas`, `Partido`, `Rankings`) y simulación determinista de equilibrio |
| `RankingsModal` | Legado | Tipos `HallOfFameEntry` y modal previo |
| `SettingsModal` | Siempre | Perfil del míster (apodo, país con bandera e ISO, ID de invitado/cuenta visible, botón «Vincular con Google» activo solo cuando hay cliente Supabase usando `linkIdentity`/`signInWithOAuth`) persistido vía `src/services/backend.ts`, interruptor de efectos de sonido persistido en `localStorage` (`roguefut_sound_enabled_v1`) y utilidades; accesible desde el menú principal y desde el botón de engranaje en la cabecera del juego |
| `SlotMachinePackModal` | SHOP / Pack activo | Apertura de sobre con slot machine |

### Interacción de cromos y layout responsivo (`< 768px` móvil, `>= 1024px` PC y tablet horizontal)

- **Breakpoint `pc` (`@theme --breakpoint-pc: 64rem` / `1024px` en `src/index.css`):** separa el modo móvil (`< 1024px` / móvil apaisado `<= 1023px` y `max-height: 520px`) del diseño panorámico de PC y tablet horizontal (`>= 1024px`, cubriendo `1024×768`, `1180×820` y `1366×1024` sin crear una tercera maquetación).
- **Detección, orientación y PWA en Tablet (`src/utils/device.ts`, `src/components/TabletPortraitOverlay.tsx`, `public/manifest.webmanifest`):**
  - Se considera tablet cualquier pantalla con lado corto `>= 600 px` CSS y puntero táctil (`pointer: coarse`); los móviles (`lado corto < 600 px`) mantienen su flujo vertical/compacto previo.
  - El manifiesto PWA (`public/manifest.webmanifest`, enlazado desde `index.html`) declara `"orientation": "landscape"`. Cuando una tablet entra en pantalla completa o se ejecuta como PWA instalada (`display-mode: standalone` / `navigator.standalone`), `tryLockTabletLandscape()` intenta `screen.orientation.lock('landscape')` dentro de `try/catch` sin fallar si el navegador no lo soporta.
  - Si la tablet está en vertical, `TabletPortraitOverlay` (`z-[9999]`, `100dvh`, `overlay-safe-padding`) bloquea la partida sin desmontar el árbol React (conservando intacto el estado de la run/partido) con icono animado de giro (desactivado bajo `prefers-reduced-motion: reduce`) y mensaje `{es, en}` («Gira la tablet para jugar» / «Rotate your tablet to play»), desapareciendo automáticamente al rotar a horizontal.
  - En tablet con diseño PC (`@media (pointer: coarse) and (min-width: 1024px)`): objetivos táctiles mínimos de `44 px` en cabecera, botones arcade y controles de reordenación (`.tablet-touch-target`), paneles laterales del menú visibles sin `:hover` (`opacity: 1`), inspección de cromos mediante pulsación larga (~400 ms en `GameArena`) en lugar de depender de `:hover`/`title`, altura estable con `100dvh` (`pc:min-h-[100dvh]`) + safe areas (`env(safe-area-inset-*)`), y `touch-action: manipulation` + `overscroll-behavior-y: contain` para evitar zoom por doble toque y rebotes.
- **Cabecera por resolución (`App.tsx`):** `ArcadeLogo` (compuesto por `RogueFutCrest` + wordmark `ROGUEFUT`, compartiendo el mismo escudo vectorial que `MainMenu` y `public/favicon.svg`, con campo verde oscuro `#0b3d22 → #072916 → #041b0f`, marco y estrellas simétricas en el degradado dorado del wordmark `#fffbeb → #ffd700 → #ca8a04` con filo interior `#78350f`, balón blanco con brillo y pentágonos `#052e16`, contorno exterior crema-dorado/verde-negro para contraste en fondos verdes, oscuros y claros, y sombra/brillo unificados con los wordmarks de `ArcadeLogo` y `MainMenu`) queda limpio en tablet (`>= 768px`) y PC sin indicador de corazón junto al logo ni hueco vacío en móvil (`hidden md:flex`). En móvil vertical (`< 768px`), `<header>` usa paleta verde oscuro `#072916 → #051d10`, borde fino `#ffd700`/30 y el mismo padding lateral `px-2` que las tarjetas inferiores (`~83 px` de alto total incluyendo `py-[3px]` y `gap-1`, con safe-area superior/lateral): fila 1 (`40 px`) simétrica con botón de Inicio (`40×40 px`, icono `20 px`) a la izquierda (más `dailyStreakHeaderSlot`), marcador protagonista en el centro sin caja pesada (`font-display` `25 px` con microetiquetas `11 px` `TÚ`/`RIVAL` en `{es, en}` y animación `.animate-score-pop` respetando `prefers-reduced-motion`) y botón de Ajustes (`40×40 px`, icono `20 px`) a la derecha; fila 2 (`32 px`) en rejilla `grid-cols-3 gap-1.5` con tres chips iguales de fondo oscuro translúcido `#051d10`/85, borde fino y tipografía `>= 12 px` sin recortes ni sombras fuertes (`Div. 1 · P2/3` con trofeo `18 px`, monedas en dorado `#ffd700` con icono `18 px`, y `CompactPerksBar` `variant="chip"` con icono estrella `18 px` y huecos circulares `22 px`), ocultando `PerksMedalRack` en el campo para ajustar todo a `100dvh`. En tablet (`768–1024px`) y PC (`>= 1025px`), conserva sin cambios el diseño panorámico de una fila con el título completo de división y partido (`"${divisionInfo.tierLabel}: ${divisionInfo.name} · PARTIDO X/Y"` o `"Élite Infinita T{n} · PARTIDO X/Y"`), `CompactPerksBar` oculto (`hidden`, salvo móvil apaisado `>= 768px` vía `.mobile-landscape-compact-perks`) ya que `PerksMedalRack` se muestra en el campo/prepartido/tienda (`hidden md:block`), y en la zona derecha `dailyStreakHeaderSlot` (`data-streak-slot="header"`), botón de engranaje (`SettingsModal`) y botón de regreso al menú principal.
- **Consola arcade vertical en Tablet (`768–1024px`):** tanto en `MainMenu` (`md:max-w-[440px] md:max-h-[820px]`) como en juego (`App.tsx`: `md:max-w-[440px] md:max-h-[840px]`), `<main>` se centra en un marco vertical con borde dorado y proporciones idénticas al diseño móvil (`< pc` en `GameArena`, `OpponentGoal`, `CollectibleCard`, `PreMatchStrategy`, `PostMatchPanel` y `MisterShop`), evitando que la interfaz se estire a lo ancho ni produzca scroll de página.
- **Contenedor raíz `100dvh` (`App.tsx`):** hasta `1024px` (`< pc`), la aplicación queda acotada a `h-[100dvh] max-h-[100dvh] overflow-hidden` con `<main>` interno (`flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col`), eliminando el scroll global de página en `360×640`, `390×844` y `820×1180`.
- **Previa elástica en móvil vertical (`PreMatchStrategy` en `< 768px`):** aprovecha el 100% del alto disponible (`flex-1 min-h-0 flex flex-col justify-between`) distribuyendo el contenido en tres zonas equilibradas sin apelotonar ni dejar huecos mayores a ~32 px:
  1. *Zona 1 (Rival):* escudo grande procedural `RivalCrest` con aura dinámica del arquetipo (`clamp(72px, 14dvh, 120px)`), nombre prominente (`break-words` sin truncado), aura elemental + local/visitante y etiqueta superior `PREVIA · [DIVISIÓN] · P[N]/[TOTAL]`.
  2. *Zona 2 (Datos, Talentos y Formación):* área central con scroll vertical interno (`overflow-y-auto overscroll-contain no-scrollbar`) en caso de pantallas muy compactas (360×640) para prevenir scroll global de página; sin truncados (`truncate`, `line-clamp` ni `text-overflow: ellipsis`). Tres tarjetas de datos de altura igualada (`items-stretch` / `h-full`): «Barra Rival» con texto de variación íntegro (hasta 2 líneas); «Goles Rival» con marcador numérico `clamp(24px, 4.5dvh, 36px)` (`white-space: nowrap` solo en el número), etiqueta pequeña (12–13 px) en columna (`gap: 4px`) sin solapes con «4 ocasiones»; y «Tu Once» con desglose por posiciones. Bloque completo de `Talentos` (`PerksMedalRack` con `compactEmbedded`) siempre visible con título + `TalentPowerIcon`, píldora `0/3` y los 3 huecos en cuadrícula sin desbordes. Cuadrícula 2×2 de formaciones con ambas filas de altura idéntica (`grid-rows-2 auto-rows-fr` con `min-h-[clamp(76px,10dvh,92px)]`), nombres completos (ej. «5-3-2 Muro Defensivo») y efectos tácticos íntegros (`spec.summary`, 12–13 px en 2–3 líneas); cabecera limpia «Formación Táctica» en una línea (sin «Activa: ...») y sin panel de descripción inferior redundante.
  3. *Zona 3 (Acciones abajo):* barra inferior con safe-area (`pb-[max(0.6rem,env(safe-area-inset-bottom))]`) que fija el botón «Jugar Partido» a todo el ancho (altura 56 px) junto al icono del «Álbum del Míster» (56×56 px), permaneciendo siempre visible.
  Todas las zonas táctiles son de al menos 44 px y textos de mínimo 12 px. En pantallas bajas (< 700 px como 360×640) mantiene compacidad estricta sin scroll de página; en pantallas altas (390×844, 412×915) expande proporcionalmente cartas, textos y escudo con `clamp()` y `dvh`. En tablet (`md:`) y PC (`pc:`) conserva intacto el diseño apaisado con botonera superior y selector de 4 columnas, alineando la casilla «Tu Once» en ancho (`1/3`) y altura (`flex flex-col justify-between`) con «Barra Rival» y «Goles Rival» (en `pc:`: `pc:p-4`, título `pc:text-sm`, insignias `min-h-[30px]` con colores diferenciados por línea `yellow-300`/`blue-600`/`emerald-400`/`red-600` y separador vertical `w-px h-5`, más pie con formación activa y `squad.length/SQUAD_SIZE` cromos en `{es, en}`).
- **Distribución vertical equilibrada en `GameArena` (`< pc`):** en móvil y tablet (`< 1025px`), usa `h-full flex-1 min-h-0 flex flex-col justify-start mobile-arena-stack` separando la zona superior (`.mobile-arena-upper`) de la barra de disparo `.mobile-shoot-bar` (`shrink-0` siempre fija abajo sin tapar cartas). Dentro de `.mobile-arena-upper`: `PerksMedalRack` (solo tablet `md:` con alto `> 520px`), `OpponentGoal` compacto (`shrink-0`, con padding/banner del jefe compactados bajo `max-height: 700px` como `360×640`), `Zona de Jugada Activa` (`mobile-play-section-flex`, que se expande en móvil vertical aprovechando el espacio liberado por `Tu Plantilla` sin comprimirse por debajo de su contenido; título con `Limpiar` y `Combos`, barras fijas de combo y secuencia táctica para evitar saltos al colocar/quitar cartas, y cuadrícula `mobile-play-grid` de 3 columnas con `align-items: start; grid-auto-rows: auto` en vertical o 1 fila horizontal de 5/6 en móvil apaisado `<= 1024px && <= 520px`), y `Tu Plantilla`. En móvil vertical (`< 768px` y alto `> 520px`), `Tu Plantilla` (`flex-none`) adopta la altura exacta de su cabecera, una barra táctil de 5 filtros por posición (`Todos / POR / DEF / MED / DEL` o `All / GK / DEF / MID / FWD` en `{es, en}`, `40–42 px` de alto) y una **sola fila horizontal** de cartas completas (`flex-row`, `snap-x snap-mandatory`, `touch-pan-x`, ancho `128 px` `< 380px` / `140 px` `>= 380px` para dejar asomar media carta al borde derecho con degradado dinámico `showSquadRightFade` y contador `X/Y`) sin recortes por abajo; las cartas elegidas permanecen atenuadas (`opacity-65`) con marca `✓` y siguen siendo tocables para retirarlas. En las casillas de jugada de móvil vertical, las casillas ocupadas (`.mobile-slot-occupied`, `height: auto; min-height: 64–68px`) muestran además hasta 2 mini chips (`>= 11 px`) con los dos primeros rasgos/etiquetas mientras las casillas vacías siguen siendo bajas (`.mobile-slot-empty`, `38–42 px`). Móvil apaisado (`<= 1024px && <= 520px` en cuadrícula `4/5×N` con `min-height: 35dvh` y casillas `44px`), Tablet (`768–1024px`, alto `> 520px` con cuadrícula vertical `3×N`, `min-height: 35dvh` y cartas completas en huecos) y PC (`>= 1025px`, abanico `fullCard`, 6 columnas y portería 3D) conservan intacto su diseño previo. Conserva el cajón flotante de revulsivos (`fixed inset-x-2 bottom-[58px]`, centrado a `420px` en tablet).
- **Orden visual de agotadas y transición FLIP en `Tu Plantilla` (`GameArena`):** `orderedSquad` (`useMemo` dependiente de `matchState.squad` y `exhaustedSignature`) coloca primero las cartas disponibles y al final las agotadas conservando el orden relativo de cada grupo. Es un orden estrictamente visual calculado al renderizar (nunca muta `RunState`, `MatchState.squad`, autoguardado ni motor) y solo cambia cuando varía el estado de agotada de alguna carta (tras resolver una ocasión y cerrar `ShotImpactOverlay`, o al activar Inyección/Suero/Último Aliento), nunca mientras el jugador selecciona cartas. Al cambiar `exhaustedSignature`, `Tu Plantilla` vuelve al inicio (`scrollTop = 0`, `scrollLeft = 0`) y anima las cartas mediante FLIP GPU-only (`transform` y `opacity`, respetando `prefers-reduced-motion`), manteniendo las agotadas atenuadas (`opacity-45`) y deshabilitadas.
- **Interacción en `GameArena` y `CardDetailSheet`:** tocar brevemente un cromo en `Tu Plantilla` lo coloca automáticamente en el siguiente hueco libre de la `Zona de Jugada` (o lo retira si ya estaba alineado). En móvil vertical (`< 768px` y alto `> 520px`), el deslizamiento horizontal (`> 8 px` de desplazamiento, `pointercancel` o inicio de `scroll` en `squadScrollRef`) cancela cualquier selección o pulsación larga para evitar toques accidentales al hacer scroll; mantener pulsado un cromo (~400 ms sin mover el dedo, tanto en la fila como en una casilla ocupada) o pulsar el pequeño botón `i` de su esquina superior derecha abre la hoja inferior `CardDetailSheet` (vía `createPortal`, textos en `{es, en}` y respeto estricto a `prefers-reduced-motion`) con la carta completa (rareza/edición, habilidad, estadísticas CAL/FIS/MEN, rasgo íntegro, rol posicional y todas las etiquetas con sus reglas), sin seleccionar ni retirar la carta ni alterar la jugada; se cierra tocando fuera, con el botón `X`, con `Escape` o deslizando la hoja hacia abajo (`translate3d`), e incluye un botón opcional «Quitar de la jugada» / «Remove from play» cuando el cromo está alineado. En móvil apaisado (`<= 520px`), arrastrar un cromo de `Tu Plantilla` a un hueco conserva la pulsación larga (~250 ms con movimiento ≤ 8 px). Dentro de la `Zona de Jugada`, el arrastre por puntero entre huecos ocupados reordena la secuencia táctica (`onSwapSelectedCards`). Al pulsar «¡DISPARAR A PUERTA!», los pasos y pausas de la secuencia de cartas, combos y multiplicadores (`BASE_CARD_STEP_MS = 175`, `BASE_COMBO_PRE_GAP_MS = 40`, `BASE_NO_COMBO_GAP_MS = 75`, `BASE_COMBO_DURATION_MS = 350`, `BASE_PERK_STEP_MS = 190`, `BASE_POST_COMBO_PAUSE_MS = 140`) se escalan desde una constante central `COMBO_PACE = 1.2` (+20 %, manteniendo `1.0` bajo `prefers-reduced-motion: reduce)`), alineando destellos y efectos de audio (`playCardStepFx`, `playComboFlashFx`). En móvil y tablet vertical (`< 1025px`) se ejecuta sin cámara (conservando `window.scrollTo({ top: 0, behavior: 'smooth' })` + `200 ms` solo si hubiera scroll de página, o salto instantáneo con `prefers-reduced-motion`). En PC y tablet horizontal (`>= 1025px`), guarda el `window.scrollY` inicial y calcula dinámicamente los objetivos desde el DOM (`computeGoalTargetY` y `computeCombosTargetY`, reajustándose ante cambios de tamaño de ventana y scroll manual previo): con `prefers-reduced-motion: reduce` salta directamente a la portería sin cámara ni ritmo ampliado; en modo normal ejecuta mediante `requestAnimationFrame` y curva `easeInOutCubic` dos movimientos suaves seguidos —(a) subida hacia la zona de combos, secuencia táctica y marcador `[PEGADA] × [MULT] = [PELIGRO]` (`PC_CAMERA_TO_COMBOS_MS = 500 ms`), permaneciendo fija (`cameraHoldEndMs`, mínimo `PC_CAMERA_HOLD_COMBOS_MS = 220 ms` escalado por `COMBO_PACE`) mientras se completan TODAS las cartas, combos y talentos desde `PC_CAMERA_CARDS_START_MS = 500 ms` más una pequeña pausa final (`postComboPauseMs`), y (b) subida hasta `OpponentGoal` (`PC_CAMERA_TO_GOAL_MS = 600 ms`) justo al concluir la última animación—, saltando directamente a la portería e impacto si el jugador toca, hace clic o pulsa una tecla durante la secuencia; al cerrar `ShotImpactOverlay` y continuar el partido (`IN_MATCH`), devuelve suavemente la vista (`PC_CAMERA_RETURN_MS = 500 ms`, o salto directo con `prefers-reduced-motion`, cancelable si el usuario interactúa) a la posición guardada acotada al alto actual. Tras el impacto (`ShotPhase = 'impact'`), el controlador espera `320 ms` (`impactOverlayReady`) para que concluya la animación del balón y del portero (`300 ms`) antes de mostrar `ShotImpactOverlay`, y proyecta los destellos de gol (`isGolImpact`) mediante `createPortal(..., document.body)` fuera del contenedor `.gpu-layer`.
- **Componentes compactos y metadatos de carta (`OpponentGoal`, `CollectibleCard`, `PerksMedalRack`):** `OpponentGoal` (`compact`) oculta la portería 3D en `< pc` (`hidden pc:block`), admite `hideGoalScene` e `idPrefix` para reutilizarse sin duplicar cálculos ni IDs SVG en `GoldenGoalOverlay`, y en móvil `< 768px` (y apaisado `<= 520px`) compacta nombre + aura elemental en una sola línea (con padding/banner reducidos bajo `max-height: 700px` como `360×640`, ocultando umbrales redundantes en apaisado), ocultando el escudo duplicado junto a la barra de defensa (`hidden md:flex`). Antes de disparar (`effectiveBarPreview === null`), el peligrómetro de `OpponentGoal` evalúa `resolveDuel` con la Barra Rival sin ruido (`e = 0`) en los extremos `[-∞, +∞]` para derivar directamente del motor los umbrales mínimo y máximo sin duplicar constantes ni revelar `e`, clasificando el Peligro estimado de la cadena en tres zonas explícitas —«Fallo» (por debajo del mínimo posible), «En el alambre» (franja rayada del ±10 % donde el duelo decide, con marca central nominal) y «Gol seguro» (supera/alcanza el máximo posible)— reflejadas en la insignia superior, la barra GPU (`scaleX`) y una línea compacta de umbrales bajo el medidor pensada para `360×640` y `390×844` sin alterar el diseño de tablet ni PC. `PitchCollectibleCard` (`compact`) distingue `compactLayout="slot"` (que en móvil vertical `< 768px` muestra `slotMiniCard` ampliado vía `showSlotChips` con posición, `#orden`, `REM`/`F9`, nombre corto, los 2 primeros rasgos/etiquetas en mini chips `>= 11 px` usando `abbreviateTrait` y `filteredTags`, y `CAL`/`FIS` reservando la esquina del icono `i` con `reserveInfoCorner`; en móvil apaisado mantiene la variante mini sin chips y en tablet mantiene `compactCard`) de `compactLayout="squad"` (diseño completo unificado en `Tu Plantilla` y tablet): cabecera con posición y código de nacionalidad a su derecha (ej. `"DEF  FRA"`) con `min-w-0` y ajuste de espacio `< 380px` junto a la insignia (`#orden` / `REM` / `F9` / `AGOT` / `✓ 1º`), etiqueta de variante (`getCardDisplayMeta`: oculta `"Normal"` y filtra arquetipos duplicados cuando coinciden con la variante como `"Canterano"`), `"I. Apellido"` sin recortes (`break-words`), etiquetas independientes (chips) para arquetipos y rasgo en `CardMetaLine` con `flex-wrap` + `break-words` a ~10px de fuente con sus nombres completos y contraste adaptado a superficie clara, seleccionada (`isDarkSurface`), Maldita (`isMaldito`: púrpura/cian de alto contraste) o bloqueada por Barro (`blockedByBossModifier`), altura completa adaptada al contenido dentro de la fila horizontal en móvil vertical y `items-stretch` / `grid-auto-rows: 1fr` en tablet/apaisado, y fila inferior `CAL` / `FIS`; en `fullCard` (Tienda, Álbum, Sobre, Simulador y Zona de Jugada PC), usa `@container` (`@[220px]`) para mostrar la abreviatura existente de posición + nacionalidad (`MED POR` / `MID POR`) cuando la tarjeta es estrecha (< 220 px, evitando recorte de `#orden`) y `pos · nombre completo` cuando hay ancho suficiente, junto a pie de edición con `flex-wrap` y textos `{es, en}` (`POSITION_LABELS_I18N`, `EDITION_META_I18N`); en la plantilla PC de `GameArena` y en `CardQueueInspector`, las cartas Malditas y seleccionadas reciben `isMaldito`/`isDarkSurface`/`blockedByBossModifier` y protección `min-w-0`/`truncate` en cabecera sin alterar las cartas normales. `PerksMedalRack` estructura el bloque con rejilla responsiva (`grid-cols-3` en móvil/consola `440px` hasta 3 huecos y `pc:grid-cols-3`/`4`/`5` aprovechando todo el ancho en escritorio) con nombres completos sin truncar y colores/marcos diferenciados por rareza.
- **Overlays de resultado y modales (`90dvh` / `92dvh`):** `PostMatchPanel` (`z-[45]`, delegando `POST_MATCH` de derrota a `DefeatScreen` con `max-h-[94dvh]` y `GAME_OVER` a `GameOverSummary` con `max-h-[92dvh]` + `scroll-smooth` sin desborde horizontal, metadatos UI de mejor jugada/base de perks/marcas previas por run en `roguefut_ui_run_meta_v1` y mejor marca en `roguefut_best_record_v1`, conservando la vista al abrir/cerrar `LeaderboardsModal` en `z-50`), `CompactPerksBar` (`z-[60]`), `PerksMedalRack` (`z-[60]`), `GoldenGoalOverlay` (`z-[65]`), `GoldenGoalCelebration` (`z-[70]`), `ShotImpactOverlay` (`z-[70]`) y `DailyVerificationModal` (`z-[70]`) se montan vía `createPortal(..., document.body)` con `fixed inset-0` centrado por `flex` y padding `.overlay-safe-padding` (`env(safe-area-inset-*)` junto a `viewport-fit=cover` en `index.html`), fondo semitransparente y tarjeta acotada a `max-h-[90dvh] overflow-y-auto overflow-x-hidden` sin márgenes, `translate` ni `top` fijos que la desplacen, escapando del stacking context de `<header>` (`z-10`) y del bloque contenedor `.gpu-layer` de `GameArena`. `GoldenGoalOverlay` usa únicamente animaciones GPU (`transform`/`opacity`, respetando `prefers-reduced-motion`), dispara `playGoldenGoalIntroFx` respetando `soundEnabled`, solo cierra al pulsar `CONTINUAR` mediante estado local de UI (`acknowledgedExtraTimeSeed` en `App.tsx`) y no altera el motor ni consume recursos de la run. En `CompactPerksBar` y `PerksMedalRack`, el detalle del talento se cierra con botón (`X` / `Cerrar`), tocando fuera o con `Escape`, resetea `inspectedIdx` si cambian los talentos o `locked`, y restaura `document.body.style.overflow` y `paddingRight` al cerrar y al desmontar sin desplazar el layout. El resto de modales (`AlbumModal`, `ComboPlaybookModal`, `LeaderboardsModal`, `SettingsModal`, `DailyChallengeModal`, `SlotMachinePackModal` y modales de `MisterShop`) acotan su altura a `92dvh` con scroll interno y protección contra desborde horizontal (`overflow-x-hidden`, `min-w-0`, `flex-wrap`).

### Renderizado del estadio (temas del rival)

`rivalThemes.ts` resuelve un **arquetipo elemental** (FIRE, LIGHTNING, MUD, GOLD, OCEAN, WALL) a partir del nombre del rival, el modificador del jefe y el `archetypeHint` generado proceduralmente. El arquetipo determina:
- Colores de portería, red, foco, fondo de arena
- Patrón de camiseta (stripes, sash, halves, hoops, armored)
- Gradiente del peligrómetro (Barra Rival)

---

## 14. Audio Generativo

```
src/utils/audio.ts
```

Sin archivos de audio externos. Todo el sonido se genera programáticamente con **Web Audio API**:

- **Osciladores:** `triangle`, `sine`, `sawtooth`, `square` con rampas exponenciales de frecuencia y ganancia.
- **Ruido de multitud:** Buffer PCM generado con LCG determinista (cero `Math.random`) + filtro bandpass.
- Efectos: tap de cromo, flash de combo, shift de perk, kick de disparo, resultado de duelo (gol/palo/parada), victoria, apertura de sobre (slot machine), corazón roto.

---

## 15. Decisiones Técnicas Clave

### ¿Por qué Mulberry32 y no `Math.random`?

`Math.random` no es reproducible entre sesiones ni controlable. Mulberry32 es un PRNG de 32 bits con alta calidad estadística, compacto e implementable puramente en JS, que permite reproducir cualquier partida a partir de su semilla.

### ¿Por qué 5 streams RNG aislados?

Para garantizar que las decisiones del jugador en un dominio (ej. tienda) no afecten al RNG de los duelos o del dado de GolesRival. Cada stream avanza de forma completamente independiente. Los tests verifican la aislación (200 extracciones en 4 streams no alteran el 5º).

### ¿Por qué SHA-256 implementado en JS puro?

No depende de APIs asíncronas (`crypto.subtle.digest` es Promise), no requiere bundler especial y es ejecutable en cualquier contexto (Node, browser, worker). La implementación es FIPS 180-4 y se verifica contra vectores estándar.

### ¿Por qué el estado es completamente inmutable?

Facilita la verificación por replay: dado la misma semilla y la misma lista de acciones, el motor siempre produce el mismo estado final. También simplifica el debugging (cada acción produce un snapshot nuevo).

### ¿Por qué el backend es híbrido (Supabase + respaldo local)?

El motor del juego es 100% determinista en cliente, y la persistencia de perfiles y rankings utiliza `SupabaseBackend` cuando existe cliente configurado (sesión anónima al primer uso + vinculación opcional con Google para hacer permanente la cuenta conservando sus runs), manteniendo `LocalStorageBackend` como respaldo transparente si la URL/clave están vacías o hay fallos de red. En producción, la validación `verifyRun` debe replicarse en servidor (p. ej. Edge Function) antes de aceptar runs.

### Formaciones y su impacto mecánico

| Formación | Mecánica especial |
|-----------|------------------|
| 4-4-2 | Ninguna (equilibrada) |
| 5-3-2 | +1 carta máx en ataque con DEF + L automático +1 si ≥3 DEF en XI |
| 4-3-3 | +15 fichas por DEL en la cadena |
| 3-5-2 | +0.20 mult por MED en la cadena |

### Divisiones y progresión

| División (interna) | Nombre | Partidos | Jefe |
|-------------------|--------|----------|------|
| 1 | Liga del Barro | 3 | Barro F.C. (BARRO_FISICO_60) |
| 2 | Copa de Cemento | 4 | Club de los Petrodólares (PETRODOLARES_MIN_X2) |
| 3 | Superliga de Plata | 4 | Equipo del Régimen (REGIMEN_PENALTIES_2) |
| 4 | Olimpo Continental | 4 | Galácticos Continentales (GALACTICOS_LAST_CHANCE_25) |
| 5+ | Modo Infinito Élite | 4 | Rotación cíclica de 4 modificadores |

---

## 16. Cómo Ejecutar el Proyecto

### Requisitos

- **Node.js** ≥ 20
- **npm** ≥ 10

### Instalación

```bash
cd d:\RogueFut\RogueFut
npm install
```

### Desarrollo (con HMR)

```bash
npm run dev
# → http://localhost:3000
```

> En entornos de AI Studio, HMR se desactiva automáticamente vía la variable de entorno `DISABLE_HMR=true` para evitar parpadeos durante ediciones del agente.

### Build de producción

```bash
npm run build
# Output en dist/
```

El plugin `copy-unbundled-src-assets` en `vite.config.ts` copia automáticamente `src/assets/` a `dist/src/assets/` para mantener URLs root-relative válidas en producción.

### Preview de producción

```bash
npm run preview
```

### Verificación de tipos TypeScript

```bash
npm run lint
# Equivale a: tsc --noEmit
```

### Variables de entorno

```bash
cp .env.example .env
# Editar GEMINI_API_KEY y APP_URL si se usa integración con Gemini API
```

### Tests unitarios en cliente

Los tests del motor se ejecutan **dentro del propio navegador** desde la UI. Abre el juego, navega al componente `UnitTestsConsole` y ejecuta la suite de ~15 tests que cubre RNG, talentos, cola circular, fórmulas, duelos, combos, tienda y verificación.

---

> _Arquitectura actualizada el 2026-11-22 (cartas unificadas en `CollectibleCard` y `GameArena`: nacionalidad de 3 letras reubicada en la cabecera junto a la posición como "POS  NAT" [ej. "DEF  FRA"], arquetipos y rasgo mostrados como chips independientes con `flex-wrap` y texto de 10 px sin `line-clamp`, sin `text-overflow: ellipsis` ni truncados, altura de cartas `height: auto` con alineación uniforme por fila mediante `items-stretch` / `grid-auto-rows: 1fr`, plantilla a 2 columnas en pantallas estrechas `< 360px` y 3 columnas desde `360px`, idéntico componente para plantilla y huecos de ocasión, sin scroll de página a 360×640 y 390×844; motor de partidos y fórmulas intactos)._
