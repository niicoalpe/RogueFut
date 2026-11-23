# RogueFut

Roguelike deck-builder futbolístico 100% determinista en navegador: gestiona un equipo de 11 cromos, combina perks y tácticas, supera 4 divisiones (más Modo Infinito) y compite en el Reto Diario con verificación anti-trampa SHA-256.

## Stack

- **UI:** React 19, TypeScript, Tailwind CSS v4, Motion, Lucide React
- **Build:** Vite 8
- **Core:** Motor funcional inmutable, RNG determinista (Mulberry32), audio procedural (Web Audio API)
- **Persistencia (opcional):** Supabase (`@supabase/supabase-js`) con respaldo automático en `localStorage`

## Cómo arrancarlo

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`. Para conectar Supabase, copia `.env.example` a `.env` y rellena `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (si quedan vacías, funciona en modo local simulado).

## Arquitectura

Consulta [ARCHITECTURE.md](./ARCHITECTURE.md) para ver el diseño completo del motor, fórmulas, sistema RNG y componentes.
