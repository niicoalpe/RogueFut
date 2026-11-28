# CHANGELOG

Historial de versiones e hitos documentados en el código y en `ARCHITECTURE.md`.

## 2026-11-28 — Adaptación móvil horizontal y unificación de interfaz
- Diseño completo para teléfonos en orientación horizontal (`lado corto < 600 px`) dentro de `100dvh` sin scroll de página: arena en 2 columnas (`58fr / 42fr`) con portería 3D y foco suave, menú principal en 2 columnas, y previa, tienda, resúmenes y modales adaptados con scroll interno y áreas seguras (`safe-area-inset`).
- Conservación del estado de selección y desplazamiento al rotar entre vertical y horizontal, manteniendo intactos el diseño de móvil vertical, tablet en horizontal y PC.
- Unificación de la terminología visible como **Talentos** en barra compacta, medallero, tienda, álbum y filtros de consola de tests.
- Unificación visual del escudo y logotipo (`RogueFutCrest` + `ArcadeLogo`).

## 2026-11-23 — Reglas `2.0.0`: Vida única (muerte súbita) y corte de rankings
- Subida de `RULES_VERSION` a `2.0.0` (`src/core/verification.ts`) con la entrada de la regla de **vida única (muerte súbita)** en Carrera y Reto Diario.
- Corte de rankings de Carrera desde `2026-11-23T00:00:00Z` (`SUDDEN_DEATH_SEASON_START_ISO`) para separar las marcas de vida única de runs anteriores, e invalidación de autoguardados con más de una vida o reglas previas (`src/core/autosave.ts`).
- Regla de una única mejor run de Carrera por jugador (`submit_career_run` e índice único `runs_unique_career_per_user_idx` en `supabase/schema.sql` y `supabase/migrate_career_unique_best_run.sql`), manteniendo una única entrada por jugador y día UTC en Reto Diario.

## Hitos previos (sin fecha registrada)
- **Soporte tablet en horizontal y ajuste móvil vertical `100dvh`:** detección de tablet (`lado corto >= 600 px` con puntero táctil), aviso de rotación en vertical (`TabletPortraitOverlay`), intento de bloqueo horizontal en fullscreen o app instalada, y adaptación vertical de la arena de partido y portería en `< 768px`.
- **Backend híbrido Supabase y Álbum de Talentos:** integración de `SupabaseBackend` (sesión anónima, vinculación con Google y rankings Mundial, Nacional y Diario en `LeaderboardsModal`) con respaldo automático en `LocalStorageBackend`, además del registro persistente de Talentos descubiertos (`roguefut_discovered_perks_v1`).
- **Base RogueFut (`CONTENT_VERSION = '1.0.0'`):** motor funcional determinista con RNG Mulberry32 en 5 streams y FNV-1a, 4 divisiones + Modo Infinito, 14 combos, secuencia táctica, 40 Talentos, 3 revulsivos, Tienda del Míster, Reto Diario con semilla UTC, verificación headless SHA-256 (`verifyRun`) y audio procedural Web Audio API.
