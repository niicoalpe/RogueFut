import React, { useState } from 'react';
import {
  AlertTriangle,
  RotateCcw,
  Settings,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onResetAllData: () => void;
  hasActiveRun?: boolean;
  onAbandonRun?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  soundEnabled,
  onToggleSound,
  onResetAllData,
  hasActiveRun = false,
  onAbandonRun,
}) => {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [confirmingAbandon, setConfirmingAbandon] = useState(false);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-fade-in"
    >
      <div className="relative w-full max-w-md flex flex-col rounded-3xl border-2 border-white/20 bg-gradient-to-b from-[#0b3d22] via-[#072916] to-[#041a0d] shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Cabecera */}
        <div className="px-5 py-4 border-b border-white/15 bg-black/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-800 text-slate-200 flex items-center justify-center">
              <Settings className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-[10px] font-mono-tabular font-extrabold uppercase tracking-widest text-[#ffd700]">
                Configuración Arcade
              </div>
              <h2
                id="settings-title"
                className="font-display text-2xl font-bold text-white leading-tight"
              >
                AJUSTES DEL SISTEMA
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ajustes"
            className="w-9 h-9 rounded-xl bg-slate-900/80 border border-white/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Opciones */}
        <div className="p-5 space-y-4">
          {/* Audio / Jukebox */}
          <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {soundEnabled ? (
                <Volume2 className="w-5 h-5 text-[#00f0ff]" aria-hidden="true" />
              ) : (
                <VolumeX className="w-5 h-5 text-slate-500" aria-hidden="true" />
              )}
              <div>
                <div className="font-display text-base font-bold text-white">Efectos de Audio</div>
                <div className="text-xs text-slate-400">Sonido de estadios, balones y silbatos</div>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleSound}
              className={`px-3 py-1.5 rounded-xl font-mono-tabular text-xs font-black cursor-pointer transition-colors ${
                soundEnabled
                  ? 'bg-[#00f0ff] text-slate-950'
                  : 'bg-white/10 text-slate-400 hover:bg-white/20'
              }`}
            >
              {soundEnabled ? 'ACTIVADO' : 'MUTED'}
            </button>
          </div>

          {/* Info del Motor */}
          <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-1.5 text-xs text-slate-300">
            <div className="flex items-center gap-2 text-white font-bold font-display text-sm">
              <ShieldCheck className="w-4 h-4 text-[#34d399]" />
              RogueFut Motor Procedural v1.0
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Universo con más de 7.500 combinaciones procedurales de futbolistas, 18 prefijos de club y generación determinista Mulberry32.
            </p>
          </div>

          {/* Reset Data */}
          {/* Abandonar Run Activa */}
          {hasActiveRun && onAbandonRun && (
            <div className="p-3.5 rounded-2xl bg-amber-950/30 border border-amber-500/30 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-display text-base font-bold text-amber-200">
                    Abandonar Run Activa
                  </div>
                  <p className="text-xs text-amber-200/80 mt-0.5 leading-relaxed">
                    Termina la partida en curso y borra su progreso guardado. Podrás comenzar una nueva carrera.
                  </p>
                </div>
              </div>

              {!confirmingAbandon ? (
                <button
                  type="button"
                  onClick={() => setConfirmingAbandon(true)}
                  className="w-full py-2.5 text-xs font-bold rounded-xl cursor-pointer flex items-center justify-center gap-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Abandonar Run
                </button>
              ) : (
                <div className="space-y-2 pt-1 border-t border-amber-500/20">
                  <p className="text-[11px] font-mono-tabular text-amber-300 text-center font-bold">
                    ¿Abandonar la partida actual? Perderás el progreso de la run.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingAbandon(false)}
                      className="arcade-btn-slate flex-1 py-2 text-xs font-bold rounded-xl cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onAbandonRun();
                        setConfirmingAbandon(false);
                        onClose();
                      }}
                      className="flex-1 py-2 text-xs font-bold rounded-xl cursor-pointer bg-amber-600 hover:bg-amber-500 text-slate-950 font-mono-tabular transition-colors"
                    >
                      Confirmar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="p-3.5 rounded-2xl bg-rose-950/30 border border-rose-500/30 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-display text-base font-bold text-rose-200">
                  Restablecer Datos Locales
                </div>
                <p className="text-xs text-rose-200/80 mt-0.5 leading-relaxed">
                  Borra la partida activa guardada, el Salón de la Gloria y el registro diario en este navegador.
                </p>
              </div>
            </div>

            {!confirmingReset ? (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="arcade-btn-crimson w-full py-2.5 text-xs font-bold rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Borrar Datos Guardados
              </button>
            ) : (
              <div className="space-y-2 pt-1 border-t border-rose-500/20">
                <p className="text-[11px] font-mono-tabular text-rose-300 text-center font-bold">
                  ¿Seguro? Esta acción es irreversible.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="arcade-btn-slate flex-1 py-2 text-xs font-bold rounded-xl cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllData();
                      setConfirmingReset(false);
                      onClose();
                    }}
                    className="arcade-btn-crimson flex-1 py-2 text-xs font-bold rounded-xl cursor-pointer"
                  >
                    Sí, borrar todo
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Pie */}
        <div className="p-4 border-t border-white/10 bg-black/40 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="arcade-btn-slate px-5 py-2 text-xs font-bold rounded-xl cursor-pointer"
          >
            Aceptar
          </button>
        </div>
      </div>
    </div>
  );
};
