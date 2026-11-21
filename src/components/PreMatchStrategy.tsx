import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Layers,
  Play,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import {
  FORMATIONS,
  getDivisionInfo,
  getMatchesInDivision,
  resolveRivalTheme,
} from '../core';
import { FormationId, RunState } from '../core/types';
import { RivalCrest } from './RivalCrest';

interface PreMatchStrategyProps {
  run: RunState;
  onSelectFormation: (formation: FormationId) => void;
  onStartMatch: () => void;
  onOpenAlbum?: () => void;
}

const MATCH_TYPE_SPANISH = {
  normal: 'Partido de Liga',
  'mini-jefe': 'Mini-Jefe',
  jefe: 'Jefe de División',
} as const;

const FORMATION_ORDER: FormationId[] = ['4-4-2', '5-3-2', '4-3-3', '3-5-2'];

export const PreMatchStrategy: React.FC<PreMatchStrategyProps> = ({
  run,
  onSelectFormation,
  onStartMatch,
  onOpenAlbum,
}) => {
  const { opponent, matchState, squad, formation } = run;
  const divisionInfo = getDivisionInfo(run.division);
  const aptosFisico = squad.filter((c) => c.attributes.fisico >= 60).length;
  const rivalTheme = resolveRivalTheme(opponent);

  const countByPos = {
    POR: squad.filter((c) => c.position === 'POR').length,
    DEF: squad.filter((c) => c.position === 'DEF').length,
    MED: squad.filter((c) => c.position === 'MED').length,
    DEL: squad.filter((c) => c.position === 'DEL').length,
  };

  return (
    <section
      aria-label="Estrategia Pre-Partido"
      className="relative rounded-2xl border-2 border-white/25 bg-[#0b3d22]/90 shadow-[0_14px_32px_rgba(0,0,0,0.5)] overflow-hidden"
    >
      {/* Cabecera Rival y Botón de Salto al Césped */}
      <div className="px-2.5 sm:px-6 py-2 sm:py-4 border-b border-white/20 bg-black/40 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 max-w-full">
          <div
            className="w-9 h-9 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-slate-950 border-2 flex items-center justify-center shrink-0"
            style={{
              borderColor: rivalTheme.primaryColor,
            }}
          >
            <RivalCrest
              theme={rivalTheme}
              isBoss={opponent.matchType === 'jefe'}
              size={26}
              idPrefix="prematch-crest"
            />
          </div>
          <div className="min-w-0">
            <div className="text-[9px] sm:text-xs font-mono-tabular font-bold uppercase tracking-wider text-[#ffd700] truncate">
              Previa ·{' '}
              {run.isInfiniteMode
                ? `Élite T${run.infiniteSeason}`
                : `${divisionInfo.tierLabel}`}{' '}
              · P{run.matchNumber}/{getMatchesInDivision(run.division)}
            </div>
            <h2 className="font-display text-lg sm:text-3xl font-bold text-white leading-tight truncate">
              {opponent.rivalName}
            </h2>
            <p className="text-[10px] sm:text-xs text-emerald-100/85 font-mono-tabular flex items-center gap-1 sm:gap-1.5 leading-tight truncate">
              <span>{MATCH_TYPE_SPANISH[opponent.matchType]}</span>
              <span aria-hidden="true">·</span>
              <span style={{ color: rivalTheme.primaryColor }} className="font-bold">
                {rivalTheme.elementLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{opponent.isHomeGame ? 'Local' : 'Visitante'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
          {onOpenAlbum && (
            <button
              type="button"
              onClick={onOpenAlbum}
              className="gpu-layer relative overflow-hidden inline-flex items-center justify-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-3 text-xs sm:text-sm font-extrabold rounded-xl border-2 border-[#ffd700] bg-gradient-to-b from-[#422006] via-[#2b1806] to-[#1a0f04] text-[#fde047] shadow-[0_3px_10px_rgba(0,0,0,0.45)] cursor-pointer whitespace-nowrap shrink-0 hover:opacity-95"
            >
              <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#ffd700] shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Álbum del Míster</span>
              <span className="sm:hidden">Álbum</span>
            </button>
          )}
          <button
            type="button"
            onClick={onStartMatch}
            className="arcade-btn-emerald inline-flex items-center justify-center gap-2 px-3.5 py-1.5 sm:px-6 sm:py-3 text-sm sm:text-base font-bold rounded-xl cursor-pointer flex-1 sm:flex-initial whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" aria-hidden="true" />
            <span>Jugar Partido</span>
          </button>
        </div>
      </div>

      {/* Informe del Rival + Plantilla (3 columnas compactas en móvil) */}
      <div className="p-2 sm:p-5 grid grid-cols-3 gap-1.5 sm:gap-3.5 border-b border-white/15 bg-black/20">
        <div className="px-2 py-1.5 sm:p-3 rounded-xl bg-black/35 border border-white/15">
          <div className="text-[10px] sm:text-xs font-semibold text-emerald-200 flex items-center gap-1 leading-tight whitespace-nowrap">
            <Swords className="w-3 h-3 sm:w-4 sm:h-4 text-[#ffd700] shrink-0" aria-hidden="true" />
            <span>Barra Rival</span>
          </div>
          <div className="font-display text-lg sm:text-3xl font-bold tabular-nums text-[#ffd700] leading-tight mt-0.5">
            {Math.round(matchState.barraRivalBase)}
          </div>
          <div className="hidden sm:block text-[11px] text-emerald-100/80 mt-0.5 font-mono-tabular">
            {matchState.maletinApplied ? 'Maletín aplicado' : 'Variación: ±10%'}
          </div>
        </div>

        <div className="px-2 py-1.5 sm:p-3 rounded-xl bg-black/35 border border-white/15">
          <div className="text-[10px] sm:text-xs font-semibold text-emerald-200 flex items-center gap-1 leading-tight whitespace-nowrap">
            <Shield className="w-3 h-3 sm:w-4 sm:h-4 text-[#ff6b6b] shrink-0" aria-hidden="true" />
            <span>Goles Rival</span>
          </div>
          <div className="font-display text-lg sm:text-3xl font-bold tabular-nums text-[#ff6b6b] leading-tight mt-0.5">
            {opponent.golesRivalHint}
          </div>
          <div className="hidden sm:block text-[11px] text-emerald-100/80 mt-0.5 font-mono-tabular">
            4 ocasiones + prórroga
          </div>
        </div>

        <div className="px-1.5 py-1.5 sm:p-3 rounded-xl bg-black/35 border border-white/15 min-w-0">
          <div className="text-[10px] sm:text-xs font-semibold text-emerald-200 flex items-center gap-1 leading-tight whitespace-nowrap">
            <Layers className="w-3 h-3 sm:w-4 sm:h-4 text-[#00f0ff] shrink-0" aria-hidden="true" />
            <span>Tu Once</span>
          </div>
          <div className="flex flex-nowrap items-center justify-between sm:justify-start gap-0.5 sm:gap-1 mt-1 font-mono-tabular text-[8px] sm:text-xs font-extrabold">
            <span className="px-0.5 sm:px-1 py-0.5 rounded bg-yellow-400 text-slate-950 leading-none">
              {countByPos.POR}P
            </span>
            <span className="px-0.5 sm:px-1 py-0.5 rounded bg-blue-500 text-white leading-none">
              {countByPos.DEF}D
            </span>
            <span className="px-0.5 sm:px-1 py-0.5 rounded bg-amber-500 text-slate-950 leading-none">
              {countByPos.MED}M
            </span>
            <span className="px-0.5 sm:px-1 py-0.5 rounded bg-red-500 text-white leading-none">
              {countByPos.DEL}A
            </span>
          </div>
        </div>
      </div>

      {/* Selector de Formación Táctica (1 fila de 4 en móvil para evitar 2x2 alto) */}
      <div className="p-2 sm:p-5 bg-black/30 space-y-1.5 sm:space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-[#ffd700] shrink-0" aria-hidden="true" />
            <h3 className="font-display text-base sm:text-2xl font-bold text-white leading-none">
              Formación Táctica
            </h3>
          </div>
          <span className="text-[10px] sm:text-xs font-mono-tabular text-emerald-200/85 truncate">
            Activa: <strong className="text-[#00f0ff]">{FORMATIONS[formation].label}</strong>
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1 sm:gap-3">
          {FORMATION_ORDER.map((fId) => {
            const spec = FORMATIONS[fId];
            const isSelected = formation === fId;
            const icon =
              fId === '5-3-2' ? (
                <Shield className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              ) : fId === '4-3-3' ? (
                <Swords className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
              ) : fId === '3-5-2' ? (
                <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              ) : (
                <Layers className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              );

            return (
              <button
                key={fId}
                type="button"
                onClick={() => onSelectFormation(fId)}
                className={`gpu-layer text-center sm:text-left px-1.5 py-1.5 sm:p-3 rounded-xl border-2 transition-[transform,border-color,background-color] duration-150 cursor-pointer flex flex-col justify-between gap-0.5 sm:gap-2 min-w-0 ${
                  isSelected
                    ? 'bg-emerald-950/90 border-[#ffd700] ring-1 sm:ring-2 ring-[#ffd700]/70'
                    : 'bg-slate-950/75 border-white/15 hover:border-white/40'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-center sm:justify-between gap-1">
                    <span className="inline-flex items-center gap-1 font-display text-sm sm:text-2xl font-extrabold text-white leading-none whitespace-nowrap">
                      {icon}
                      {fId}
                    </span>
                    {isSelected && (
                      <span className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-[#ffd700] text-slate-950 text-[9px] font-mono-tabular font-black">
                        <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                        OK
                      </span>
                    )}
                  </div>
                  <div className="text-[9px] sm:text-xs font-bold text-[#00f0ff] mt-0.5 truncate">
                    {spec.label.replace(`${fId} `, '').replace(/[()]/g, '')}
                  </div>
                  <p className="hidden sm:block text-xs text-slate-300 mt-1 leading-snug">
                    {spec.summary}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <p className="sm:hidden text-[11px] text-emerald-100/90 leading-snug bg-black/30 border border-white/10 rounded-lg px-2 py-1">
          <strong className="text-[#00f0ff]">{FORMATIONS[formation].label}:</strong>{' '}
          {FORMATIONS[formation].summary}
        </p>
      </div>

      {/* Anuncio de Modificador de Jefe */}
      {opponent.bossModifier !== 'NONE' && (
        <div className="px-2.5 py-2 sm:p-4 bg-gradient-to-r from-[#4c1d95]/65 via-[#7c2d12]/55 to-[#4c1d95]/65 border-t border-amber-400/50 flex items-start sm:items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-start gap-2 sm:gap-3 min-w-0 flex-1">
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#ffd700] text-slate-950 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
              <AlertTriangle className="w-4 h-4 sm:w-6 sm:h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="font-display text-base sm:text-2xl font-bold text-[#ffd700] leading-tight truncate">
                  {opponent.bossModifierTitle}
                </div>
                {opponent.bossModifier === 'BARRO_FISICO_60' && (
                  <div className="sm:hidden px-2 py-0.5 rounded-lg bg-black/45 border border-white/20 font-mono-tabular text-[10px] shrink-0">
                    Aptos:{' '}
                    <strong className={aptosFisico >= 9 ? 'text-[#34d399]' : 'text-[#ffd700]'}>
                      {aptosFisico}/11
                    </strong>
                  </div>
                )}
              </div>
              <p className="text-[11px] sm:text-sm font-semibold text-white leading-tight mt-0.5">
                {opponent.bossModifierDescription}
              </p>
            </div>
          </div>

          {opponent.bossModifier === 'BARRO_FISICO_60' && (
            <div className="hidden sm:block px-3 py-1.5 rounded-xl bg-black/45 border border-white/20 font-mono-tabular text-xs shrink-0">
              Aptos: <strong className={aptosFisico >= 9 ? 'text-[#34d399]' : 'text-[#ffd700]'}>{aptosFisico}/11</strong>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
