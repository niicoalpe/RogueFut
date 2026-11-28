# RogueFut

Roguelike deck-builder futbolístico 100% determinista en navegador. Gestiona un equipo de 11 cromos y **Talentos** tácticos, supera **4 divisiones** (más **Modo Infinito**) y compite en el **Reto Diario** con verificación anti-trampa.

## Regla central y modos de juego

- **Vida única (muerte súbita):** cada partida se juega a un único intento; una derrota termina la run.
- **Divisiones y Modo Infinito:** progresa por 4 divisiones con jefes y modificadores propios (`Liga del Barro`, `Copa de Cemento`, `Superliga de Plata`, `Olimpo Continental`) y continúa en el **Modo Infinito Élite** (división 5 en adelante) con rotación de modificadores y escalado progresivo.
- **Duelos deterministas:** en cada partido dispones de 4 ocasiones (más Gol de Oro si hay empate), combinando cadenas de 2 a 5 cromos, combos, secuencia táctica, Talentos y revulsivos contra la Barra Rival.
- **Reto Diario con verificación anti-trampa:** semilla global diaria UTC (`DAILY-YYYY-MM-DD`), un único intento por día con modificador especial y replay completo en modo headless verificado con hash SHA-256 (`verifyRun`).

## Cómo arrancarlo y comprobarlo

Requisitos: **Node.js >= 20** y **npm >= 10**.

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`. Scripts disponibles en `package.json`:

- `npm run dev` — servidor de desarrollo en el puerto `3000` (`vite --port=3000 --host=0.0.0.0`).
- `npm run lint` — comprobación de tipos TypeScript (`tsc --noEmit`).
- `npm run build` — compilación de producción en `dist/`.
- `npm run preview` — vista previa local del build de producción.

Además, el juego incluye una consola de tests unitarios (`UnitTestsConsole`) ejecutable desde la propia interfaz (en Ajustes).

### Configurar Supabase (opcional)

Copia `.env.example` a `.env` y rellena `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`:

```bash
cp .env.example .env
```

Si las variables quedan vacías o falla la red, el juego funciona en modo local mediante `localStorage`. Para habilitar perfiles y rankings en PostgreSQL, ejecuta `supabase/schema.sql` en tu proyecto de Supabase.

## Móvil, tablet e instalación como app

- **Móvil:** se juega tanto en **vertical** como en **horizontal** a pantalla completa (`100dvh`), conservando la selección y el progreso si rotas el teléfono en mitad de un partido.
- **Tablet:** se juega siempre en **horizontal con el diseño de PC**. Si la colocas en vertical, aparece un aviso para girar la pantalla sin perder el estado de la partida.
- **Instalar como app:** el proyecto ya incluye el manifiesto web (`public/manifest.webmanifest`, enlazado en `index.html`) en modo `standalone`, por lo que puedes instalarlo o añadirlo a la pantalla de inicio desde el navegador. Al abrirlo instalado o en pantalla completa en tablet, intenta fijar la orientación horizontal.

## `RULES_VERSION` (versión de reglas)

`RULES_VERSION` (`src/core/verification.ts`) identifica la versión vigente de las reglas de juego. Cada cambio que altera las reglas sube esta versión, corta los rankings anteriores (separando la temporada vigente) e invalida autoguardados y replays de versiones previas para mantener las clasificaciones justas.

- **Versión actual:** `RULES_VERSION = '2.0.0'` (`CONTENT_VERSION = '1.0.0'`).

## Estado

- **Hecho:**
  - Motor de juego determinista (Mulberry32 en 5 streams, FNV-1a, 4 divisiones + Modo Infinito, 14 combos, secuencia táctica, 40 Talentos, 3 revulsivos y Tienda del Míster).
  - Regla de vida única (muerte súbita) bajo `RULES_VERSION = '2.0.0'`.
  - Reto Diario con semilla UTC, 5 modificadores y bloqueo de 1 intento diario.
  - Verificación anti-trampa SHA-256 por replay (`verifyRun`), autoguardado versionado y álbum persistente de Talentos descubiertos.
  - Rankings Mundial, Nacional y Reto Diario con Supabase (sesión anónima, vinculación opcional con Google y única mejor marca por jugador en Carrera) más respaldo automático en `localStorage`.
  - Diseño responsivo para PC, tablet en horizontal (diseño PC) y móvil en vertical y horizontal, audio procedural (Web Audio API), consola de tests unitarios y manifiesto web (`manifest.webmanifest`).
- **Pendiente:**
  - Replicar `verifyRun` en el servidor (por ejemplo, en una Supabase Edge Function) para certificar las runs en backend antes de aceptarlas en producción.
  - Sustituir en Supabase el corte temporal por fecha (`created_at`) por una columna explícita `rules_version` en la tabla `runs`.
  - Registrar un Service Worker (p. ej. integrando `vite-plugin-pwa`, ya presente en dependencias) si se busca soporte offline completo.

## Arquitectura

Consulta [ARCHITECTURE.md](./ARCHITECTURE.md) para ver el diseño completo del motor, fórmulas, sistema RNG, backend y componentes.
