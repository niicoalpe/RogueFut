import React from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DailyAttemptRecord, DailyChallengeMeta } from '../core/types';

interface MainMenuProps {
  hasSavedRun: boolean;
  savedRunSummary?: { division: number; matchNumber: number } | null;
  dailyMeta: DailyChallengeMeta;
  dailyLockoutRecord: DailyAttemptRecord | null;
  soundEnabled: boolean;
  onNewRun: () => void;
  onContinueRun: () => void;
  onDailyChallenge: () => void;
  onOpenAlbum: () => void;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onOpenRankings: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  hasSavedRun,
  savedRunSummary,
  dailyMeta,
  dailyLockoutRecord,
  soundEnabled,
  onNewRun,
  onContinueRun,
  onDailyChallenge,
  onOpenAlbum,
  onToggleSound,
  onOpenSettings,
  onOpenRankings,
}) => {
  return (
    <div className="relative h-[100dvh] max-h-[100dvh] w-full overflow-hidden stadium-felt-bg text-slate-100 flex flex-col justify-between select-none">
      {/* Líneas de cal decorativas de fondo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 sm:inset-6 border-2 border-white/10 rounded-3xl z-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] sm:w-[500px] h-[340px] sm:h-[500px] rounded-full border-2 border-white/[0.05] z-0"
      />

      {/* Partículas flotantes luminosas (sheen) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
        <span className="gpu-layer absolute top-[14%] left-[22%] w-2.5 h-2.5 rounded-full bg-[#ffd700] shadow-[0_0_12px_#ffd700] animate-particle-1" />
        <span className="gpu-layer absolute top-[28%] right-[18%] w-3 h-3 rounded-full bg-[#00f0ff] shadow-[0_0_14px_#00f0ff] animate-particle-2" />
        <span className="gpu-layer absolute top-[42%] left-[12%] w-2 h-2 rounded-full bg-[#34d399] shadow-[0_0_10px_#34d399] animate-particle-3" />
        <span className="gpu-layer absolute top-[20%] right-[32%] w-2.5 h-2.5 rounded-full bg-[#fde047] shadow-[0_0_12px_#fde047] animate-particle-4" />
        <span className="gpu-layer absolute top-[55%] right-[15%] w-2 h-2 rounded-full bg-[#38bdf8] shadow-[0_0_10px_#38bdf8] animate-particle-2" />
      </div>

      {/* SECCIÓN SUPERIOR: ESCUDO 3D LUMÍNICO Y TÍTULO ROGUEFUT */}
      <header className="relative z-10 flex-1 flex flex-col items-center justify-center pt-2 pb-1 px-3 sm:px-4 min-h-0">
        {/* Escudo 3D SVG Luminoso */}
        <div className="relative flex items-center justify-center shrink-0">
          <div className="animate-crest-glow w-20 h-20 sm:w-32 sm:h-32 transition-transform">
            <svg
              viewBox="0 0 100 115"
              className="w-full h-full drop-shadow-[0_8px_20px_rgba(0,0,0,0.6)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#1e293b" />
                  <stop offset="45%" stopColor="#0f172a" />
                  <stop offset="100%" stopColor="#020617" />
                </linearGradient>
                <linearGradient id="goldBorder" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fffbeb" />
                  <stop offset="30%" stopColor="#fde047" />
                  <stop offset="70%" stopColor="#eab308" />
                  <stop offset="100%" stopColor="#854d0e" />
                </linearGradient>
                <linearGradient id="ballGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="100%" stopColor="#cbd5e1" />
                </linearGradient>
              </defs>

              {/* Borde exterior del escudo */}
              <path
                d="M50 4 L92 20 C92 72 50 110 50 110 C50 110 8 72 8 20 Z"
                fill="url(#shieldGrad)"
                stroke="url(#goldBorder)"
                strokeWidth="4"
                strokeLinejoin="round"
              />

              {/* Ribete dorado interior */}
              <path
                d="M50 12 L84 25 C84 66 50 98 50 98 C50 98 16 66 16 25 Z"
                fill="none"
                stroke="#ffd700"
                strokeWidth="1.2"
                opacity="0.65"
              />

              {/* Franja diagonal carmesí y cian */}
              <path
                d="M16 35 L40 18 L84 75 L60 92 Z"
                fill="#00f0ff"
                opacity="0.18"
              />

              {/* Balón 3D en el centro */}
              <circle cx="50" cy="55" r="18" fill="url(#ballGrad)" stroke="#09090b" strokeWidth="2.5" />
              {/* Pentágono del balón */}
              <polygon
                points="50,47 57,52 54,61 46,61 43,52"
                fill="#09090b"
              />
              <line x1="50" y1="47" x2="50" y2="37" stroke="#09090b" strokeWidth="2" />
              <line x1="57" y1="52" x2="66" y2="48" stroke="#09090b" strokeWidth="2" />
              <line x1="54" y1="61" x2="62" y2="69" stroke="#09090b" strokeWidth="2" />
              <line x1="46" y1="61" x2="38" y2="69" stroke="#09090b" strokeWidth="2" />
              <line x1="43" y1="52" x2="34" y2="48" stroke="#09090b" strokeWidth="2" />

              {/* Estrellas de victoria superiores */}
              <g fill="#ffd700" transform="translate(36, 17) scale(0.65)">
                <polygon points="10,1 4,19 19,7 1,7 16,19" />
              </g>
              <g fill="#ffd700" transform="translate(50, 15) scale(0.85)">
                <polygon points="10,1 4,19 19,7 1,7 16,19" />
              </g>
              <g fill="#ffd700" transform="translate(68, 17) scale(0.65)">
                <polygon points="10,1 4,19 19,7 1,7 16,19" />
              </g>
            </svg>
          </div>
        </div>

        {/* Tipografía Arcade ROGUEFUT */}
        <div className="text-center mt-1 sm:mt-2 max-w-full">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[9px] sm:text-xs font-mono-tabular font-bold tracking-wide sm:tracking-widest text-[#00f0ff] uppercase max-w-full">
            <Sparkles className="w-3 h-3 text-[#ffd700] shrink-0" />
            <span className="truncate">Roguelike Deckbuilder Futbolístico</span>
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-b from-[#fffbeb] via-[#ffd700] to-[#ca8a04] drop-shadow-[0_4px_16px_rgba(250,204,21,0.6)] leading-none mt-1">
            ROGUEFUT
          </h1>
          <p className="font-mono-tabular text-[10px] sm:text-xs font-bold text-slate-300 tracking-wide mt-0.5">
            11 VS 11 · UNIVERSO PROCEDURAL · ARCADE
          </p>
        </div>
      </header>

      {/* SECCIÓN CENTRAL: PILA DE ACCIONES PRIMARIAS */}
      <main className="relative z-10 w-full max-w-sm sm:max-w-md mx-auto px-3 sm:px-4 py-1.5 sm:py-2 flex flex-col gap-2 sm:gap-3 shrink-0">
        {/* BOTÓN 1: CONTINUAR RUN (si existe) o NUEVA CARRERA */}
        {hasSavedRun ? (
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={onContinueRun}
              className="arcade-btn-emerald w-full py-2.5 sm:py-3.5 px-3.5 sm:px-5 rounded-2xl flex items-center justify-between gap-2 shadow-[0_8px_20px_rgba(16,185,129,0.35)] cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 sm:gap-3 text-left min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current text-[#052e16]" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-lg sm:text-2xl font-black tracking-wide leading-tight text-[#052e16] truncate">
                    CONTINUAR RUN
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-mono-tabular font-bold text-[#064e3b] truncate">
                    {savedRunSummary
                      ? `División ${savedRunSummary.division} · Partido ${savedRunSummary.matchNumber}`
                      : 'Partida en curso guardada'}
                  </div>
                </div>
              </div>

              <span className="px-2 py-0.5 rounded-lg bg-[#052e16] text-[#34d399] font-mono-tabular text-[9px] sm:text-[10px] font-black uppercase shrink-0">
                EN CURSO
              </span>
            </button>

            {/* Opción secundaria para empezar de cero */}
            <button
              type="button"
              onClick={onNewRun}
              className="py-1 text-center text-[11px] sm:text-xs font-mono-tabular text-slate-400 hover:text-rose-300 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span>O empezar Nueva Carrera desde 3ª División</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onNewRun}
            className="arcade-btn-emerald w-full py-3 sm:py-4 px-3.5 sm:px-5 rounded-2xl flex items-center justify-between gap-2 shadow-[0_8px_20px_rgba(16,185,129,0.35)] cursor-pointer group"
          >
            <div className="flex items-center gap-2.5 sm:gap-3 text-left min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current text-[#052e16]" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg sm:text-2xl font-black tracking-wide leading-tight text-[#052e16] truncate">
                  NUEVA CARRERA
                </div>
                <div className="text-[10px] sm:text-[11px] font-mono-tabular font-bold text-[#064e3b] truncate">
                  Comienza desde 3ª División (Liga del Barro)
                </div>
              </div>
            </div>

            <span className="font-display text-xl font-black text-[#052e16] shrink-0">&rarr;</span>
          </button>
        )}

        {/* BOTÓN 2: RETO DIARIO */}
        <button
          type="button"
          onClick={onDailyChallenge}
          className="gpu-layer relative overflow-hidden w-full py-2.5 sm:py-3.5 px-3.5 sm:px-5 rounded-2xl border-2 border-[#818cf8] bg-gradient-to-r from-[#312e81] via-[#1e1b4b] to-[#0f172a] text-indigo-100 shadow-[0_6px_16px_rgba(49,46,129,0.4)] flex items-center justify-between gap-2 cursor-pointer hover:border-[#a5b4fc] transition-all"
        >
          <div className="flex items-center gap-2.5 sm:gap-3 text-left min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-indigo-500/25 border border-indigo-400/40 flex items-center justify-center shrink-0 text-[#a5b4fc]">
              <Calendar className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-lg sm:text-2xl font-black tracking-wide leading-tight text-white truncate">
                  RETO DIARIO
                </span>
                <span className="px-1.5 py-0.2 rounded bg-[#00f0ff] text-slate-950 text-[9px] sm:text-[10px] font-mono-tabular font-black shrink-0">
                  1❤️
                </span>
              </div>
              <div className="text-[10px] sm:text-[11px] font-mono-tabular text-indigo-200/80 truncate">
                {dailyMeta.dateKey} · Modificador global
              </div>
            </div>
          </div>

          <div className="shrink-0">
            {dailyLockoutRecord ? (
              <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-lg bg-[#34d399] text-slate-950 font-mono-tabular text-[9px] sm:text-[10px] font-black whitespace-nowrap">
                <CheckCircle2 className="w-3 h-3" /> LISTO
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-lg bg-indigo-500/40 text-indigo-200 border border-indigo-400/30 font-mono-tabular text-[10px] font-bold">
                JUGAR
              </span>
            )}
          </div>
        </button>

        {/* BOTÓN 3: RANKINGS */}
        <button
          type="button"
          onClick={onOpenRankings}
          className="arcade-btn-gold w-full py-2.5 sm:py-3.5 px-3.5 sm:px-5 rounded-2xl flex items-center justify-between gap-2 shadow-[0_6px_16px_rgba(234,179,8,0.3)] cursor-pointer group"
        >
          <div className="flex items-center gap-2.5 sm:gap-3 text-left min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-[#422006]" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-lg sm:text-2xl font-black tracking-wide leading-tight text-[#422006] truncate">
                🏆 RANKINGS
              </div>
              <div className="text-[10px] sm:text-[11px] font-mono-tabular font-bold text-[#713f12] truncate">
                Reto Diario · Mundial · Nacional
              </div>
            </div>
          </div>

          <span className="font-display text-xl font-black text-[#422006] shrink-0">&rarr;</span>
        </button>
      </main>

      {/* SECCIÓN INFERIOR: BARRA DE HERRAMIENTAS COMPACTA */}
      <footer className="relative z-10 w-full max-w-sm sm:max-w-md mx-auto px-3 sm:px-4 pb-3 sm:pb-4 pt-1 shrink-0">
        <div className="p-1.5 rounded-2xl bg-black/60 border border-white/15 backdrop-blur-md flex items-center justify-between gap-1.5">
          {/* Álbum del Míster */}
          <button
            type="button"
            onClick={onOpenAlbum}
            className="flex-1 py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#ffd700]" />
            <span className="text-[11px] font-display font-bold">Álbum</span>
          </button>

          {/* Jukebox / Audio */}
          <button
            type="button"
            onClick={onToggleSound}
            className="flex-1 py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#00f0ff]" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500" />
            )}
            <span className="text-[11px] font-display font-bold">
              {soundEnabled ? 'Audio ON' : 'Audio OFF'}
            </span>
          </button>

          {/* Ajustes / Reset Data */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex-1 py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 text-slate-300" />
            <span className="text-[11px] font-display font-bold">Ajustes</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
