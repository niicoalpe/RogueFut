# RogueFut

![RogueFut Banner](./public/og-image.png)

**Juega en vivo:** [https://roguefut.pages.dev/](https://roguefut.pages.dev/)

**RogueFut** es una PWA roguelike *deck-builder* de fútbol 100% determinista. Gestiona una plantilla de 11 cromos coleccionables, combina **Talentos** tácticos por arquetipo, supera **4 divisiones** (más **Modo Infinito**) y compite en el **Reto Diario** con verificación anti-trampa autoritativa en servidor.

---

## Aspectos técnicos destacados

- **Motor de juego 100% determinista (`src/core/`):** lógica de negocio completamente desacoplada de React. Utiliza un PRNG **Mulberry32** con hash **FNV-1a / Murmur3** dividido en **5 streams aislados** (`partido`, `duelo`, `tienda`, `sobres`, `cosmetico`) con soporte de *snapshots* serializables para autoguardado y *replay* exacto.
- **Anti-cheat autoritativo en servidor (`supabase/functions/`):** Edge Functions en **Deno** (`verify-career-run` y `verify-daily-run`) que ejecutan un *replay* determinista *headless* del motor compartido, leen el cuerpo HTTP en *streaming* con límite real de bytes y validan el resultado con hash **SHA-256** antes de persistir puntuaciones.
- **Backend seguro en PostgreSQL / Supabase (`supabase/`):** escrituras encapsuladas en RPCs `SECURITY DEFINER`, bloqueo de `INSERT` directo desde cliente, serialización contra condiciones de carrera mediante `pg_advisory_xact_lock`, cálculo de rachas UTC (*gaps-and-islands*) y estadísticas comunitarias agregadas con umbral mínimo de privacidad (30 partidas verificadas).
- **Balanceo basado en datos (`scripts/simulate-mutators.ts` y `src/core/archetypeBalanceSim.ts`):** suite de simulación automática con bots especializados por arquetipo (*Tiki-Taka*, *Contragolpe*, *Muro*, *Estrellas* y *Azar*) para calibrar economía, formaciones, mutadores diarios y tasas de victoria por división.
- **Audio y música generativa (`src/utils/music.ts`, `src/utils/audio.ts`):** sintetizador procedural con **Web Audio API** (cero archivos MP3), *lookahead scheduler*, *ducking* dinámico con filtro paso bajo durante los disparos y escalas musicales adaptadas al arquetipo del rival.
- **PWA *offline-first* y rendimiento UI:** soporte completo de instalación (`manifest.webmanifest` + Workbox con aviso de actualización), internacionalización (**ES / EN**), animaciones restringidas a propiedades de compositor GPU (`transform` / `opacity`) y soporte de `prefers-reduced-motion`.

---

## Stack tecnológico

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Motion, Lucide React
- **Backend & Auth:** Supabase (PostgreSQL, Row Level Security, RPCs PL/pgSQL, Auth anónima + Google, Edge Functions en Deno)
- **PWA & Audio:** `vite-plugin-pwa` (Workbox), Web Audio API
- **Despliegue:** Cloudflare Pages

---

## Modos de juego y mecánicas

- **Vida única (muerte súbita):** cada temporada se juega a un único intento; una derrota termina la *run*.
- **4 Divisiones + Modo Infinito:** progresa por `Liga del Barro`, `Copa de Cemento`, `Superliga de Plata` y `Olimpo Continental` enfrentándote a jefes con modificadores propios, y continúa en el **Modo Infinito Élite** con escalado progresivo.
- **Duelos tácticos:** 4 ocasiones por partido (más Gol de Oro en caso de empate) combinando cadenas de cromos, combos de pizarra, orden táctico, ediciones especiales (*Foil*, *Holográfico*, *Canterano*, *Maldito*), Talentos y revulsivos.
- **Reto Diario UTC:** semilla global diaria (`DAILY-YYYY-MM-DD`), un único intento diario con mutador especial, racha de días consecutivos, estadísticas de comunidad y resumen compartible.
- **Adaptación multidispositivo:** diseño responsivo para PC, tablet en horizontal (con aviso de giro si se coloca en vertical) y móvil en vertical y horizontal dentro de `100dvh` sin scroll de página.

---

## Instalación y desarrollo local

Requisitos: **Node.js >= 20** y **npm >= 10**.

```bash
npm install
npm run dev
```

La aplicación arrancará en `http://localhost:3000`.

### Scripts disponibles

- `npm run dev` — servidor de desarrollo en el puerto `3000`.
- `npm run lint` — comprobación de tipos TypeScript (`tsc --noEmit`).
- `npm run build` — compilación de producción en `dist/`.
- `npm run preview` — vista previa local del build de producción.
- `npm run sim:mutators` — ejecuta la simulación de balanceo de mutadores diarios con bots.
- `npm run build:verify-fn` — genera el bundle compartido del verificador determinista para las Supabase Edge Functions.

Además, el juego incluye una consola interactiva de tests unitarios (`UnitTestsConsole`) accesible desde el menú de **Ajustes**.

### Configurar Supabase (opcional)

Si las variables de entorno no están definidas o no hay conexión, el juego funciona en modo local mediante `localStorage`.

```bash
cp .env.example .env
```

Rellena `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, aplica `supabase/schema.sql` (y las migraciones de `supabase/`) en tu proyecto y despliega las Edge Functions `verify-daily-run` y `verify-career-run`.

---

## Versionado de reglas (`RULES_VERSION`)

`RULES_VERSION` (`src/core/verification.ts`) identifica la versión vigente de las reglas de juego (`2.9.0`, con `CONTENT_VERSION = '1.0.0'`). Cuando un cambio altera el balance o las mecánicas principales, se incrementa esta versión para separar temporadas en los rankings e invalidar autoguardados y *replays* incompatibles.

---

## Documentación adicional

- [ARCHITECTURE.md](./ARCHITECTURE.md) — diseño detallado del motor, fórmulas, RNG, backend y componentes.
- [CHANGELOG.md](./CHANGELOG.md) — historial de versiones e hitos del proyecto.
