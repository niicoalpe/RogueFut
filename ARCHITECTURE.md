# ARCHITECTURE.md — RogueFut Arcade (Reglas v2.9.0)

> **Deterministic football roguelike deck-builder** — juego de fútbol con cromos coleccionables, talentos, tienda del míster y sistema de verificación anti-trampa.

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
9. [Sistema de Talentos](#9-sistema-de-talentos)
10. [Tienda del Míster (Shop)](#10-tienda-del-míster-shop)
11. [Reto Diario](#11-reto-diario)
12. [Verificación Anti-Trampa](#12-verificación-anti-trampa)
13. [Capa de Presentación (React)](#13-capa-de-presentación-react)
14. [Audio Generativo](#14-audio-generativo)
15. [Decisiones Técnicas Clave](#15-decisiones-técnicas-clave)
16. [Cómo Ejecutar el Proyecto](#16-cómo-ejecutar-el-proyecto)

---

## 1. Visión General

RogueFut es un juego de navegador donde el jugador gestiona un equipo de 11 cromos (cards) a lo largo de una **run** roguelike a **vida única (muerte súbita)** dividida en 4 divisiones (+ Modo Infinito). En cada partido hay 4 ocasiones de gol; el jugador selecciona una cadena de 2–5 cromos, aplica talentos, y el motor calcula el **Peligro** (chips × mult) para determinar si es Gol, Palo o Parada contra la **Barra Rival**.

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
| PWA / Offline | `vite-plugin-pwa` (Workbox `generateSW`, `registerType: 'prompt'`) | 2.0 |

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
├── .env.example                # Variables de entorno (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)
├── supabase/
│   ├── schema.sql                       # Esquema PostgreSQL (profiles, runs, RPCs service_role submit_daily_run_verified y submit_career_run_verified, trigger de sincronización de perfil, índices únicos de ranking, RLS y GRANT)
│   ├── migrate_career_unique_best_run.sql # Migración manual (preview SELECT, limpieza de duplicados, índice único CAREER)
│   ├── migrate_daily_server_verification.sql # Migración manual: get_server_utc_now, columnas rules/catalog/mutator, índice único DAILY, REVOKE INSERT en runs y RPC submit_daily_run_verified (solo service_role)
│   └── functions/
│       ├── _shared/                     # Utilidades compartidas de Edge Functions (http.ts con límite real de bytes en streaming + core-verifier.bundle.js generado con build:verify-fn)
│       ├── verify-daily-run/            # Edge Function (Deno) que verifica y registra runs DAILY (index.ts + deno.json; excluida de tsconfig)
│       └── verify-career-run/           # Edge Function (Deno) que verifica y registra runs CAREER Nivel 1 (index.ts + deno.json; excluida de tsconfig)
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
    │   ├── perkDiscovery.ts    # Registro persistente versionado de talentos descubiertos (localStorage)
    │   └── data/
    │       └── perksData.ts    # Catálogo completo de 44 Talentos (21C + 17R + 6L) y tabla PERK_BALANCE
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
        ├── audio.ts            # Motor de audio procedural (Web Audio API)
        └── device.ts           # Detección de puntero, tablet >=600px (3.4f) y móvil horizontal (<600px)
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
    H[daily.ts\nReto Diario · Mutadores por Ganchos] --> C
    H --> D
    H --> G
    H --> E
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
| `daily.ts` | Reto Diario: catálogo de `Mutator` por ganchos puros (`DAILY_MUTATORS`), RNG por `(partido, ocasión)` (`createMutatorRngStream`), selección por fecha UTC, lockout en `localStorage` |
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
- **Starter perk seed:** `${runSeed}-STARTER-PERK` (stream `'tienda'`, aislado de los partidos y de la tienda posterior)
- **Match seed:** `${runSeed}-D${division}-P${matchNumber}-R${retryCount}` (`retryCount` queda fijado a `0` por compatibilidad con el autoguardado y la verificación)
- **Mutator RNG (`createMutatorRngStream`):** `deriveStreamSeed(\`${seed}::MUTATOR::${scope}::D${division}::M${matchNumber}::C${chanceNumber}\`, 'partido')` — las tiradas de un mutador dependen únicamente de `(partido, ocasión)` y nunca del orden de consumo de los streams principales.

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
- **Orden con `FIEBRE_DE_GOLES` y mutadores:** `createMatchState` ejecuta el gancho `onMatchOutcome` (`phase: 'KICKOFF'`) **después** de `rollGolesRival` (sumando `+1` con tope `4` en `FIEBRE_DE_GOLES`, resultando en `2–3` goles para jefes de División 2+) y antes del descuento de Maletín.
- **Ganchos de cálculo en `calculateChance`:** cuando hay un `Mutator` activo con `modificarPeligro`, se invoca en dos fases puras: `PRE_PERKS` (antes de evaluar talentos, usado por `CESPED_RAPIDO`, `FIEBRE_DE_GOLES` y `ESTADIO_CALDERA`) y `POST_PERKS` (tras talentos, revulsivo y soft-cap); sin mutador activo no altera ninguna fórmula base.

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
    A([Nueva Partida / Reto Diario]) --> B[PRE_MATCH\nFormación · Talentos · Rival]
    B --> C[IN_MATCH\n4 Ocasiones regulares]
    C --> D{¿Resultado?}
    D -- Victoria --> E[POST_MATCH\nRecompensas]
    D -- Empate tras 4 --> F[EXTRA_TIME\n5ª Ocasión Gol de Oro]
    F --> G{¿Resultado?}
    G -- GOL --> E
    G -- Fallo --> I[GAME_OVER]
    D -- Derrota --> I
    E --> J{¿Jefe de División?}
    J -- Sí --> K[PROMOTED\nDesbloqueo de hueco Talento]
    J -- No --> L[SHOP\nTienda del Míster]
    K --> L
    L --> B
```

### Fases de RunState

| Fase | Descripción |
|------|-------------|
| `PRE_MATCH` | Configuración táctica: formación, orden de cromos, talentos |
| `IN_MATCH` | Partido activo: selección de cadena, aplicación de revulsivos, duelos |
| `POST_MATCH` | Resumen de recompensas: monedas base + ventaja goles + interés |
| `PROMOTED` | División superada: nuevo hueco de talento desbloqueado |
| `SHOP` | Tienda: compra/venta de cromos, talentos, sobres, mejora de cromos |
| `GAME_OVER` | Run terminada (derrota por muerte súbita) |

### Cola Circular de 11 Cromos

En `IN_MATCH`, los cromos se consumen de una **cola circular de 11 posiciones**. Cada ocasión automática extrae L cromos (L ∈ {2,3,4} con distribución 30/45/25%) avanzando el cursor, que vuelve al índice 0 al llegar al final. En el modo **Ataque Libre** (Activo), el jugador elige manualmente de 2 a 5 cromos.

Los cromos **agotados** tras participar no pueden volver a usarse hasta que se recuperen con:
- **Inyección Milagrosa** (talento): revive hasta 2 cromos (1 uso/partido)
- **Suero Fisiológico** (talento): revive 1 cromo (1 uso/partido)
- **Último Aliento**: recuperación de emergencia cuando quedan 0 disponibles

---

## 9. Sistema de Talentos

```
src/core/data/perksData.ts
```

**56 talentos** (modelados internamente como `Perk`) organizados en 3 raridades:

| Rareza | Count | Precio compra | Precio venta |
|--------|-------|--------------|-------------|
| COMÚN | 24 | 6 MON | 3 MON |
| RARA | 22 | 9 MON | 4 MON |
| LEGENDARIA | 10 | 14 MON | 7 MON |

### Tipos de operación, arquetipos y escalado (`PERK_BALANCE`)

```typescript
type PerkOperation = '+fichas' | '+mult' | 'x_mult' | 'rival_barra_pct'
type BuildArchetype = 'TIKI_TAKA' | 'CONTRAGOLPE' | 'MURO' | 'ESTRELLAS' | 'FLEX'
```

Los talentos se evalúan **de izquierda a derecha** (orden importa: `+mult` antes de `x_mult` maximiza el multiplicador). Cada nueva run (Carrera o Reto Diario, `RULES_VERSION = '2.3.0'`) arranca en la fase `STARTER_PICK` con `perks: []` y ofrece exactamente **3 Talentos** de rareza `COMUN` o `RARA` pertenecientes a 3 arquetipos distintos mediante el stream aislado `${runSeed}-STARTER-PERK` (`generateStarterPerkChoices`). Al elegir uno (`ELEGIR_PERK_INICIAL` / `chooseStarterPerk`), se equipa en el primer hueco de `run.perks`, se registra en `perkDiscovery` y la run avanza a `PRE_MATCH` del primer partido (`verifyRun` exige una elección válida de las 3 ofrecidas antes de iniciar el partido 1). El jugador adquiere más talentos en La Tienda del Míster y puede reordenarlos libremente en `PRE_MATCH` y durante el partido.

Cada `Perk` admite `archetype?: BuildArchetype`, `scalingStacks?: number` (estado de instancia dentro de `run.perks`; vender el talento descarta sus stacks) e `i18n?: { es, en }` consultado mediante `getLocalizedPerkText(perk, lang)` en la interfaz. Todos los valores numéricos de los talentos escalables y de Tanda 3 viven centralizados en `PERK_BALANCE` (`perksData.ts`); los escalables se leen mediante `getScaledPerkValue(perk, totalRunGoals)`. `evaluatePerksLeftToRight` recibe el total de goles de la run (`run.totalGoalsScored + matchState.golesUsuario`) y los stacks **solo** se incrementan al resolver el duelo real (`resolvePendingDuel` / `runResolveDuel`) o al confirmar la acción correspondiente en tienda (nunca en vista previa).

### Descubrimiento en el Álbum del Míster (`perkDiscovery.ts`)

Los talentos equipados o usados en cualquier run (Carrera o Reto Diario) quedan desbloqueados permanentemente en `localStorage` bajo la clave `roguefut_discovered_perks_v1` (con campo `version: 1` y migración defensiva). Abandonar una run o comenzar otra conserva el álbum; únicamente «Borrar Datos Guardados» en Ajustes limpia el registro. En `AlbumModal`, los talentos no descubiertos muestran su silueta oscura con `⛓️🔒` y el título `??? (Sin descubrir)`, y la cabecera muestra una barra de progreso dinámica `X/N (Y%)` calculada sobre `PERK_CATALOG.length`.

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
| `RONDO_ETERNO_PARED_CONTROL` | Rondo Eterno (`TIKI_TAKA`) | Empieza en +10 PEGADA y suma +12 PEGADA permanente cada vez que se activa Pared Rápida o Control Total |
| `CAZAGOLES_CONTRA_GOALS_MULT` | Cazagoles de Contra (`CONTRAGOLPE`) | +0.12 Mult por cada gol marcado en esta run |
| `FORTIN_INEXPUGNABLE_2DEF_WIN` | Fortín Inexpugnable (`MURO`) | Empieza en +15 PEGADA y suma +12 PEGADA permanente al ganar un partido habiendo usado ≥2 DEF en alguna jugada |
| `CLAUSULA_RESCISION_SHOP_MULT` | Cláusula de Rescisión (`ESTRELLAS`) | +0.08 Mult permanente cada vez que fichas, entrenas o mejoras a Foil un cromo en la tienda |
| `METRONOMO_CENTRO_4CARDS_2MED_MULT` | Metrónomo del Centro (`TIKI_TAKA`) | +0.75 Mult si la cadena tiene ≥4 cartas y ≥2 MED |
| `CAJA_B_MASIA_WIN_COINS` | Caja B de la Masía (`TIKI_TAKA`) | +4 MON extra al ganar un partido habiendo activado Pared Rápida o Control Total |
| `CEREBRO_TOTAL_5CARDS_3MED_XMULT` | Cerebro Total (`TIKI_TAKA`, Legendaria) | ×1.80 Mult si la cadena tiene 5 cartas y ≥3 MED |
| `BALON_LARGO_FAST_CHIPS` | Balón en Largo (`CONTRAGOLPE`) | +35 PEGADA en cadenas de 2–3 cartas sin MED o con salto directo DEF → DEL |
| `ZANCADA_SUPERSONICA_DEL_FIS75_MULT` | Zancada Supersónica (`CONTRAGOLPE`) | +0.80 Mult en cadenas de ≤3 cartas rematadas por DEL con Físico ≥75 |
| `CONTRAGOLPE_QUIRURGICO_FAST_XMULT` | Contragolpe Quirúrgico (`CONTRAGOLPE`, Legendaria) | ×1.70 Mult en cadenas rápidas de 2–3 cartas |
| `DOBLE_CERROJO_DEFPOR_CHIPS` | Doble Cerrojo (`MURO`) | +16 PEGADA por cada DEF o POR en la cadena |
| `HORMIGON_ARMADO_RIVAL_PCT` | Hormigón Armado (`MURO`) | −16% Barra Rival en todas las ocasiones |
| `BUS_DOS_PISOS_3DEFPOR_XMULT` | Bus de Dos Pisos (`MURO`, Legendaria) | ×1.75 Mult si la cadena incluye ≥3 DEF/POR |
| `OJEADOR_ELITE_RARE_DISCOUNT` | Ojeador de Élite (`ESTRELLAS`) | Rebaja 2 MON el fichaje de cromos Raros o Legendarios en la tienda |
| `EGO_GALACTICO_SHORT_STAR_MULT` | Ego Galáctico (`ESTRELLAS`) | +0.85 Mult en cadenas de ≤2 cartas con al menos 1 cromo Raro, Legendario o Foil |
| `TRIDENTE_GALACTICO_3STARS_XMULT` | Tridente Galáctico (`ESTRELLAS`, Legendaria) | ×1.80 Mult en cadenas exactas de 3 cartas si todas son Raras/Legendarias o Foil |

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
| Cromo RARO | 7 MON (−2 MON con *Ojeador de Élite*) |
| Cromo LEGENDARIO | 11 MON (−2 MON con *Ojeador de Élite*) |
| 2 Talentos simultáneos (distintos entre sí y sin duplicar equipados, `offerId` único; sorteo en 2 pasos por rareza en stream `'tienda'`: D1 70% COMÚN / 30% RARA / 0% LEGENDARIA, D2+ 60% COMÚN / 30% RARA / 10% LEGENDARIA, con fallback determinista a la rareza disponible más cercana) | 6 / 9 / 14 MON |
| Sobre Booster (3 cromos) | 5 MON |
| Refresco de tienda | 2 MON + 1 MON por refresco adicional |
| Reposición Revulsivo | 3 MON |
| Entrenamiento (Calidad < 35: +X Calidad) | 5 / 8 MON |

### Regla de sustitución por misma posición

Al fichar un jugador (en el mercado de cromos o al elegir un cromo de un sobre), solo puede intercambiarse por un jugador de la plantilla que ocupe su **misma posición** (`POR`, `DEF`, `MED` o `DEL`). Si no existe ningún jugador en esa posición dentro del once titular, se muestra un aviso explicativo y la compra/elección queda bloqueada.

### Recompensas por saltar tienda

El jugador solo puede saltar la tienda si **no ha comprado nada** en ella (ni cromos, ni talento, ni sobre, ni entrenamiento, ni reposición de revulsivo; este bloqueo se mantiene aunque refresque la tienda):
- **Sobre Gratis** (3 cromos, gratis)
- **+8 MON** directos
- **Mejora FOIL** (convierte 1 cromo del XI a edición FOIL, +20 fichas base)

Si ya se ha realizado alguna compra en la tienda actual, el botón **Saltar Tienda** deja de ofrecerse y la acción `SALTAR_TIENDA` no otorga recompensa ni avanza fase.

### Sistema de intereses

Recompensa post-partido: `baseCoins(4) + goalAdvantage + floor(coins/5) + bossBonus + perkBonusCoins` (máximo +5 de interés; *Caja B de la Masía* añade +4 MON si se activó Pared Rápida o Control Total durante la victoria), incentivando el ahorro.

---

## 11. Reto Diario

```
src/core/daily.ts
src/services/dailyStreak.ts
src/components/DailyMutatorBanner.tsx
src/components/DailyStreakBadge.tsx
src/components/DailyCommunityStatsCard.tsx
src/components/ManagerProfileModal.tsx
supabase/migrate_daily_community_stats.sql
supabase/migrate_public_manager_profile.sql
```

- **Semilla y fecha autoritativa:** semilla fija `DAILY-YYYY-MM-DD` (UTC), idéntica para todos los jugadores ese día. Para rankings y envíos en `SupabaseBackend`, la fecha UTC se obtiene del servidor (cabecera HTTP `Date` / RPC opcional `get_server_utc_now`); en modo simulado local (`LocalStorageBackend`), se usa la fecha del dispositivo.
- **Calendario determinista y versionado de catálogo (`CATALOG_VERSION = 2`):**
  - Fecha de origen fija: `DAILY_EPOCH_UTC = '2026-01-01'`.
  - Selección diaria mediante `selectDailyMutatorForDate`: calcula `(díasDesdeFechaFija(fechaUTC) % N)` sobre la lista ordenada fija de la era activa en `DAILY_CATALOG_ERAS`.
  - **Era v1 (`effectiveFromUtc: '2026-01-01'`, `version: 1`):** mantiene intactos los 5 modificadores clásicos (`DIA_DEL_BARRO`, `FIEBRE_DE_GOLES`, `BOLSILLOS_LLENOS`, `CESPED_RAPIDO`, `ESTADIO_CALDERA`) para proteger el historial hasta el `2026-11-29` UTC inclusive.
  - **Era v2 (`effectiveFromUtc: '2026-11-30'`, `version: 2`):** activa los **9 mutadores** en lista ordenada fija intercalando clásicos y nuevos duros (`DIA_DEL_BARRO`, `CATENACCIO_EXTREMO`, `FIEBRE_DE_GOLES`, `BANCARROTA_TOTAL`, `BOLSILLOS_LLENOS`, `MUERTE_SUBITA_EXTREMA`, `CESPED_RAPIDO`, `BALON_DE_PLOMO`, `ESTADIO_CALDERA`) para evitar varios mutadores duros seguidos.
  - Cada ampliación del catálogo añade una nueva entrada en `DAILY_CATALOG_ERAS` con su `effectiveFromUtc` (fecha de corte) y nueva versión, garantizando que las fechas pasadas sigan resolviendo exactamente el mismo mutador.
- **1 sola vida y 1 intento único por fecha UTC:** muerte súbita compartida con Carrera y un único intento por fecha UTC (sin ventana móvil de 24 h: jugar a las 23:55 UTC permite jugar el siguiente reto a las 00:05 UTC). El bloqueo se persiste en `localStorage` (`roguefut_daily_lockout_v1` vía `loadDailyLockoutRecord` / `saveDailyLockoutRecord` / `isDailyAttemptLockedForDate`) y se desbloquea automáticamente al cruzar las `00:00 UTC`.
- **Racha diaria y hitos cosméticos (`DAILY_STREAK_MILESTONES = [3, 7, 14, 30]`):**
  - Lógica **100% pura** en `src/core/daily.ts` (`resolveEffectiveDailyStreak`, `advanceDailyStreakOnStart`, `getUtcDateDayDiff`, `DAILY_STREAK_I18N` `{ es, en }`) sin uso de `window` ni `localStorage`: cuenta fechas UTC consecutivas en las que el jugador inicia el reto diario (gane o pierda) y vuelve a `0` si se salta al menos un día UTC completo.
  - Persistencia en `localStorage` fuera del core (`src/services/dailyStreak.ts`, clave `roguefut_daily_streak_v1` vía `loadDailyStreakState`, `saveDailyStreakState`, `recordDailyChallengeStarted`, `clearDailyStreakState`).
  - Presentación (`DailyStreakBadge`): icono `🔥` en la cabecera de `MainMenu` y en la pantalla de fin de run (`GameOverSummary` vía `PostMatchPanel`), con mensaje corto diferenciado cuando la racha crece y visualización cosmética de hitos (sin moneda meta ni efectos sobre el partido).
- **Interfaz y localización (`LocalizedText` `{ es, en }`):**
  - `DailyMutatorBadge`: insignia ominosa con el nombre del mutador activo (menú principal, cabecera diaria, prepartido y modal).
  - `DailyDispatchCard` («El Despacho del Día» / «The Daily Dispatch»): recorte de prensa canalla con el titular (`titularPrensa`) y la regla activa en `DailyChallengeModal` (`variant="full"`) y `PreMatchStrategy` (`variant="compact"`).
  - Cuenta atrás en vivo en `MainMenu` (y en el estado bloqueado de `DailyChallengeModal`) hasta las `00:00 UTC`, mostrando el tiempo restante (`HH:MM:SS`) y la hora local equivalente (`formatNextUtcMidnightInLocalTime`).
- **Sistema de Mutadores por ganchos (`Mutator` en `src/core/daily.ts` y `src/core/types.ts`):**
  - Cada mutador define `{ id, titulo, titularPrensa, descripcion }` con textos `{ es, en }`, opciones iniciales opcionales (`startingCoins`, `transformCard`) y 6 ganchos opcionales de lógica **100% pura** (sin `window`, `localStorage` ni `Math.random`, usando `createMutatorRngStream`):
    - `filtrarCartas` (`engine.ts`): cartas prohibidas/obligatorias, límites de cadena (`minCards`/`maxCards`) y validación de orden.
    - `modificarOcasiones` (`engine.ts`): altera `chancesRegularTotal` en `createMatchState`.
    - `modificarPeligro` (`formulas.ts`): sobrescritura encadenable de `fichas`, `mult` y `peligro`, más delta aditivo `rivalBarraPct` en fases `'PRE_PERKS'` y `'POST_PERKS'`.
    - `reglasTienda` (`shop.ts` y `run.ts`): tienda cerrada (`closed`, que además hace que `proceedAfterPostMatch` y `enterShopAfterPromotion` salten automáticamente la fase `SHOP` directo a `PRE_MATCH` sin recompensa por saltar), multiplicador/delta de precios, límites de ofertas y bloqueos (`disablePack`, `disableReroll`, `disableTraining`, `disableRevulsivos`, `disableSkipRewards`).
    - `onMatchOutcome` (`engine.ts` y `run.ts`): efectos en `'KICKOFF'` (goles iniciales del rival, multiplicador de Barra Rival) y `'FULL_TIME'` (goles anulados, cambio de `status` o `coinsDelta`).
    - `onChanceResolved` (`engine.ts`): efectos tras cada ocasión (`overrideOutcome` para limitar/alterar el resultado del duelo actualizando goles y Prima por Gol, `coinsDelta`, `exhaustCardIds`, `reviveCardIds`, `golesUsuarioDelta`, `golesRivalDelta` y `destroyCardIds` protegido con sustitución automática para mantener siempre 11 cromos en plantilla).
  - **Los 5 mutadores clásicos (activos desde `2026-01-01` UTC en v1 y v2)** viven en `DAILY_MUTATORS` dentro de `src/core/daily.ts`, conservando `DAILY_MODIFIER_TEXTS`, `getDailyModifierTexts` y `getDailyModifierTextsByTitle` sin incluir textos localizados en el hash de verificación ni en el servidor:

| Modificador (`id`) | Descripción ES (`DAILY_MODIFIER_TEXTS`) |
|------------|--------|
| Día del Barro (`DIA_DEL_BARRO`) | Tus cromos ganan +15 Físico y pierden 10 Calidad. |
| Fiebre de Goles (`FIEBRE_DE_GOLES`) | El rival marca 1 gol más en cada partido, pero todas tus jugadas tienen ×1,3 de Mult. |
| Bolsillos Llenos (`BOLSILLOS_LLENOS`) | Empiezas con 10 monedas (4 más de lo normal), pero la Barra Rival sube un 15 %. |
| Césped Rápido (`CESPED_RAPIDO`) | Todas tus jugadas ganan +25 de Pegada base, pero la Barra Rival sube un 15 %. |
| Estadio Caldera (`ESTADIO_CALDERA`) | Todas tus jugadas suman +0,35 de Mult y +10 de Mentalidad, pero tus cromos pierden 10 Físico. |

  - **Los 4 nuevos mutadores oficiales (activos en el calendario v2 desde `2026-11-30` UTC; también forzables desde el selector de depuración de `UnitTestsConsole` en Ajustes vía `createDailyRun(dateKey, forcedModifierId)`):**

| Modificador (`id`) | Gancho(s) | Regla ES |
|------------|-----------|----------|
| Catenaccio Extremo (`CATENACCIO_EXTREMO`) | `transformCard`, `filtrarCartas`, `modificarPeligro` | Toda la plantilla (`MED` y `DEL` incluidos) baja a jugar como `DEF`/`POR`; cada `DEF` en la cadena suma `+0,20` Mult (`PRE_PERKS`) y `filtrarCartas` exige solo `DEF`/`POR`. |
| Bancarrota Total (`BANCARROTA_TOTAL`) | `reglasTienda` | Tienda cerrada (`closed: true, disableSkipRewards: true`); se salta automáticamente sin recompensa y se juega con el 11 inicial. |
| Muerte Súbita Extrema (`MUERTE_SUBITA_EXTREMA`) | `modificarOcasiones`, `onMatchOutcome` | Solo 2 ocasiones regulares por partido en vez de 4 y tope de `golesRival <= 2` en `KICKOFF` (prórroga normal en empate tras 2, sin alterar Barra Rival). |
| Balón de Plomo (`BALON_DE_PLOMO`) | `transformCard`, `onChanceResolved` | La Pegada (`calidad`) de todas las cartas se reduce a la mitad y solo acaba en `GOL` si el multiplicador total es ≥ ×2,0 (si no, como máximo `PALO`). |

- Al finalizar, se ejecuta verificación automática y se muestra el resultado con hash SHA-256.
- **Estadísticas agregadas de comunidad al terminar el Reto Diario (`DailyCommunityStatsCard` + `get_daily_community_stats`):**
  - En Supabase (`supabase/migrate_daily_community_stats.sql`, aplicación manual), la RPC `SECURITY DEFINER` `public.get_daily_community_stats(p_daily_date)` devuelve **únicamente datos agregados** de runs `DAILY` verificadas (`verified_hash IS NOT NULL`) para la fecha UTC del reto: total de partidas verificadas, % que alcanzó al menos el primer Jefe (Partido 3) y el Jefe Final (Partido 15), y distribución por partido de eliminación (`1..15`, `16+`), sin abrir permisos `SELECT` ni exponer filas individuales de `public.runs`.
  - En `GameOverSummary` (`PostMatchPanel`) y también en `DailyChallengeModal` cuando el intento de hoy ya consta como completado, si hay **≥ 30** partidas verificadas ese día se muestra un gráfico de barras con la distribución y el partido donde acabó la run del jugador resaltado; si hay **< 30** partidas verificadas o en modo simulado local (`LocalStorageBackend` → `source: 'local_simulated'`), se omiten los datos comunitarios y se muestran solo las estadísticas personales (mejor resultado y racha en `{ es, en }`).
- **Perfil Público de Mánager (`ManagerProfileModal` + `get_public_manager_profile`):**
  - En Supabase (`supabase/migrate_public_manager_profile.sql`, aplicación manual), la RPC `STABLE SECURITY DEFINER` `public.get_public_manager_profile(p_user_id)` devuelve en `jsonb` únicamente agregados públicos (`user_id`, `manager_name`, `country` desde `profiles` con fallback a `runs`, resumen de Carrera, resumen de Reto Diario verificada con racha actual/histórica calculada sobre fechas `daily_date` UTC consecutivas e historial breve de los últimos 5 retos diarios), sin abrir políticas RLS ni devolver email ni `verified_hash`.
  - En `LocalStorageBackend`, `getPublicManagerProfile(userId)` agrega el perfil del usuario actual desde sus runs locales y `dailyStreak.ts` (y de rivales simulados del ranking si procede).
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
  | { tipo: 'ELEGIR_PERK_INICIAL'; perkId: string }
  | { tipo: 'ELEGIR_FORMACION_INICIAL'; formacion: FormationId }
  | { tipo: 'INICIAR_PARTIDO' }
  | { tipo: 'EJECUTAR_ATAQUE'; indiceAtaque; cardIds; revulsivoSlot }
  | { tipo: 'AVANZAR_POST_PARTIDO' }
  | { tipo: 'COMPRAR_CROMO_TIENDA'; offerId; replaceSquadIndex }
  | { tipo: 'COMPRAR_PERK_TIENDA'; offerId; replaceSlotIndex }
  | ... // 21 tipos en total; todos los índices numéricos se validan con Number.isInteger
```

### Hash criptográfico

```
digestInput = JSON.stringify({ versionContenido, versionReglas, semilla, esRetoDiario, valida, decisiones, resumenVerificado })
hashCriptografico = SHA-256(digestInput)   // implementación FIPS 180-4 pura en JS
```

### Envío automático al servicio de backend (`backend.ts`)

Al finalizar una run (`phase === 'GAME_OVER'` en Carrera o Reto Diario, o `phase === 'PROMOTED'` con `division >= 4` al superar temporada continental/infinita), `App.tsx` ejecuta `verifyRun` de forma pura y, **únicamente si `valida === true`**, construye el payload `{ userId, managerName, country, mode: 'DAILY' | 'CAREER', divisionReached, matchesWon, totalScore, verifiedHash, timestamp, dailyReplay | careerReplay }` mediante `buildSubmittedRunFromState` y lo envía a `backend.submitRun(...)`.

- **Carrera (`CAREER`, rankings `MUNDIAL` y `NACIONAL`):** solo cuenta y se guarda **una única mejor run por jugador** según el orden `(divisionReached DESC, totalScore DESC, matchesWon DESC, antigüedad ASC)` (en caso de empate exacto conserva la más antigua; runs previas a `SUDDEN_DEATH_SEASON_START_MS` quedan sustituidas por runs de la temporada actual). El cliente **ya no invoca** la RPC directa `submit_career_run` (revocada a `authenticated`/`anon`): `SupabaseBackend.submitRun` envía `careerReplay` (semilla `RUN-*`, `versionContenido`, `versionReglas` y `decisiones`) a la Edge Function `verify-career-run`, que valida la run con `verifyCareerRunServer` y persiste mediante `public.submit_career_run_verified(...)` (solo `service_role`, con `verified_hash NOT NULL`), respaldada por el índice único parcial `runs_unique_career_per_user_idx (user_id) WHERE mode = 'CAREER'`. `LocalStorageBackend` mantiene el modo offline de la PWA validando con la misma `verifyCareerRunServer` cuando se adjunta `careerReplay` y aplicando exactamente la misma regla de sustitución y deduplicación; `SubmitRunResult` (`status: 'NEW_PERSONAL_BEST' | 'NOT_PERSONAL_BEST' | 'CAREER_REJECTED'`, `isPersonalBest`, `message`) refleja el resultado.
- **Reto Diario (`DAILY`):** mantiene una única run por jugador y día UTC mediante `runs_unique_daily_per_user_day_idx`. El cliente **ya no inserta** runs DAILY: `SupabaseBackend.submitRun` envía `dailyReplay` (semilla, `versionContenido`, `versionReglas`, `versionCatalogo`, `modificadorId` declarado y `decisiones`) a la Edge Function `verify-daily-run` (ver «Verificación en servidor del Reto Diario»). Si se rechaza, `SubmitRunResult.status = 'DAILY_REJECTED'` con `errorCode` (p. ej. `DAILY_DATE_EXPIRED`), que `GameOverSummary` muestra como aviso. `LocalStorageBackend` valida en local con la misma `verifyDailyRunServer` usando el reloj del dispositivo.
- **Posición exacta y participantes:** `getRankings` cuenta jugadores únicos (`totalParticipants`) y, cuando la marca del jugador queda fuera del bloque `limit` devuelto, calcula su posición exacta contando cuántos jugadores distintos tienen una mejor run estrictamente superior (`+ 1`) por ámbito (`DAILY`, `MUNDIAL`, `NACIONAL` filtrado por `countryCode`). Si falta configuración o falla la red, `LocalStorageBackend` aporta respaldo local marcando la respuesta con `isOfflineFallback: true`.

### Verificación en servidor del Reto Diario y Modo Carrera

Ambas Edge Functions (`supabase/functions/verify-daily-run/index.ts` y `supabase/functions/verify-career-run/index.ts`) comparten el bundle generado `supabase/functions/_shared/core-verifier.bundle.js` (`npm run build:verify-fn`) y `supabase/functions/_shared/http.ts`, que lee el cuerpo HTTP en streaming aplicando un **límite real de bytes** (`MAX_BODY_BYTES = 2_000_000`, independiente de la cabecera `Content-Length`).

1. **Reto Diario (`verifyDailyRunServer(payload, serverNow)` en `src/core/verification.ts`):**
   - **Fecha, mutador y catálogo derivados solo de la hora del servidor (UTC):** `resolveDailyContextForServerDate(serverNow)` (`daily.ts`) usa `DAILY_CATALOG_ERAS`/`selectDailyMutatorForDate`. El mutador que declare el cliente (`modificadorId`) nunca se usa para jugar; si difiere del derivado => `MUTATOR_MISMATCH`.
   - **Rechazo estricto por fecha:** la semilla debe ser exactamente `DAILY-<fecha UTC del servidor>`. Fecha anterior => `DAILY_DATE_EXPIRED` (p. ej. run terminada tras las 00:00 UTC); posterior => `DAILY_DATE_INVALID`; semilla no diaria => `DAILY_SEED_INVALID`.
   - **Versiones:** `versionReglas === RULES_VERSION` (`'2.9.0'`, si no `RULES_VERSION_MISMATCH`), `versionContenido === CONTENT_VERSION` y `versionCatalogo === era.version` de la fecha del servidor, si no `CATALOG_VERSION_MISMATCH`.
   - **Replay determinista:** reutiliza `verifyRun` con `createDailyRun(semilla)` (ganchos del mutador, RNG aislado por `createMutatorRngStream` y log de acciones con validación `Number.isInteger` en índices) y comprueba `faseFinal === 'GAME_OVER'` y coincidencia de `finalRunState.dailyChallenge`. Log vacío => `DECISIONS_MISSING`; más de `DAILY_SERVER_MAX_DECISIONS` => `DECISIONS_TOO_MANY`; fallo del replay o resumen manipulado => `REPLAY_INVALID`.
   - **Persistencia:** lee `manager_name` y `country` desde `public.profiles` e inserta vía `submit_daily_run_verified(..., p_daily_date)` (solo `service_role`) con el mismo `dateKey` validado.

2. **Modo Carrera — Nivel 1 (`verifyCareerRunServer(payload)` en `src/core/verification.ts`):**
   - **Semilla y versiones:** valida el formato de semilla de Carrera (`^RUN-[A-Za-z0-9_-]{4,64}$`, rechazando `DAILY-*` => `CAREER_SEED_INVALID`), `versionReglas === RULES_VERSION` (`'2.9.0'`), `versionContenido === CONTENT_VERSION`, y longitud de `decisiones` (`1..CAREER_SERVER_MAX_DECISIONS`). La generación de semillas en cliente se mantiene para preservar el modo offline de la PWA (sin Nivel 2 de semillas en servidor).
   - **Replay determinista y fase final:** rejuega con `verifyRun({ esRetoDiario: false })` y exige `faseFinal === 'GAME_OVER'` o `faseFinal === 'PROMOTED'` con `division >= 4` (título continental / Modo Infinito).
   - **Persistencia:** calcula `division_reached`, `matches_won`, `total_score` y `verified_hash` exclusivamente desde el replay del servidor, lee `manager_name` y `country` desde `public.profiles` y persiste mediante `submit_career_run_verified` (solo `service_role`, con `verified_hash NOT NULL` y `rules_version NOT NULL`).

3. **Permisos y sincronización de identidad (`supabase/schema.sql`):**
   - `public.runs` no concede `INSERT`, `UPDATE` ni `DELETE` a `authenticated` ni `anon` (se conserva el `SELECT` público para rankings).
   - `public.profiles` restringe `UPDATE` únicamente a las columnas `(manager_name, country)` para `authenticated` (`created_at` no es modificable por el cliente).
   - Los cambios en `profiles.manager_name` o `profiles.country` se propagan automáticamente a `public.runs` mediante el trigger `AFTER UPDATE OF manager_name, country ON public.profiles` (`profiles_sync_runs_identity_trg` / `sync_profile_identity_to_runs()` `SECURITY DEFINER`).
   - **Compatibilidad Deno:** el camino de verificación en `src/core/` no toca `localStorage`/`window`; `supabase/functions/**` está excluido de `tsconfig.json`.

> **Nota de seguridad:** `verifyRun` en el cliente es solo prevalidación. Tanto para `DAILY` (`verify-daily-run`) como para `CAREER` (`verify-career-run`), la decisión final y el cálculo de puntuaciones autoritativos se ejecutan en servidor.

Versión del contenido (`CONTENT_VERSION = '1.0.0'`) y versión de reglas (`RULES_VERSION = '2.9.0'`) garantizan que replays y autoguardados (`src/core/autosave.ts`) de versiones o reglas distintas se detecten e invaliden.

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
| `MainMenu` | MENU | Portada arcade (`100dvh` en móvil vertical `< 768px` y en móvil horizontal `lado corto < 600 px`; a partir de `>= 1024px` (`lg:` / `.pc-menu-lock`) grid de 3 columnas `clamp(224px,22vw,370px) minmax(310px,430px) clamp(224px,22vw,370px)`). En móvil horizontal (`useMobileLandscape`, `667×375..932×430`) reorganiza en 2 columnas sin scroll dentro de `100dvh` con `env(safe-area-inset-left/right)`: izquierda con escudo `RogueFutCrest`, título ROGUEFUT y subtítulo; derecha con Continuar/Reiniciar o Nueva Carrera, Reto Diario compacto y Rankings, más barra inferior Álbum/Perfil/Audio/Ajustes en una fila (`>= 40 px` altura táctil, tipografía `>= 11 px`). En `>= 1024px` mantiene intactas las 3 columnas (`Tu carrera`, `Colección del Míster`, abanico 3D y `Top del Reto Diario` con filas clicables hacia `ManagerProfileModal`) y animaciones GPU pausadas si la pestaña está oculta. |
| `StarterPerkPicker` | STARTER_PICK | Selección inicial de 1 de 3 Talentos (`Elige tu estilo de inicio` / `Choose your starting style` en `{es, en}`) con arquetipo, rareza, icono (`PerkIllustration`) y descripción completa; 3 columnas sin scroll de página en PC y móvil horizontal, y apilado compacto adaptable a móvil vertical (`360×640` y `390×844`). |
| `PreMatchStrategy` | PRE_MATCH | En móvil vertical (`< 768px`) mantiene 3 zonas elásticas con Jugar Partido y Álbum a 56 px (sin mini-campo). En móvil horizontal (`useMobileLandscape`) adapta en 2 columnas dentro de `100dvh` sin scroll de página: izquierda con Rival + 3 tarjetas + modificador de Jefe + `PerksMedalRack` (`scroll` interno si hace falta); derecha con selector `2×2` de formaciones con scroll interno y barra fija inferior (`Álbum` + `Jugar Partido` `>= 42 px`). En tablet vertical (`md:`, consola `440px`) conserva su layout previo. En PC y tablet horizontal (`pc:`, `>= 1024px`) incorpora entre la ficha del rival y el selector de «Formación Táctica» la pizarra `TacticalPitchBoard` con mini-campo horizontal SVG/CSS y los 11 nodos reales de `squad` (posición con color POR/DEF/MED/DEL, apellido corto y `CAL`) reubicados al instante según la formación (`4-4-2`, `5-3-2`, `4-3-3`, `3-5-2`) dentro de `100dvh` sin scroll de página. |
| `CompactPerksBar` | Siempre (cabecera `< 768px` y móvil horizontal) | Talentos compactos interactivos en la barra superior (`variant="chip"` en móvil vertical o ranuras `w-10 h-10` táctiles en móvil horizontal, texto `>= 11 px`, bordes por rareza, animación GPU al equipar, bonificación escalable en tooltip/inspector e inspector con insignia de arquetipo/reordenación/venta `>= 40 px` en `{es, en}`) |
| `PerksMedalRack` | PRE_MATCH / IN_MATCH (`>= 768px`) / SHOP | Medallero de `Talentos` (`TALENTS_I18N` `{es, en}`): cabecera con `TalentPowerIcon`, píldora `0/3`, rejilla responsiva de huecos, insignia de bonificación acumulada (`PerkScalingBadge`) en Talentos escalables y modal de inspección (con `PerkArchetypeBadge` y valor escalado actual)/reordenamiento/venta (en `mland:` asegura textos `>= 11 px` y controles `>= 40 px`, conservando intactas las vistas vertical, tablet y PC) |
| `GameArena` | IN_MATCH | Toque en plantilla para alinear, pulsación larga (~400 ms) o botón `i` para abrir `CardDetailSheet`, arrastre entre huecos para reordenar, peligrómetro sincronizado con `calculateChance`, foco suave 3.4b/3.4i (`COMBO_PACE = 1.2`) y FLIP de agotadas (`orderedSquad`). En móvil vertical (`< 768px` vertical) conserva la fila horizontal inferior intacta. En **móvil horizontal (`useMobileLandscape`)** organiza el partido dentro de `100dvh` en 2 columnas (`58fr / 42fr`): izquierda con cabecera compacta en 1 línea (`resultado`, `monedas`, `Talentos`, ajustes, inicio), `OpponentGoal` compacto con portería 3D (`>= 11 px`), casillas de jugada en una sola fila de 5 (`6` en `5-3-2`), cifras `PEGADA × MULT = PELIGRO` y botón `¡DISPARAR A PUERTA!` (`+ Revulsivo`) siempre visible (`>= 40 px`); derecha con `Tu Plantilla`, 5 chips de filtro arriba y rejilla 2-col de cartas completas con scroll vertical interno (conservando selección y ratio de scroll al rotar entre vertical y horizontal). En PC y tablet horizontal (`>= 1024px`) mantiene intacta la rejilla de 12 columnas. |
| `GoldenGoalOverlay` | IN_MATCH (`EXTRA_TIME`) | Pantalla intermedia de empate (`EMPATE`, sello `GOL DE ORO`, botón `CONTINUAR` `.tablet-touch-target` y `mland:min-h-[42px]`) acotada a `max-h-[90dvh]` con cuerpo scrollable y CTA fijo en móvil horizontal, más `GoldenGoalCelebration` |
| `PostMatchPanel` | POST_MATCH / PROMOTED / GAME_OVER | En móvil horizontal adapta el panel de victoria en 2 columnas (`43fr / 57fr`: estandarte dorado a la izquierda; desglose con scroll interno y CTA `ENTRAR A LA TIENDA DEL MÍSTER` fijo `>= 42 px` a la derecha) y ascenso (`PROMOTED`) con cuerpo scrollable + pie fijo, delegando derrota en `DefeatScreen` y resumen final en `GameOverSummary`. Textos `>= 11 px` en alturas reducidas (`[@media(max-height:700px)]:text-[11px]`). |
| `DefeatScreen` | POST_MATCH (`DERROTA`) | Secuencia de corazón partido, titular canalla y 4 contadores (`mland:grid-cols-4`), acotada a `max-h-[92dvh]` con cuerpo scrollable y botones de acción fijos al pie (`mland:min-h-[42px]`, textos `>= 11 px`) |
| `GameOverSummary` | GAME_OVER | Resumen final con `max-h-[92dvh]`, rejilla `mland:grid-cols-4` en móvil horizontal, textos `>= 11 px` y fila inferior fija con `NUEVA PARTIDA`, `Rankings` y `Volver al menú` (`mland:min-h-[42px]`) |
| `MisterShop` | SHOP | Muestra 2 cromos, **2 Talentos simultáneos** (`offerId` único, `getLocalizedPerkText`, `PerkArchetypeBadge`, `PerkScalingBadge` con bonificación actual e inspector con arquetipo/escalado y estados vendido/sin monedas), sobre de 3 cromos, revulsivos y entrenamiento (`+5 CAL`). Móvil vertical (`< 768px` vertical): 2 pestañas limpias arriba (`Mercado` con cromos 2-col, Talentos 2-col, Sobre Clásico y Revulsivos en filas compactas; `Entrenar (11)` con lista de los 11 jugadores, saldo y coste actual en `{es, en}`). Móvil horizontal (`useMobileLandscape`): cabecera en 1 línea (`Táctica`, `Refrescar`, `Saltar`, `Siguiente Partido` siempre visible `>= 40 px`) y cuerpo en 2 columnas con scroll interno independiente (izquierda: 2 cromos + 2 Talentos + `Sobre`; derecha: `Revulsivos` + `Entrenamiento (+5 CAL)`), textos `>= 11 px` y modales `Táctica`/`Saltar`/sustitución con `overlay-safe-padding`. Tablet vertical (`md:` consola) conserva pestañas; PC y tablet horizontal (`>= 1024px`): 3 columnas dentro de `100dvh` sin scroll de página, añadiendo bajo `Reponer Revulsivos` (columna izquierda) un bloque compacto de `Tus Talentos equipados` con `PerkArchetypeBadge`, `PerkScalingBadge` y acciones directas para inspeccionar, reordenar (`onMovePerk`) y vender (`onSellPerk`). |
| `AlbumModal` | Siempre | Álbum de cromos y talentos descubiertos con `PerkArchetypeBadge` en Talentos descubiertos, total dinámico `PERK_CATALOG.length`, filtros combinables por rareza (`Todos`, `Legendario`, `Raro`, `Común`) + interruptor `Solo desbloqueados` con contadores `desbloqueados/total` basados en `perkDiscovery.ts` y persistidos en `localStorage` (`roguefut_album_filters_v1`), fila única con scroll horizontal en móvil vertical (`max-h-[92dvh]`, `overlay-safe-padding`, rejilla `mland:grid-cols-2` en móvil horizontal, pestañas/filtros/cierre `>= 40 px` y textos `>= 11 px`) |
| `DailyChallengeModal` | Siempre | Info y arranque del Reto Diario; si el intento de hoy ya está completado, muestra debajo `DailyCommunityStatsCard` con los datos agregados de hoy y el partido final resaltado (`max-h-[92dvh]`, `overlay-safe-padding`, cabecera y pie de acción fijos `>= 40 px`, contenido scrollable y textos `>= 11 px`) |
| `DailyVerificationModal` | Siempre | Verificación SHA-256 de runs diarias (`max-h-[90dvh]`, `overlay-safe-padding`, cabecera y pie de acción fijos `>= 40 px`, rejilla `4` columnas en horizontal y textos `>= 11 px`) |
| `ComboPlaybookModal` | Siempre | Manual de combos futbolísticos (`max-h-[92dvh]`, `overlay-safe-padding`, rejilla `mland:grid-cols-2` con scroll interno y botón `Cerrar Pizarra` fijo `>= 42 px`) |
| `LeaderboardsModal` | Siempre | Clasificación con 3 pestañas y filas clicables hacia `ManagerProfileModal`, `overlay-safe-padding`, cabecera/pie fijo `«Tu posición»` compactos en `mland:`, botones `>= 40 px` y tipografía `>= 11 px` |
| `ManagerProfileModal` | Siempre | Perfil público compacto en `{ es, en }` del propio jugador o de cualquier mánager del ranking: cabecera (nombre, país, etiqueta `Tú`/`You`), resumen de Carrera, resumen de Reto Diario con racha 🔥 actual/máxima y últimos 5 retos diarios (`z-[60]`, `max-h-[92dvh]`, `overlay-safe-padding`, scroll interno sin desborde horizontal) |
| `UnitTestsConsole` | Debug / Tests | Consola de tests unitarios con filtros por categoría (`RNG`, `Talentos`, `Cola`, `Fórmulas`, `Partido`, `Rankings`) y simulación determinista de equilibrio |
| `RankingsModal` | Legado | Tipos `HallOfFameEntry` y modal previo |
| `SettingsModal` | Siempre | Perfil del míster, vinculación con Google, audio, selector de tutorial completo o por sección (`Ver tutorial`) y utilidades (`max-h-[92dvh]`, `overlay-safe-padding`, rejilla `mland:grid-cols-2` scrollable, botones `>= 40 px` y textos `>= 11 px`) |
| `SlotMachinePackModal` | SHOP / Pack activo | Apertura de sobre con rodillos compactados en `useMobileLandscape` (`172 px`), cabecera fija `>= 40 px`, `overlay-safe-padding`, rejilla 3 columnas con scroll interno y texto `>= 11 px` |
| `TutorialOverlay` + `TutorialWelcomeModal` | Contextual (Menú, Carrera, Talentos y Modales) | Sistema de tutorial guiado reutilizable (`createPortal`, `z-[90]`; bienvenida inicial `z-[85]`) impulsado por `useGuidedTutorial` / `useTutorial` (`src/tutorial/useTutorial.ts`) y pasos declarativos en `src/tutorial/steps.ts` (`data-tutorial="..."`, claves i18n `{es, en}` y posición preferida). Incluye guion de Carrera (`prematch`, `match`, `shop`) y mini-tutoriales por pantalla (`menu`, `talents`, `album`, `rankings`, `daily`, `settings`) con persistencia versionada en `localStorage` (`roguefut_tutorial_state_v2`, v2) y selector en `SettingsModal` para repetir todo o una sección. Destaca el objetivo con `getBoundingClientRect` + `box-shadow: 0 0 0 9999px rgba(0,0,0,.78)`, borde luminoso con pulso GPU-only (`transform` y `opacity`, respetando `prefers-reduced-motion`), recalcula en `resize`/`orientationchange`/`scroll` y evita solapar el foco en móvil (`360×640`, `390×844`), tablet (`820×1180`) y PC (`1366×768`). |

### Interacción de cromos y layout responsivo (`< 768px` móvil, `mland` móvil horizontal, `>= 1024px` PC y tablet horizontal)

- **Breakpoints y variante `mland` (`src/index.css`, `src/utils/device.ts`):**
  - `@theme --breakpoint-pc: 64rem` (`1024px`) separa la vista móvil/consola (`< 1024px`) del diseño panorámico de PC y tablet horizontal (`>= 1024px`).
  - `@custom-variant mland (@media (max-width: 1023px) and (max-height: 599px) and (orientation: landscape))` junto con `isMobileLandscapeViewport()` / `useMobileLandscape()` (`Math.min(innerWidth, innerHeight) < 600 && innerWidth > innerHeight`) aplican el diseño horizontal de teléfono (`667×375` a `932×430`) **sin** activar reglas de tablet ni alterar vertical/tablet/PC. En CSS, el uso explícito de `useMobileLandscape()` en `MainMenu`, `PreMatchStrategy`, `GameArena`, `MisterShop`, `OpponentGoal` y `SlotMachinePackModal` evita colisiones de especificidad con utilidades `sm:`/`md:` en anchos `667–932 px`.
- **Detección, orientación y PWA en Tablet vs Teléfono (`src/utils/device.ts`, `src/components/TabletPortraitOverlay.tsx`, `public/manifest.webmanifest`):**
  - Se considera tablet cualquier pantalla con lado corto `>= 600 px` CSS y puntero táctil (`pointer: coarse`); los teléfonos (`lado corto < 600 px`) quedan excluidos de `isTabletViewport()`, nunca disparan `TabletPortraitOverlay` en horizontal y conservan libertad de orientación (vertical u horizontal en cualquier momento).
  - La rotación en mitad del partido (`portrait ↔ landscape`) no desmonta el árbol React ni reinicia la run/selección y conserva el porcentaje de desplazamiento de `Tu Plantilla` mediante `layoutMode` y `lastScrollRatioRef` en `GameArena`.
  - Cuando una tablet entra en fullscreen o PWA instalada, `tryLockTabletLandscape()` intenta `screen.orientation.lock('landscape')` en `try/catch`; si está en vertical, `TabletPortraitOverlay` (`z-[9999]`, `100dvh`) pausa la interacción sin perder el estado.
  - En móvil horizontal, `App.tsx`, `MainMenu`, vistas de fase y todos los modales aplican `100dvh` (`90dvh`/`92dvh` en modales), `env(safe-area-inset-left/right)` (`overlay-safe-padding` y márgenes laterales de `<header>`/`<main>`), textos mínimos de `11 px` y objetivos táctiles mínimos de `40 px` (`44 px` `.tablet-touch-target` en tablet/PC). En tablet con diseño PC (`@media (pointer: coarse) and (min-width: 1024px)`), paneles laterales del menú quedan visibles sin `:hover` y las acciones usan `touch-action: manipulation`.
  - En ventanas de escritorio muy bajas (`@media (min-width: 1024px) and (max-height: 599px)`), `.pc-viewport-lock`, `.pc-menu-lock`, `.pc-main-lock`, `.pc-screen-lock` y `.pc-scroll-pane-fallback` restauran altura automática y scroll vertical de página como último recurso.
- **Cabecera por resolución (`App.tsx`):** `ArcadeLogo` (compuesto por `RogueFutCrest` + wordmark `ROGUEFUT`) queda limpio en tablet (`>= 768px`) y PC (`hidden md:flex`). En móvil vertical (`< 768px`), `<header>` conserva su disposición en 2 filas (`~83 px`) con `CompactPerksBar`. En móvil horizontal (`isMobileLandscape`), `IN_MATCH` integra una barra compacta de 1 línea en la columna izquierda (`landscapeTopBar`: resultado `TÚ X - Y RIVAL`, monedas, `CompactPerksBar`, ajustes e inicio) y las pantallas fuera de partido usan una cabecera única compacta de `44 px` con safe-areas laterales. En PC y tablet horizontal (`>= 1024px`, `pc:`), se mantiene la cabecera panorámica de una fila con marcador integrado y `.tablet-touch-target`.
- **Consola arcade vertical en Tablet (`768–1023px`):** en `MainMenu` (`md:max-w-[440px] md:max-h-[820px]`) y en juego (`App.tsx`: `md:max-w-[440px] md:max-h-[840px]`) solo se aplica fuera de móvil horizontal (`!isMobileLandscape`), manteniendo centrado el marco vertical en tablets sin afectar a teléfonos apaisados.
- **Contenedor raíz `100dvh` (`App.tsx`):** hasta `1023px` (`< pc`), la aplicación queda acotada a `h-[100dvh] max-h-[100dvh] overflow-hidden` con `<main>` interno (`flex-1 min-h-0 overflow-hidden` en `isMobileLandscape` para obligar a que todo el scroll sea interno por panel, u `overflow-y-auto overflow-x-hidden` en móvil vertical), eliminando el scroll global de página en `360×640`, `390×844`, `667×375..932×430` y `820×1180`. A partir de `>= 1024px` (`pc:`), `.pc-viewport-lock` y `.pc-main-lock` mantienen el comportamiento panorámico existente.
- **Previa elástica (`PreMatchStrategy`):** en `< 768px` vertical distribuye en 3 zonas sin scroll de página (escudo, datos/talentos/2×2 formaciones y barra inferior de 56 px, ocultando la pizarra táctica); en móvil horizontal (`isMobileLandscape`) presenta Rival + datos + `PerksMedalRack` a la izquierda y cuadrícula `2×2` de formaciones con scroll interno + botones `Álbum`/`Jugar Partido` fijos a la derecha; en tablet consola (`md:`) conserva el selector de 4 columnas y `Tu Once`; en PC y tablet horizontal (`>= 1024px`, `pc:`) añade `TacticalPitchBoard` en el espacio central (`flex-1 min-h-0`) con los 11 jugadores reales distribuidos sobre el mini-campo horizontal según `4-4-2`, `5-3-2`, `4-3-3` o `3-5-2`.
- **Distribución en `GameArena` (`vertical` vs `landscape` vs `>= pc`):** en móvil y tablet vertical (`< 1024px` no apaisado) conserva intacta `.mobile-arena-stack` con `.mobile-shoot-bar` fija abajo y `Tu Plantilla` en fila horizontal con 5 filtros. En móvil horizontal (`isMobileLandscape`) pasa a rejilla de 2 columnas (`58fr / 42fr` dentro de `100dvh` sin scroll global), moviendo cabecera y disparo a la columna izquierda (casillas en fila única de 5/6 con `.mobile-slot-mini-view` y altura `42 px`) y `Tu Plantilla` con sus 5 chips de filtro arriba + rejilla 2-col de cartas completas con scroll vertical interno a la derecha. En PC y tablet horizontal (`>= 1024px`), conserva la rejilla de 12 columnas con `PerksMedalRack` superior.
- **Orden visual de agotadas y transición FLIP en `Tu Plantilla` (`GameArena`):** `orderedSquad` (`useMemo` dependiente de `matchState.squad` y `exhaustedSignature`) coloca primero las cartas disponibles y al final las agotadas conservando el orden relativo de cada grupo. Es un orden estrictamente visual calculado al renderizar (nunca muta `RunState`, `MatchState.squad`, autoguardado ni motor) y solo cambia cuando varía el estado de agotada de alguna carta (tras resolver una ocasión y cerrar `ShotImpactOverlay`, o al activar Inyección/Suero/Último Aliento), nunca mientras el jugador selecciona cartas. Al cambiar `exhaustedSignature`, `Tu Plantilla` vuelve al inicio (`scrollTop = 0`, `scrollLeft = 0`) y anima las cartas mediante FLIP GPU-only (`transform` y `opacity`, respetando `prefers-reduced-motion`), manteniendo las agotadas atenuadas (`opacity-45`) y deshabilitadas.
- **Interacción en `GameArena`, foco suave 3.4b/3.4i y `CardDetailSheet`:** tocar brevemente un cromo en `Tu Plantilla` lo coloca automáticamente en el siguiente hueco libre (o lo retira); mantener pulsado (~400 ms sin mover el dedo) o pulsar el botón `i` abre `CardDetailSheet` (`createPortal`, centrado en tablet/PC y móvil horizontal con `max-h-[92dvh]`, hoja inferior en móvil vertical). Tanto en móvil horizontal (`isMobileLandscape`) como en PC y tablet horizontal (`>= 1024px`) sin scroll de página (`100dvh`), el disparo reutiliza el **foco suave GPU (`.pc-focus-zone`, `.pc-focus-active` con `scale(1.032)` en PC o `scale(1.016)` en móvil horizontal, y `.pc-focus-dim` con `opacity: 0.65`, manteniendo el ritmo `COMBO_PACE = 1.2` y tiempos `PC_CAMERA_*` sobre multiplicadores y luego portería sin mover `window.scrollY`)**; solo en móvil vertical se omite la cámara y en ventanas PC `< 600 px` con scroll de página se recurre a `window.scrollTo`.
- **Componentes compactos y metadatos de carta (`OpponentGoal`, `CollectibleCard`, `PerksMedalRack`, `PerkBadges`):** `OpponentGoal` (`compact`) oculta la portería 3D en móvil vertical y tablet consola (`!isMobileLandscape && < pc`), pero la renderiza en móvil horizontal (`useMobileLandscape`) ajustada con `flex-1 min-h-[36px]` y texto `>= 11 px` para verse completa junto a Barra Rival durante el disparo sin mover la página; en `pc:` mantiene el escalado completo en el panel izquierdo. `PitchCollectibleCard` incorpora `@container` fino (`@[145px]`–`@[220px]`) y en móvil horizontal ajusta `mland:text-[11px]` y `mland:pr-7` para despejar el botón `i`. `PerkBadges.tsx` centraliza `PerkArchetypeBadge` (`Tiki-Taka`, `Contragolpe`, `Muro`, `Estrellas`, `Flex` en `{es, en}`), `PerkScalingBadge` y `getScaledPerkDisplayInfo` para mostrar arquetipo y bonificación acumulada (`+X PEG` / `+X.XX Mult`) en `StarterPerkPicker`, `PerksMedalRack`, `CompactPerksBar`, `MisterShop` y `AlbumModal` sin desbordes a `360×640`, `390×844` ni PC.
- **Overlays de resultado y modales (`90dvh` / `92dvh`):** `PostMatchPanel` (`z-[45]`), `DefeatScreen`, `GameOverSummary`, `CardDetailSheet`, `CompactPerksBar` (`z-[60]`), `PerksMedalRack` (`z-[60]`), `ManagerProfileModal` (`z-[60]`), `GoldenGoalOverlay` (`z-[65]`), `GoldenGoalCelebration` (`z-[70]`), `ShotImpactOverlay` (`z-[70]`), `DailyVerificationModal` (`z-[70]`), `AlbumModal`, `ComboPlaybookModal`, `LeaderboardsModal`, `SettingsModal`, `DailyChallengeModal`, `SlotMachinePackModal` y los modales de `MisterShop` se acotan a `90dvh`/`92dvh` con `.overlay-safe-padding`, cabeceras/pies de acción fijos (`>= 40 px`), zonas de contenido con scroll interno (`overflow-y-auto overflow-x-hidden`) y tipografía mínima de `11 px`.

### Renderizado del estadio (temas del rival)

`rivalThemes.ts` resuelve un **arquetipo elemental** (FIRE, LIGHTNING, MUD, GOLD, OCEAN, WALL) a partir del nombre del rival, el modificador del jefe y el `archetypeHint` generado proceduralmente. El arquetipo determina:
- Colores de portería, red, foco, fondo de arena
- Patrón de camiseta (stripes, sash, halves, hoops, armored)
- Gradiente del peligrómetro (Barra Rival)

---

## 14. Audio Generativo

```
src/utils/audio.ts   # Efectos de sonido (SFX) y AudioContext compartido
src/utils/music.ts   # Bucle de música de fondo generativa
```

Sin archivos de audio externos. Todo el sonido se genera programáticamente con **Web Audio API** compartiendo un único `AudioContext` y canales maestros independientes (`sfxMasterGain` y `musicMasterGain`):

- **Efectos (`audio.ts`):** Osciladores (`triangle`, `sine`, `sawtooth`, `square`) con rampas exponenciales y ruido de multitud/cristal mediante buffer PCM con LCG determinista (cero `Math.random`) y filtros bandpass/highpass. Incluye tap de cromo, flash de combo, cambio de talento, kick de disparo, resultado de duelo (gol/palo/parada), victoria, apertura de sobre (slot machine) y corazón roto.
- **Música de fondo (`music.ts`):** Secuenciador ligero de 16 pasos (bajo + arpegio + percusión sencilla de kick y hi-hat/rim con un único buffer de ruido LCG reutilizado por `AudioContext`), manteniendo pocos osciladores activos simultáneamente para móvil.
- **Temas musicales (`src/core/rivalThemes.ts`):** Cada arquetipo elemental define escala, tempo (BPM), timbres (`bassWave`, `arpWave`, `filterCutoffHz`) y patrones rítmico-melódicos propios, con variación determinista (hash FNV-1a del nombre) para que cada rival suene distinto; además, `MAIN_MENU_MUSIC_THEME` aporta una melodía más tranquila para el menú principal, tienda y selección inicial.
- **Ciclo de vida y ajustes:** La música solo arranca tras la primera interacción del usuario (política de autoplay móvil), realiza transiciones con fundido (`themeFadeGain`) al cambiar de pantalla o rival, se pausa automáticamente al ocultar la pestaña (`visibilitychange`) y dispone en `SettingsModal` de interruptores y controles de volumen separados para **Música** y **Efectos** persistidos en `localStorage`.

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
| 4-4-2 | +0.20 Mult en jugadas equilibradas (≥3 líneas distintas, ej. DEF+MED+DEL o POR+DEF+MED) |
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
# Editar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY si se conecta Supabase (si quedan vacías, usa localStorage)
```

### Tests unitarios en cliente

Los tests del motor se ejecutan **dentro del propio navegador** desde la UI. Abre el juego, navega al componente `UnitTestsConsole` y ejecuta la suite de ~15 tests que cubre RNG, talentos, cola circular, fórmulas, duelos, combos, tienda y verificación.

---

> _Arquitectura actualizada el 2026-11-28 (adaptación completa para teléfonos en orientación horizontal —lado corto `< 600 px`, `667×375` a `932×430`— mediante `@custom-variant mland` y `useMobileLandscape` en `src/utils/device.ts` sin interferir con móvil vertical, regla 3.4f de tablet ni PC: partido en 2 columnas `58fr / 42fr` con disparo + portería 3D + foco suave 3.4i sin scroll de página, menú principal en 2 columnas dentro de `100dvh`, previa/tienda/resumen/modales compactos con scroll interno, conservación de selección y scroll al rotar, `env(safe-area-inset-left/right)`, fuentes `>= 11 px` y objetivos táctiles `>= 40 px`; motor `src/core/*` y `src/services/*` intactos)._


## 17. Sistema de Idiomas (i18n)

Sistema de internacionalización **sin dependencias externas** ubicado en `src/i18n/`:

- **Diccionarios tipados (`src/i18n/es.ts`, `src/i18n/en.ts`):** `es` define las claves canónicas (`TranslationKey = keyof typeof es`) y `en` implementa `Record<TranslationKey, string>`, garantizando paridad estricta en tiempo de compilación (`tsc --noEmit`) e interpolación con `{variable}`.
- **Contexto y hooks (`src/i18n/I18nContext.tsx`):** `I18nProvider` (montado en `src/main.tsx`) gestiona el idioma activo (`'es' | 'en'`), sincroniza `document.documentElement.lang` y expone `useI18n()` y `useT()`.
- **Detección y persistencia (`src/i18n/format.ts`):** al arrancar, `detectInitialLanguage()` comprueba `localStorage` (`roguefut_lang_v1`); si no existe, inspecciona `navigator.languages[0]` / `navigator.language` (español si empieza por `"es"`, inglés en otro caso). El cambio manual desde `SettingsModal` (`Español` / `English`) persiste en `localStorage`.
- **Formateo y localización de dominio (`src/i18n/format.ts`):** `formatNumber`, `formatDate`, `formatUtcDateKey`, `formatTime` y `formatRegionName` usan `Intl.NumberFormat`, `Intl.DateTimeFormat` e `Intl.DisplayNames` con el locale activo (`es-ES` / `en-US`). Además, los helpers puros de capa UI (`formatOrdinal`, `localizeElementLabel`, `localizeRivalName`, `localizeRevulsivo`, `localizeSkipReward` y `localizeComboName`) traducen etiquetas del dominio (jefes, arquetipos elementales, revulsivos, recompensas de saltar tienda y combos) sin modificar `src/core/*` ni `RULES_VERSION`.
- **Estado de adopción (migración completa ES/EN):** todas las pantallas, modales, overlays y catálogos visibles están migrados a `useI18n()` / `translate()` con paridad estricta entre `es.ts` y `en.ts`, incluyendo `MainMenu`, `SettingsModal`, `PreMatchStrategy`, `OpponentGoal`, `GameArena`, `GoldenGoalOverlay`, `PostMatchPanel`, `MisterShop`, `PerksMedalRack`, `CompactPerksBar`, `CollectibleCard`, `CardDetailSheet`, `CardQueueInspector`, `AlbumModal`, `LeaderboardsModal`, `DailyChallengeModal`, `DailyMutatorBanner`, `DailyVerificationModal`, `TutorialWelcomeModal`, `TutorialOverlay`, `PwaUpdateBanner` y `ErrorBoundary`. La capa `src/services/backend.ts` expone códigos estructurados (`errorCode` / `GoogleLinkResultCode`) para que la UI traduzca los avisos de red, modo offline y Google Auth al idioma activo sin fugas de español en modo inglés.

---

## 18. PWA, Offline, ErrorBoundary y Metadatos de Lanzamiento

Configuración de publicación como aplicación web progresiva instalable (actualizado el 2026-12-05, sin tocar `src/core/*` ni `RULES_VERSION`):

- **Manifiesto e iconos (`public/manifest.webmanifest`, `public/pwa-*.png`, `public/apple-touch-icon.png`):** nombre `RogueFut`, `display: "standalone"`, `orientation: "portrait"`, `theme_color: "#0b3d22"`, `background_color: "#072916"`, iconos PNG `192×192`, `512×512`, variantes `maskable` (`192×192` y `512×512`), `apple-touch-icon.png` (`180×180`) y `favicon.svg` derivados del escudo vectorial oficial.
- **Service Worker (`vite.config.ts` con `vite-plugin-pwa` v2):** genera `dist/sw.js` con Workbox (`generateSW`, `registerType: 'prompt'`, `cleanupOutdatedCaches: true`, `navigateFallback: '/index.html'`), precacheando todos los estáticos de la app para jugar 100% sin conexión. Las llamadas a Supabase usan `NetworkOnly` para que perfiles/rankings/login degraden automáticamente a `LocalStorageBackend` sin errores; las fuentes de Google se cachean con `StaleWhileRevalidate` / `CacheFirst`.
- **Instalación (`src/utils/pwa.ts`, `SettingsModal.tsx`, `MainMenu.tsx`):** `usePwaInstall()` registra globalmente `beforeinstallprompt` y `appinstalled`, detecta modo `standalone` y Safari iOS. Muestra el botón «Instalar app» en Chrome/Android y una guía breve («Compartir > Añadir a pantalla de inicio») en Safari iOS, con todos los textos en `src/i18n/es.ts` y `src/i18n/en.ts`.
- **Aviso de actualización (`src/components/PwaUpdateBanner.tsx`):** usa `useRegisterSW` (`virtual:pwa-register/react`) y muestra un banner flotante discreto con el botón «Actualizar» cuando hay una nueva versión lista.
- **ErrorBoundary global (`src/components/ErrorBoundary.tsx`, `src/main.tsx`):** envuelve `I18nProvider` y `App` para evitar pantallas en blanco ante errores inesperados de renderizado, con mensaje localizado (ES/EN), detalles técnicos plegables y botón «Recargar».
- **Metadatos de lanzamiento (`index.html`, `public/og-image.png`):** título, descripción, favicons, meta tags iOS/Android PWA y etiquetas OpenGraph + Twitter Card (`summary_large_image` con `og-image.png` 1200×630).
