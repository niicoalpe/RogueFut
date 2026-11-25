import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Crown,
  Flame,
  Globe,
  MapPin,
  Medal,
  Trophy,
  X,
} from 'lucide-react';
import { getDailyModifierTextsByTitle } from '../core';
import { DailyAttemptRecord } from '../core/types';

export interface HallOfFameEntry {
  id: string;
  dateIso: string;
  divisionLabel: string;
  divisionReached: number;
  matchesWon: number;
  totalGoalsScored: number;
  totalPeligro: number;
  hasContinentalTrophy: boolean;
  isDaily?: boolean;
}

interface RankingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  hallOfFame: readonly HallOfFameEntry[];
  dailyRecord: DailyAttemptRecord | null;
}

type TabType = 'mundial' | 'nacional' | 'zonal';

const MOCK_MUNDIAL_LEADERBOARD = [
  { rank: 1, name: 'Míster Galáctico', points: 9840, division: 'Élite Infinita T3', tag: 'ESP' },
  { rank: 2, name: 'Táctico_Total', points: 9410, division: 'Élite Infinita T2', tag: 'ARG' },
  { rank: 3, name: 'Capitán Barrilete', points: 8950, division: 'División de Élite', tag: 'BRA' },
  { rank: 4, name: 'El Brujo del Dique', points: 8200, division: 'División de Élite', tag: 'URU' },
  { rank: 5, name: 'Muro_Infranqueable', points: 7650, division: '1ª División', tag: 'COL' },
  { rank: 6, name: 'Chilena_Arcade', points: 7120, division: '1ª División', tag: 'FRA' },
  { rank: 7, name: 'Revulsivo_99', points: 6890, division: '2ª División', tag: 'ITA' },
  { rank: 8, name: 'Catenaccio_Pro', points: 6450, division: '2ª División', tag: 'GER' },
];

