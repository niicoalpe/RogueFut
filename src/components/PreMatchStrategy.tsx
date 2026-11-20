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
      <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-white/20 bg-black/40 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-14 h-14 rounded-2xl bg-slate-950 border-2 flex items-center justify-center shrink-0"
            style={{
              borderColor: rivalTheme.primaryColor,
            }}
          >
            <RivalCrest
              theme={rivalTheme}
              isBoss={opponent.matchType === 'jefe'}
              size={38}
              idPrefix="prematch-crest"
            />
          </div>
          <div>
            <div className="text-xs font-mono-tabular font-bold uppercase tracking-wider text-[#ffd700]">
              Preparación Táctica ·{' '}
              {run.isInfiniteMode
                ? `Élite Infinita T${run.infiniteSeason}`
                : `${divisionInfo.tierLabel}: ${divisionInfo.name}`}{' '}
              · PARTIDO {run.matchNumber}/{getMatchesInDivision(run.division)}
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white mt-0.5 leading-tight">
              Próximo Rival: {opponent.rivalName}
            </h2>
            <p className="text-xs text-emerald-100/85 mt-0.5 font-mono-tabular flex flex-wrap items-center gap-1.5">
              <span>{MATCH_TYPE_SPANISH[opponent.matchType]}</span>
              <span aria-hidden="true">·</span>
              <span style={{ color: rivalTheme.primaryColor }} className="font-bold">
                {rivalTheme.elementLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{opponent.isHomeGame ? 'En Casa (Local)' : 'Visitante'}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {onOpenAlbum && (
            <button
              type="button"
              onClick={onOpenAlbum}
              className="gpu-layer relative overflow-hidden inline-flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-extrabold rounded-xl border-2 border-[#ffd700] bg-gradient-to-b from-[#422006] via-[#2b1806] to-[#1a0f04] text-[#fde047] shadow-[0_3px_10px_rgba(0,0,0,0.45)] cursor-pointer whitespace-nowrap shrink-0 flex-1 sm:flex-initial hover:opacity-95"
            >
              <span
                aria-hidden="true"
                className="gpu-layer pointer-events-none absolute inset-y-0 -left-8 w-8 bg-gradient-to-r from-transparent via-[#ffd700]/35 to-transparent skew-x-[-22deg] animate-logo-glint"
              />
              <BookOpen className="relative z-10 w-4 h-4 text-[#ffd700] shrink-0" aria-hidden="true" />
              <span className="relative z-10">Álbum del Míster</span>
            </button>
          )}
          <button
            type="button"
            onClick={onStartMatch}
            className="arcade-btn-emerald inline-flex items-center gap-2.5 px-6 py-3.5 text-base font-bold rounded-xl cursor-pointer w-full sm:w-auto justify-center whitespace-nowrap shrink-0"
          >
            <Play className="w-5 h-5 fill-current" aria-hidden="true" />
            Saltar al Césped · Jugar Partido
          </button>
        </div>
      </div>

      {/* Informe del Rival + Plantilla */}
      <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5 border-b border-white/15 bg-black/20">
        <div className="p-3.5 rounded-xl bg-black/35 border border-white/15">
          <div className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
            <Swords className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />
            Barra Rival Base
          </div>
          <div className="font-display text-3xl font-bold tabular-nums text-[#ffd700] mt-1">
            {Math.round(matchState.barraRivalBase)}
          </div>
          <div className="text-[11px] text-emerald-100/80 mt-0.5 font-mono-tabular">
            {matchState.maletinApplied
              ? `El Maletín aplicado (orig. ${Math.round(
                  matchState.kickoffBarraOriginal ?? matchState.barraRivalBase
                )})`
              : 'Variación en duelo: ±10%'}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-black/35 border border-white/15">
          <div className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-[#ff6b6b]" aria-hidden="true" />
            Goles Rival Estimados
          </div>
          <div className="font-display text-3xl font-bold tabular-nums text-[#ff6b6b] mt-1">
            {opponent.golesRivalHint}
          </div>
          <div className="text-[11px] text-emerald-100/80 mt-0.5 font-mono-tabular">
            4 ocasiones de ataque + prórroga si hay empate
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-black/35 border border-white/15">
          <div className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-[#00f0ff]" aria-hidden="true" />
            Efectivos en tu Once (11)
          </div>
          <div className="flex items-center gap-2 mt-2 font-mono-tabular text-xs font-extrabold">
            <span className="px-2 py-0.5 rounded bg-yellow-400 text-slate-950">
              {countByPos.POR} POR
            </span>
            <span className="px-2 py-0.5 rounded bg-blue-500 text-white">
              {countByPos.DEF} DEF
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950">
              {countByPos.MED} MED
            </span>
            <span className="px-2 py-0.5 rounded bg-red-500 text-white">
              {countByPos.DEL} DEL
            </span>
          </div>
          <div className="text-[11px] text-emerald-100/75 mt-1.5">
            Toca un Perk arriba para inspeccionar o vender.
          </div>
        </div>
      </div>

      {/* Selector de Formación Táctica */}
      <div className="p-4 sm:p-6 bg-black/30 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />
            <h3 className="font-display text-2xl font-bold text-white">
              Elige tu Formación Táctica
            </h3>
          </div>
          <span className="text-xs font-mono-tabular text-emerald-200/85">
            Activa: <strong className="text-[#00f0ff]">{FORMATIONS[formation].label}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {FORMATION_ORDER.map((fId) => {
            const spec = FORMATIONS[fId];
            const isSelected = formation === fId;
            const icon =
              fId === '5-3-2' ? (
                <Shield className="w-4 h-4 text-sky-400" aria-hidden="true" />
              ) : fId === '4-3-3' ? (
                <Swords className="w-4 h-4 text-rose-400" aria-hidden="true" />
              ) : fId === '3-5-2' ? (
                <Zap className="w-4 h-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Layers className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              );

            const readiness =
              fId === '5-3-2'
                ? `${countByPos.DEF} DEF disponibles`
                : fId === '4-3-3'
                ? `${countByPos.DEL} DEL disponibles`
                : fId === '3-5-2'
                ? `${countByPos.MED} MED disponibles`
                : 'Sin requisitos posicionales';

            return (
              <button
                key={fId}
                type="button"
                onClick={() => onSelectFormation(fId)}
                className={`gpu-layer text-left p-3.5 rounded-xl border-2 transition-[transform,border-color,background-color] duration-150 cursor-pointer flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'bg-emerald-950/90 border-[#ffd700] ring-2 ring-[#ffd700]/70 -translate-y-0.5'
                    : 'bg-slate-950/75 border-white/15 hover:border-white/40'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-display text-2xl font-extrabold text-white leading-none">
                      {icon}
                      {fId}
                    </span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#ffd700] text-slate-950 text-[10px] font-mono-tabular font-black">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        ACTIVA
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-[#00f0ff] mt-1">
                    {spec.label.replace(`${fId} `, '').replace(/[()]/g, '')}
                  </div>
                  <p className="text-xs text-slate-200 mt-1.5 leading-snug">
                    {spec.summary}
                  </p>
                </div>

                <div className="pt-2 border-t border-white/10 text-[11px] font-mono-tabular text-emerald-200/80">
                  {readiness}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Anuncio de Modificador de Jefe */}
      {opponent.bossModifier !== 'NONE' && (
        <div className="p-4 sm:p-5 bg-gradient-to-r from-[#4c1d95]/65 via-[#7c2d12]/55 to-[#4c1d95]/65 border-t border-amber-400/50 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ffd700] text-slate-950 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display text-2xl font-bold text-[#ffd700]">
                {opponent.bossModifierTitle}
              </div>
              <p className="text-sm font-semibold text-white mt-0.5">
                {opponent.bossModifierDescription}
              </p>
            </div>
          </div>

          {opponent.bossModifier === 'BARRO_FISICO_60' && (
            <div className="px-4 py-2 rounded-xl bg-black/45 border border-white/20 font-mono-tabular text-xs">
              Cromos aptos en tu Once:{' '}
              <strong className={aptosFisico >= 9 ? 'text-[#34d399]' : 'text-[#ffd700]'}>
                {aptosFisico}/11 con Físico &ge; 60
              </strong>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