export const RankingsModal: React.FC<RankingsModalProps> = ({
  isOpen,
  onClose,
  hallOfFame,
  dailyRecord,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('mundial');

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rankings-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-black/85 backdrop-blur-md animate-fade-in"
    >
      <div className="relative w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-3xl border-2 border-[#ffd700]/70 bg-gradient-to-b from-[#0b3d22] via-[#072916] to-[#041a0d] shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Cabecera con título arcade */}
        <div className="relative px-3.5 py-3 sm:px-5 sm:py-4 border-b-2 border-white/15 bg-black/50 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-b from-[#ffd700] to-[#b45309] text-slate-950 flex items-center justify-center shadow-[0_0_16px_rgba(250,204,21,0.5)] shrink-0">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-mono-tabular font-extrabold uppercase tracking-widest text-[#ffd700] truncate">
                Salón de la Gloria
              </div>
              <h2
                id="rankings-title"
                className="font-display text-xl sm:text-3xl font-extrabold text-white tracking-wide leading-tight truncate"
              >
                RANKINGS & LEADERBOARD
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de rankings"
            className="w-9 h-9 rounded-xl bg-slate-900/80 border border-white/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Selector de Pestañas (Mundial, Nacional, Zonal) */}
        <div className="px-3 sm:px-4 pt-2.5 sm:pt-3 pb-2 bg-black/30 border-b border-white/10 flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('mundial')}
            className={`flex-1 py-2 px-2 sm:px-3 rounded-xl font-display text-xs sm:text-base font-extrabold flex items-center justify-center gap-1 sm:gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'mundial'
                ? 'bg-gradient-to-b from-[#ffd700] to-[#eab308] text-slate-950 shadow-[0_2px_10px_rgba(250,204,21,0.4)]'
                : 'bg-black/40 text-slate-300 hover:bg-black/60'
            }`}
          >
            <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span>Mundial</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('nacional')}
            className={`flex-1 py-2 px-2 sm:px-3 rounded-xl font-display text-xs sm:text-base font-extrabold flex items-center justify-center gap-1 sm:gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'nacional'
                ? 'bg-gradient-to-b from-[#ffd700] to-[#eab308] text-slate-950 shadow-[0_2px_10px_rgba(250,204,21,0.4)]'
                : 'bg-black/40 text-slate-300 hover:bg-black/60'
            }`}
          >
            <Medal className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span>Nacional</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('zonal')}
            className={`flex-1 py-2 px-2 sm:px-3 rounded-xl font-display text-xs sm:text-base font-extrabold flex items-center justify-center gap-1 sm:gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'zonal'
                ? 'bg-gradient-to-b from-[#ffd700] to-[#eab308] text-slate-950 shadow-[0_2px_10px_rgba(250,204,21,0.4)]'
                : 'bg-black/40 text-slate-300 hover:bg-black/60'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span>Zonal (Diario)</span>
          </button>
        </div>

        {/* Contenido de la pestaña */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 no-scrollbar">
          {activeTab === 'mundial' && (
            <div className="space-y-2">
              <div className="p-3 rounded-2xl bg-cyan-950/40 border border-[#00f0ff]/30 text-xs text-cyan-200 flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#00f0ff] shrink-0" aria-hidden="true" />
                <span>
                  Clasificación Global de Místeres. Puntuación basada en división, goles y peligro superado.
                </span>
              </div>

              <div className="space-y-1.5">
                {MOCK_MUNDIAL_LEADERBOARD.map((item) => (
                  <div
                    key={item.rank}
                    className="p-2.5 sm:p-3 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-between gap-2 sm:gap-3 hover:border-white/25 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-xl flex items-center justify-center font-mono-tabular text-xs font-black shrink-0 ${
                          item.rank === 1
                            ? 'bg-[#ffd700] text-slate-950 shadow-[0_0_8px_#ffd700]'
                            : item.rank === 2
                            ? 'bg-slate-300 text-slate-950'
                            : item.rank === 3
                            ? 'bg-amber-700 text-white'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {item.rank <= 3 ? <Crown className="w-3.5 h-3.5" /> : item.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-sm sm:text-base font-bold text-white flex items-center gap-1.5 min-w-0">
                          <span className="truncate">{item.name}</span>
                          <span className="text-[10px] font-mono-tabular px-1.5 py-0.2 rounded bg-white/10 text-slate-300 shrink-0">
                            {item.tag}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono-tabular text-emerald-300/80 truncate">
                          {item.division}
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono-tabular shrink-0">
                      <div className="text-xs sm:text-sm font-extrabold text-[#ffd700]">
                        {item.points.toLocaleString()} PTS
                      </div>
                      <div className="text-[10px] text-slate-400">Puntaje ARCADE</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'nacional' && (
            <div className="space-y-2">
              <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
                <Medal className="w-4 h-4 text-[#ffd700] shrink-0" aria-hidden="true" />
                <span>
                  Tu Historial de Carreras Locales (Hall of Fame guardado en este dispositivo).
                </span>
              </div>

              {hallOfFame.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-black/30 border border-white/10 space-y-2">
                  <Trophy className="w-12 h-12 text-slate-600 mx-auto" aria-hidden="true" />
                  <p className="font-display text-lg text-slate-300">Sin carreras completadas aún</p>
                  <p className="text-xs text-slate-500">
                    Juega una partida en modo Carrera. Tus hazañas quedarán inmortalizadas aquí.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {hallOfFame.map((entry, idx) => (
                    <div
                      key={entry.id || idx}
                      className="p-2.5 sm:p-3 rounded-2xl bg-black/40 border border-white/15 flex items-center justify-between gap-2 sm:gap-3"
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-xl bg-[#ffd700]/20 text-[#ffd700] border border-[#ffd700]/40 flex items-center justify-center font-mono-tabular text-xs font-black shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-display text-sm sm:text-base font-bold text-white flex items-center gap-2 min-w-0">
                            <span className="truncate">{entry.divisionLabel}</span>
                            {entry.hasContinentalTrophy && (
                              <span className="px-1.5 py-0.5 rounded bg-[#00f0ff] text-slate-950 text-[9px] font-black uppercase shrink-0">
                                Campeón
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono-tabular text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>{new Date(entry.dateIso).toLocaleDateString()}</span>
                            <span>·</span>
                            <span>{entry.matchesWon} victorias</span>
                            <span>·</span>
                            <span>{entry.totalGoalsScored} goles</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono-tabular shrink-0">
                        <div className="text-xs sm:text-sm font-extrabold text-[#ffd700]">
                          {Math.round(entry.totalPeligro)} Peligro
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'zonal' && (
            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 text-xs text-indigo-200 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-300 shrink-0" aria-hidden="true" />
                <span>
                  Registro Zonal: Retos Diarios a 1 Vida con semilla determinista.
                </span>
              </div>

              {dailyRecord ? (
                <div className="p-4 rounded-2xl bg-black/50 border-2 border-emerald-400/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#34d399] text-slate-950 font-mono-tabular font-extrabold text-xs">
                        HOY · {dailyRecord.dateKey}
                      </span>
                      {dailyRecord.verified && (
                        <span className="inline-flex items-center gap-1 text-xs text-[#34d399] font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verificado
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono-tabular text-slate-400">
                      {new Date(dailyRecord.completedAtIso).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  {(() => {
                    const resolvedMod = getDailyModifierTextsByTitle(
                      dailyRecord.modifierTitle,
                      'es'
                    );
                    return (
                      <div>
                        <h3 className="font-display text-xl font-bold text-white flex items-center gap-1.5">
                          <Flame className="w-4 h-4 text-[#fb923c]" />
                          {resolvedMod?.title ?? dailyRecord.modifierTitle}
                        </h3>
                        <p className="text-xs text-slate-300 mt-0.5">
                          {resolvedMod?.description ?? dailyRecord.modifierDescription}
                        </p>
                      </div>
                    );
                  })()}

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 font-mono-tabular text-center">
                    <div className="p-2 rounded-xl bg-white/5">
                      <div className="text-[10px] text-slate-400 uppercase">Victorias</div>
                      <div className="text-base font-extrabold text-white">
                        {dailyRecord.partidosGanados}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/5">
                      <div className="text-[10px] text-slate-400 uppercase">Goles</div>
                      <div className="text-base font-extrabold text-[#ffd700]">
                        {dailyRecord.golesTotales}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/5">
                      <div className="text-[10px] text-slate-400 uppercase">Peligro</div>
                      <div className="text-base font-extrabold text-[#00f0ff]">
                        {Math.round(dailyRecord.peligroAcumulado)}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center rounded-2xl bg-black/30 border border-white/10 space-y-2">
                  <Calendar className="w-12 h-12 text-slate-600 mx-auto" aria-hidden="true" />
                  <p className="font-display text-lg text-slate-300">
                    Aún no has jugado el Reto Diario de hoy
                  </p>
                  <p className="text-xs text-slate-500">
                    Compite en el reto oficial con el modificador de hoy para fijar tu marca.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pie con botón de cierre */}
        <div className="p-3 sm:p-4 border-t border-white/10 bg-black/40 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="arcade-btn-slate px-5 py-2.5 text-xs font-bold rounded-xl cursor-pointer"
          >
            Cerrar Rankings
          </button>
        </div>
      </div>
    </div>
  );
};
