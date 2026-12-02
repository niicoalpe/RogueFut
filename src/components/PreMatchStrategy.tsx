import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Layers,
  Lock,
  Play,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import {
  SQUAD_SIZE,
  canChooseStarterFormation,
  getDivisionInfo,
  getLocalizedFormationText,
  getMatchesInDivision,
  resolveRivalTheme,
} from '../core';
import { FormationId, PlayerCard, Position, RunState } from '../core/types';
import { useMobileLandscape } from '../utils/device';
import { DailyDispatchCard } from './DailyMutatorBanner';
import { PerksMedalRack } from './PerksMedalRack';
import { RivalCrest } from './RivalCrest';

export type PreMatchLang = 'es' | 'en';

export const YOUR_XI_TEXTS: Record<
  PreMatchLang,
  {
    title: string;
    formationPrefix: string;
    cardsUnit: string;
    positions: Record<
      'POR' | 'DEF' | 'MED' | 'DEL',
      { short: string; full: string }
    >;
  }
> = {
  es: {
    title: 'Tu Once',
    formationPrefix: 'Formación',
    cardsUnit: 'cromos',
    positions: {
      POR: { short: 'POR', full: 'Porteros' },
      DEF: { short: 'DEF', full: 'Defensas' },
      MED: { short: 'MED', full: 'Medios' },
      DEL: { short: 'DEL', full: 'Delanteros' },
    },
  },
  en: {
    title: 'Your XI',
    formationPrefix: 'Formation',
    cardsUnit: 'cards',
    positions: {
      POR: { short: 'GK', full: 'Goalkeepers' },
      DEF: { short: 'DEF', full: 'Defenders' },
      MED: { short: 'MID', full: 'Midfielders' },
      DEL: { short: 'FWD', full: 'Forwards' },
    },
  },
};

const LINE_BADGE_CONFIG = [
  {
    pos: 'POR' as const,
    badgeClass: 'bg-yellow-300 text-slate-950 border border-yellow-100/80',
  },
  {
    pos: 'DEF' as const,
    badgeClass: 'bg-blue-600 text-white border border-blue-400/75',
  },
  {
    pos: 'MED' as const,
    badgeClass: 'bg-amber-500 text-slate-950 border border-amber-200/80',
  },
  {
    pos: 'DEL' as const,
    badgeClass: 'bg-red-600 text-white border border-red-400/75',
  },
] as const;

const POSITION_BADGE_MAP: Record<Position, string> = {
  POR: LINE_BADGE_CONFIG[0].badgeClass,
  DEF: LINE_BADGE_CONFIG[1].badgeClass,
  MED: LINE_BADGE_CONFIG[2].badgeClass,
  DEL: LINE_BADGE_CONFIG[3].badgeClass,
};

const Y_PRESETS: Record<number, readonly number[]> = {
  1: [50],
  2: [33, 67],
  3: [22, 50, 78],
  4: [16, 39, 61, 84],
  5: [12, 31, 50, 69, 88],
};

function getShortSurname(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  return parts[parts.length - 1];
}

interface PitchNode {
  card: PlayerCard;
  xPct: number;
  yPct: number;
}

function getLineXPct(slotPos: Position, idx: number, count: number): number {
  if (slotPos === 'POR') return 9;
  if (slotPos === 'DEF') {
    return count >= 4 && (idx === 0 || idx === count - 1) ? 32 : 27.5;
  }
  if (slotPos === 'MED') {
    return count >= 4 && (idx === 0 || idx === count - 1) ? 59 : 54.5;
  }
  // DEL
  if (count === 3) {
    return idx === 1 ? 86 : 80.5;
  }
  return 83;
}

/**
 * Purely visual placement of the 11 squad cards onto the horizontal tactical pitch
 * according to the selected formation. Does not mutate RunState or match engine.
 */
function buildPitchNodes(squad: PlayerCard[], _formation: FormationId): PitchNode[] {
  // v2.8.0: la formación es el mazo inicial real; se dibuja la plantilla tal cual
  // (cada cromo en su línea natural, sin jugadores fuera de sitio).
  const activeSquad = squad.slice(0, SQUAD_SIZE);
  const buckets: Record<Position, PlayerCard[]> = {
    POR: [],
    DEF: [],
    MED: [],
    DEL: [],
  };
  for (const card of activeSquad) {
    buckets[card.position].push(card);
  }
  const lineOrder: readonly Position[] = ['POR', 'DEF', 'MED', 'DEL'];
  for (const pos of lineOrder) {
    buckets[pos].sort((a, b) => b.attributes.calidad - a.attributes.calidad);
  }
  const nodes: PitchNode[] = [];
  for (const pos of lineOrder) {
    const cards = buckets[pos];
    const count = cards.length;
    if (count === 0) continue;
    const ys = Y_PRESETS[count];
    cards.forEach((card, idx) => {
      const yPct = ys ? ys[idx] : 12 + (idx * 76) / Math.max(1, count - 1);
      const xPct = getLineXPct(pos, idx, count);
      nodes.push({ card, xPct, yPct });
    });
  }
  return nodes;
}

interface TacticalPitchBoardProps {
  squad: PlayerCard[];
  formation: FormationId;
  lang: PreMatchLang;
}

/**
 * Horizontal tactical pitch board for PC and landscape tablet (>= 1024px)
 * displaying the 11 squad players arranged by the active formation.
 */
const TacticalPitchBoard: React.FC<TacticalPitchBoardProps> = ({ squad, formation, lang }) => {
  const nodes = buildPitchNodes(squad, formation);
  const posLabels = YOUR_XI_TEXTS[lang].positions;

  return (
    <div className="hidden pc:flex pc:flex-col pc:flex-1 pc:min-h-0 px-5 py-[clamp(6px,1dvh,12px)] border-b border-white/15 bg-black/15 gap-1.5 overflow-hidden">
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <Layers className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" aria-hidden="true" />
          <span className="font-display text-sm pc:text-[clamp(0.85rem,1.6dvh,1.05rem)] font-bold text-white leading-none">
            Pizarra Táctica
          </span>
        </div>
        <span className="text-[11px] font-mono-tabular text-emerald-200/85 truncate">
          {getLocalizedFormationText(formation, lang).label} · <strong className="text-[#ffd700]">{nodes.length}/11</strong>
        </span>
      </div>

      <div
        aria-label={`Pizarra táctica ${formation}`}
        className="relative flex-1 min-h-[150px] w-full rounded-xl border border-emerald-300/30 overflow-hidden shadow-[inset_0_0_24px_rgba(0,0,0,0.45)]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, rgba(16, 102, 57, 0.92) 0%, rgba(16, 102, 57, 0.92) 10%, rgba(13, 86, 48, 0.92) 10%, rgba(13, 86, 48, 0.92) 20%)',
        }}
      >
        {/* Líneas del campo horizontal */}
        <svg
          viewBox="0 0 1000 400"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <g fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2.5">
            {/* Borde del campo */}
            <rect x="16" y="14" width="968" height="372" rx="8" />
            {/* Línea de medio campo y círculo central */}
            <line x1="500" y1="14" x2="500" y2="386" />
            <circle cx="500" cy="200" r="58" />
            <circle cx="500" cy="200" r="3.5" fill="rgba(255,255,255,0.4)" />
            {/* Área izquierda (propia) */}
            <rect x="16" y="88" width="128" height="224" />
            <rect x="16" y="142" width="46" height="116" />
            <path d="M 144 152 A 54 54 0 0 1 144 248" />
            <circle cx="102" cy="200" r="3" fill="rgba(255,255,255,0.4)" />
            {/* Área derecha (ataque) */}
            <rect x="856" y="88" width="128" height="224" />
            <rect x="938" y="142" width="46" height="116" />
            <path d="M 856 152 A 54 54 0 0 0 856 248" />
            <circle cx="898" cy="200" r="3" fill="rgba(255,255,255,0.4)" />
            {/* Porterías */}
            <rect x="4" y="166" width="12" height="68" stroke="rgba(255,255,255,0.45)" />
            <rect x="984" y="166" width="12" height="68" stroke="rgba(255,255,255,0.45)" />
          </g>
        </svg>

        {/* 11 Nodos de plantilla */}
        {nodes.map(({ card, xPct, yPct }) => (
          <div
            key={card.id}
            title={`${card.name} (${posLabels[card.position].short}) · CAL ${card.attributes.calidad}`}
            style={{
              left: `${xPct}%`,
              top: `${yPct}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-300 ease-out z-10 max-w-[155px]"
          >
            <div className="flex items-center gap-1 px-1.5 py-0.5 [@media(min-height:860px)]:px-2 [@media(min-height:860px)]:py-1 rounded-lg bg-slate-950/90 border border-white/25 shadow-[0_3px_10px_rgba(0,0,0,0.55)] backdrop-blur-[2px]">
              <span
                className={`px-1 py-0.5 rounded text-[9.5px] [@media(min-height:860px)]:text-[10.5px] font-mono-tabular font-black leading-none shrink-0 ${POSITION_BADGE_MAP[card.position]}`}
              >
                {posLabels[card.position].short}
              </span>
              <span className="font-display text-[11px] [@media(min-height:860px)]:text-xs font-bold text-white leading-none truncate max-w-[78px]">
                {getShortSurname(card.name)}
              </span>
              <span className="font-mono-tabular text-[11px] [@media(min-height:860px)]:text-xs font-black text-[#ffd700] leading-none tabular-nums shrink-0 pl-0.5 border-l border-white/15">
                {card.attributes.calidad}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface PreMatchStrategyProps {
  run: RunState;
  lang?: PreMatchLang;
  onSelectFormation?: (formation: FormationId) => void;
  onStartMatch: () => void;
  onOpenAlbum?: () => void;
  onReorderPerks?: (fromIndex: number, toIndex: number) => void;
  onSellPerk?: (slotIndex: number) => void;
}

const FORMATION_ORDER: FormationId[] = ['4-4-2', '5-3-2', '4-3-3', '3-5-2'];

const MATCH_TYPE_SPANISH = {
  normal: 'Partido de Liga',
  'mini-jefe': 'Mini-Jefe',
  jefe: 'Jefe de División',
} as const;

const parseGolesHint = (hint: string) => {
  const m = hint.match(/^([0-9]+\s*-\s*[0-9]+)\s*(.*)$/);
  if (m) {
    return {
      score: m[1],
      label: m[2]?.trim() || 'goles',
    };
  }
  return { score: hint, label: '' };
};

export const PreMatchStrategy: React.FC<PreMatchStrategyProps> = ({
  run,
  lang = 'es',
  onSelectFormation,
  onStartMatch,
  onOpenAlbum,
  onReorderPerks,
  onSellPerk,
}) => {
  const isMobileLandscape = useMobileLandscape();
  const xiTexts = YOUR_XI_TEXTS[lang];
  const { opponent, matchState, squad, formation } = run;
  const canSelectFormation = Boolean(
    onSelectFormation && canChooseStarterFormation(run)
  );
  const displayedFormations: readonly FormationId[] = canSelectFormation
    ? FORMATION_ORDER
    : [formation];
  const formationLockNotice =
    lang === 'en'
      ? 'Locks for the entire run when you press "Play Match".'
      : 'Quedará bloqueada toda la carrera al pulsar «Jugar Partido».';
  const formationLockedBadge =
    lang === 'en' ? 'Locked for the run' : 'Bloqueada toda la run';
  const divisionInfo = getDivisionInfo(run.division);
  const aptosFisico = squad.filter((c) => c.attributes.fisico >= 60).length;
  const rivalTheme = resolveRivalTheme(opponent);
  const golesData = parseGolesHint(opponent.golesRivalHint);

  const countByPos: Record<'POR' | 'DEF' | 'MED' | 'DEL', number> = {
    POR: squad.filter((c) => c.position === 'POR').length,
    DEF: squad.filter((c) => c.position === 'DEF').length,
    MED: squad.filter((c) => c.position === 'MED').length,
    DEL: squad.filter((c) => c.position === 'DEL').length,
  };
  const regularChances = matchState.chancesRegularTotal;

  const divisionTag = run.isInfiniteMode
    ? `ÉLITE T${run.infiniteSeason}`
    : divisionInfo.tierLabel.toUpperCase();
  const matchTag = `P${run.matchNumber}/${getMatchesInDivision(run.division)}`;
  const previaHeaderLabel = `PREVIA · ${divisionTag} · ${matchTag}`;

  return (
    <section
      aria-label="Estrategia Pre-Partido"
      className={
        isMobileLandscape
          ? 'relative flex-1 min-h-0 flex flex-col justify-between rounded-2xl border-2 border-white/25 bg-[#0b3d22]/90 shadow-[0_14px_32px_rgba(0,0,0,0.5)] overflow-hidden'
          : 'relative flex-1 min-h-0 flex flex-col justify-between rounded-2xl border-2 border-white/25 bg-[#0b3d22]/90 shadow-[0_14px_32px_rgba(0,0,0,0.5)] overflow-hidden md:flex-initial md:block pc:flex-1 pc:min-h-0 pc:flex pc:flex-col pc:justify-between'
      }
    >
      {isMobileLandscape ? (
        /* ============================================================== */
        /* VISTA MÓVIL HORIZONTAL (2 columnas, scroll interno, CTA fijo)  */
        /* ============================================================== */
        <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,45fr)_minmax(0,55fr)] overflow-hidden">
          {/* Columna Izquierda: Rival, datos clave y modificador de jefe */}
          <div className="min-h-0 flex flex-col justify-between gap-2 p-2.5 border-r border-white/15 bg-black/25 overflow-y-auto overscroll-contain no-scrollbar">
            <div className="flex items-center gap-2.5 min-w-0 shrink-0">
              <div
                className="w-12 h-12 rounded-xl bg-slate-950/85 border-2 flex items-center justify-center shrink-0"
                style={{
                  borderColor: rivalTheme.primaryColor,
                  boxShadow: `0 0 14px ${rivalTheme.primaryColor}44`,
                }}
              >
                <RivalCrest
                  theme={rivalTheme}
                  isBoss={opponent.matchType === 'jefe'}
                  size={34}
                  idPrefix="prematch-crest-mland"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-[#ffd700] truncate">
                  {previaHeaderLabel}
                </div>
                <h2 className="font-display text-lg font-black text-white leading-tight truncate">
                  {opponent.rivalName}
                </h2>
                <p className="text-[11px] text-emerald-100/90 font-mono-tabular flex flex-wrap items-center gap-1 leading-tight">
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

            {/* Despacho del Día (Reto Diario) */}
            {run.isDailyChallenge && run.dailyChallenge && (
              <DailyDispatchCard
                dailyMeta={run.dailyChallenge}
                lang={lang}
                variant="compact"
                className="shrink-0"
              />
            )}

            {/* 3 tarjetas de datos en horizontal */}
            <div data-tutorial="prematch-rival" className="grid grid-cols-3 gap-1.5 shrink-0 items-stretch">
              <div className="p-2 rounded-xl bg-black/40 border border-white/15 flex flex-col justify-between gap-0.5 min-w-0">
                <div className="text-[11px] font-semibold text-emerald-200 flex items-center gap-1 leading-tight">
                  <Swords className="w-3.5 h-3.5 text-[#ffd700] shrink-0" aria-hidden="true" />
                  <span className="truncate">Barra</span>
                </div>
                <div className="font-display text-xl font-black tabular-nums text-[#ffd700] leading-none my-0.5">
                  {Math.round(matchState.barraRivalBase)}
                </div>
                <div className="text-[11px] text-emerald-100/75 font-mono-tabular leading-tight truncate">
                  {matchState.maletinApplied ? 'Maletín' : '±10% var.'}
                </div>
              </div>

              <div className="p-2 rounded-xl bg-black/40 border border-white/15 flex flex-col justify-between gap-0.5 min-w-0">
                <div className="text-[11px] font-semibold text-emerald-200 flex items-center gap-1 leading-tight">
                  <Shield className="w-3.5 h-3.5 text-[#ff6b6b] shrink-0" aria-hidden="true" />
                  <span className="truncate">Goles</span>
                </div>
                <div className="font-display text-xl font-black tabular-nums text-[#ff6b6b] leading-none my-0.5">
                  {golesData.score}
                </div>
                <div className="text-[11px] text-emerald-100/75 font-mono-tabular leading-tight truncate">
                  {golesData.label || `${regularChances} ocasiones`}
                </div>
              </div>

              <div className="p-2 rounded-xl bg-black/40 border border-white/15 flex flex-col justify-between gap-0.5 min-w-0">
                <div className="text-[11px] font-semibold text-emerald-200 flex items-center gap-1 leading-tight">
                  <Layers className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" aria-hidden="true" />
                  <span className="truncate">{xiTexts.title}</span>
                </div>
                <div className="grid grid-cols-2 gap-0.5 font-mono-tabular text-[11px] font-extrabold my-0.5">
                  <span className="px-0.5 py-0.5 rounded bg-yellow-400 text-slate-950 text-center leading-none">
                    {countByPos.POR}P
                  </span>
                  <span className="px-0.5 py-0.5 rounded bg-blue-500 text-white text-center leading-none">
                    {countByPos.DEF}D
                  </span>
                  <span className="px-0.5 py-0.5 rounded bg-amber-500 text-slate-950 text-center leading-none">
                    {countByPos.MED}M
                  </span>
                  <span className="px-0.5 py-0.5 rounded bg-red-500 text-white text-center leading-none">
                    {countByPos.DEL}A
                  </span>
                </div>
                <div className="text-[11px] text-emerald-100/75 font-mono-tabular leading-tight truncate">
                  11 titular
                </div>
              </div>
            </div>

            {/* Talentos equipados o Modificador de Jefe */}
            {opponent.bossModifier !== 'NONE' && (
              <div className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#4c1d95]/75 via-[#7c2d12]/65 to-[#4c1d95]/75 border border-amber-400/50 flex items-start gap-2 shrink-0">
                <div className="w-5 h-5 rounded-md bg-[#ffd700] text-slate-950 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-display text-xs font-bold text-[#ffd700] leading-tight">
                      {opponent.bossModifierTitle}
                    </span>
                    {opponent.bossModifier === 'BARRO_FISICO_60' && (
                      <span className="font-mono-tabular text-[11px] text-emerald-200 shrink-0">
                        Aptos:{' '}
                        <strong className={aptosFisico >= 9 ? 'text-[#34d399]' : 'text-[#ffd700]'}>
                          {aptosFisico}/11
                        </strong>
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-white/90 leading-snug">
                    {opponent.bossModifierDescription}
                  </p>
                </div>
              </div>
            )}

            <div className="shrink-0">
              <PerksMedalRack
                perks={run.perks}
                maxSlots={run.maxPerkSlots}
                lang={lang}
                compactEmbedded
                isHomeGame={opponent.isHomeGame}
                bossModifier={opponent.bossModifier}
                totalRunGoals={run.totalGoalsScored}
                onReorderPerks={onReorderPerks}
                onSellPerk={onSellPerk}
              />
            </div>
          </div>

          {/* Columna Derecha: Formación 2x2 desplazable + Botones siempre visibles */}
          <div className="min-h-0 flex flex-col justify-between p-2.5 gap-2 overflow-hidden">
            <div data-tutorial="prematch-formation" className="flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#ffd700] shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-sm font-bold text-white leading-none">
                    Formación Táctica
                  </h3>
                </div>
                <span className="text-[11px] font-mono-tabular text-emerald-200/85 inline-flex items-center gap-1">
                  {!canSelectFormation && <Lock className="w-3 h-3 text-amber-300 shrink-0" aria-hidden="true" />}
                  {canSelectFormation ? 'Activa:' : 'Fija:'}{' '}
                  <strong className="text-[#00f0ff]">{formation}</strong>
                </span>
              </div>

              {canSelectFormation && (
                <p className="text-[10.5px] font-semibold text-amber-200/95 bg-amber-950/50 border border-amber-400/35 rounded-lg px-2 py-1 leading-snug flex items-center gap-1.5">
                  <Lock className="w-3 h-3 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>{formationLockNotice}</span>
                </p>
              )}

              <div className={`grid gap-1.5 ${canSelectFormation ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {displayedFormations.map((fId) => {
                  const spec = getLocalizedFormationText(fId, lang);
                  const isSelected = formation === fId;
                  const icon =
                    fId === '5-3-2' ? (
                      <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                    ) : fId === '4-3-3' ? (
                      <Swords className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
                    ) : fId === '3-5-2' ? (
                      <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                    );

                  const cardBody = (
                    <>
                      <div className="flex items-start justify-between gap-1 w-full">
                        <span className="inline-flex items-center gap-1 font-display text-xs font-bold text-white leading-tight">
                          {icon}
                          <span>{spec.label}</span>
                        </span>
                        {isSelected && (
                          <CheckCircle2 className="w-4 h-4 text-[#ffd700] shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <div className="text-[11px] font-medium text-emerald-100/90 mt-1 leading-snug break-words">
                        {spec.summary}
                      </div>
                    </>
                  );

                  const cardClass = `gpu-layer text-left px-2.5 py-2 rounded-xl border-2 transition-[transform,border-color,background-color] duration-150 flex flex-col justify-start min-h-[64px] min-w-0 ${
                    isSelected
                      ? 'bg-emerald-950/95 border-[#ffd700] ring-1 ring-[#ffd700]/70 shadow-[0_0_12px_rgba(255,215,0,0.2)]'
                      : 'bg-slate-950/75 border-white/15 hover:border-white/40'
                  }`;

                  return canSelectFormation && onSelectFormation ? (
                    <button
                      key={fId}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onSelectFormation(fId)}
                      className={`${cardClass} cursor-pointer`}
                    >
                      {cardBody}
                    </button>
                  ) : (
                    <div
                      key={fId}
                      aria-label={`Formación inicial bloqueada ${fId}`}
                      className={cardClass}
                    >
                      {cardBody}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="shrink-0 pt-2 border-t border-white/15 flex items-center gap-2">
              {onOpenAlbum && (
                <button
                  type="button"
                  onClick={onOpenAlbum}
                  className="min-h-[42px] px-3 py-2 rounded-xl border-2 border-[#ffd700] bg-gradient-to-b from-[#422006] via-[#2b1806] to-[#1a0f04] text-[#fde047] font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer shadow-[0_3px_10px_rgba(0,0,0,0.45)] active:scale-95 transition-transform"
                >
                  <BookOpen className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />
                  <span>Álbum</span>
                </button>
              )}
              <button
                type="button"
                data-tutorial="prematch-play"
                onClick={onStartMatch}
                className="arcade-btn-emerald flex-1 min-h-[42px] px-4 py-2 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_4px_16px_rgba(16,185,129,0.35)] active:scale-[0.98] transition-transform whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Jugar Partido</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* ============================================================== */}
          {/* VISTA MÓVIL VERTICAL (Elástica, 100% altura bajo cabecera)     */}
          {/* ============================================================== */}
          <div className="flex-1 min-h-0 flex flex-col justify-between md:hidden">
        {/* ZONA 1: RIVAL (Arriba - Disposición horizontal compacta en móvil vertical) */}
        <div
          className="shrink-0 pt-1.5 pb-1 px-2.5 flex flex-col gap-1.5 border-b border-white/10 bg-black/25"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Escudo compacto a la izquierda */}
            <div
              className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-slate-950/85 border-2 flex items-center justify-center shrink-0"
              style={{
                borderColor: rivalTheme.primaryColor,
                boxShadow: `0 0 12px ${rivalTheme.primaryColor}44, inset 0 0 8px ${rivalTheme.primaryColor}28`,
              }}
            >
              <RivalCrest
                theme={rivalTheme}
                isBoss={opponent.matchType === 'jefe'}
                size={40}
                className="w-[74%] h-[74%] object-contain"
                idPrefix="prematch-crest-mobile"
              />
            </div>

            {/* Nombre + tipo de partido + estadio a la derecha */}
            <div className="min-w-0 flex-1 text-left">
              <div className="text-[10px] font-mono-tabular font-bold uppercase tracking-wider text-[#ffd700] leading-none">
                {previaHeaderLabel}
              </div>
              <h2 className="font-display text-lg sm:text-xl font-black text-white leading-tight truncate mt-0.5">
                {opponent.rivalName}
              </h2>
              <p className="text-[11px] text-emerald-100/90 font-mono-tabular flex flex-wrap items-center gap-1 mt-0.5 leading-tight">
                <span>{MATCH_TYPE_SPANISH[opponent.matchType]}</span>
                <span aria-hidden="true">·</span>
                <span style={{ color: rivalTheme.primaryColor }} className="font-bold inline-flex items-center gap-1">
                  <span
                    className="inline-block w-1.5 h-1.5 rounded-full"
                    style={{
                      backgroundColor: rivalTheme.primaryColor,
                      boxShadow: `0 0 6px ${rivalTheme.primaryColor}`,
                    }}
                  />
                  {rivalTheme.elementLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>{opponent.isHomeGame ? 'Local' : 'Visitante'}</span>
              </p>
            </div>
          </div>

          {/* Despacho del Día (Reto Diario) */}
          {run.isDailyChallenge && run.dailyChallenge && (
            <DailyDispatchCard
              dailyMeta={run.dailyChallenge}
              lang={lang}
              variant="compact"
              className="shrink-0"
            />
          )}

          {/* Alerta de Modificador de Jefe en móvil si existe */}
          {opponent.bossModifier !== 'NONE' && (
            <div className="w-full px-2 py-1 rounded-xl bg-gradient-to-r from-[#4c1d95]/75 via-[#7c2d12]/65 to-[#4c1d95]/75 border border-amber-400/50 flex items-center gap-2 shrink-0 text-left">
              <div className="w-5 h-5 rounded-md bg-[#ffd700] text-slate-950 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display text-xs font-bold text-[#ffd700] truncate">
                    {opponent.bossModifierTitle}
                  </span>
                  {opponent.bossModifier === 'BARRO_FISICO_60' && (
                    <span className="font-mono-tabular text-[11px] text-emerald-200 shrink-0">
                      Aptos: <strong className={aptosFisico >= 9 ? 'text-[#34d399]' : 'text-[#ffd700]'}>{aptosFisico}/11</strong>
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-white/90 leading-tight line-clamp-2">
                  {opponent.bossModifierDescription}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ZONA 2: CENTRO (Datos y Formación 2x2 sin scroll en móvil vertical) */}
        <div className="flex-1 min-h-0 flex flex-col justify-evenly py-1.5 px-2.5 gap-2 overflow-hidden">
          {/* DATOS: 3 tarjetas compactas con números grandes */}
          <div data-tutorial="prematch-rival" className="grid grid-cols-3 gap-1.5 sm:gap-2 shrink-0 items-stretch">
            {/* Barra Rival */}
            <div className="p-2 rounded-xl bg-black/40 border border-white/15 flex flex-col justify-between gap-0.5 h-full min-w-0">
              <div className="text-[11px] sm:text-xs font-semibold text-emerald-200 flex items-center gap-1 leading-tight">
                <Swords className="w-3.5 h-3.5 text-[#ffd700] shrink-0" aria-hidden="true" />
                <span className="truncate">Barra Rival</span>
              </div>
              <div
                className="font-display font-black tabular-nums text-[#ffd700] leading-tight my-auto whitespace-nowrap"
                style={{ fontSize: 'clamp(22px, 3.8dvh, 32px)' }}
              >
                {Math.round(matchState.barraRivalBase)}
              </div>
              <div className="text-[10px] sm:text-xs text-emerald-100/75 font-mono-tabular leading-tight truncate">
                {matchState.maletinApplied ? 'Maletín aplicado' : 'Variación: ±10%'}
              </div>
            </div>

            {/* Goles Rival */}
            <div className="p-2 rounded-xl bg-black/40 border border-white/15 flex flex-col justify-between gap-0.5 h-full min-w-0">
              <div className="text-[11px] sm:text-xs font-semibold text-emerald-200 flex items-center gap-1 leading-tight">
                <Shield className="w-3.5 h-3.5 text-[#ff6b6b] shrink-0" aria-hidden="true" />
                <span className="truncate">Goles Rival</span>
              </div>
              <div className="flex flex-col gap-0.5 my-auto min-w-0">
                <div
                  className="font-display font-black tabular-nums text-[#ff6b6b] leading-tight whitespace-nowrap"
                  style={{ fontSize: 'clamp(22px, 3.8dvh, 32px)' }}
                >
                  {golesData.score}
                </div>
                {golesData.label && (
                  <div className="text-[10px] sm:text-xs text-emerald-100/90 font-mono-tabular leading-tight truncate">
                    {golesData.label}
                  </div>
                )}
              </div>
              <div className="text-[10px] sm:text-xs text-emerald-100/75 font-mono-tabular leading-tight">
                {regularChances} ocasiones
              </div>
            </div>

            {/* Tu Once */}
            <div className="p-2 rounded-xl bg-black/40 border border-white/15 flex flex-col justify-between gap-0.5 h-full min-w-0">
              <div className="text-[11px] sm:text-xs font-semibold text-emerald-200 flex items-center gap-1 leading-tight">
                <Layers className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" aria-hidden="true" />
                <span className="truncate">Tu Once</span>
              </div>
              <div className="grid grid-cols-2 gap-1 my-auto font-mono-tabular text-[10px] sm:text-xs font-extrabold">
                <span className="px-1 py-0.5 rounded bg-yellow-400 text-slate-950 text-center leading-none">
                  {countByPos.POR} POR
                </span>
                <span className="px-1 py-0.5 rounded bg-blue-500 text-white text-center leading-none">
                  {countByPos.DEF} DEF
                </span>
                <span className="px-1 py-0.5 rounded bg-amber-500 text-slate-950 text-center leading-none">
                  {countByPos.MED} MED
                </span>
                <span className="px-1 py-0.5 rounded bg-red-500 text-white text-center leading-none">
                  {countByPos.DEL} DEL
                </span>
              </div>
              <div className="text-[10px] sm:text-xs text-emerald-100/75 font-mono-tabular leading-tight">
                11 titulares
              </div>
            </div>
          </div>

          {/* FORMACIÓN TÁCTICA: 4 seleccionables en Partido 1 de Carrera, bloqueada después */}
          <div data-tutorial="prematch-formation" className="shrink-0 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#ffd700] shrink-0" aria-hidden="true" />
                <h3 className="font-display text-sm sm:text-base font-bold text-white leading-none">
                  Formación Táctica
                </h3>
              </div>
              {!canSelectFormation && (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-mono-tabular text-amber-200/90">
                  <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{formationLockedBadge}</span>
                </span>
              )}
            </div>

            {canSelectFormation && (
              <p className="text-[11px] font-semibold text-amber-200/95 bg-amber-950/50 border border-amber-400/35 rounded-lg px-2.5 py-1 leading-snug flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-amber-300 shrink-0" aria-hidden="true" />
                <span>{formationLockNotice}</span>
              </p>
            )}

            <div
              className={`grid gap-1.5 sm:gap-2 auto-rows-fr items-stretch ${
                canSelectFormation ? 'grid-cols-2 grid-rows-2' : 'grid-cols-1'
              }`}
            >
              {displayedFormations.map((fId) => {
                const spec = getLocalizedFormationText(fId, lang);
                const isSelected = formation === fId;
                const icon =
                  fId === '5-3-2' ? (
                    <Shield className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                  ) : fId === '4-3-3' ? (
                    <Swords className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                  ) : fId === '3-5-2' ? (
                    <Zap className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <Layers className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  );

                const cardBody = (
                  <>
                    <div className="flex items-start justify-between gap-1 w-full">
                      <span className="inline-flex items-center gap-1 font-display text-xs sm:text-sm font-bold text-white leading-tight">
                        {icon}
                        <span>{spec.label}</span>
                      </span>
                      {isSelected && (
                        <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#ffd700] shrink-0" aria-hidden="true" />
                      )}
                    </div>
                    <div className="text-[11px] sm:text-xs font-medium text-emerald-100/90 mt-1 leading-snug break-words">
                      {spec.summary}
                    </div>
                  </>
                );

                const cardClass = `gpu-layer text-left px-2 py-1.5 sm:px-2.5 sm:py-2 rounded-xl border-2 transition-[transform,border-color,background-color] duration-150 flex flex-col justify-start h-full min-h-[clamp(62px,8.5dvh,84px)] min-w-0 ${
                  isSelected
                    ? 'bg-emerald-950/95 border-[#ffd700] ring-1 ring-[#ffd700]/70 shadow-[0_0_12px_rgba(255,215,0,0.2)]'
                    : 'bg-slate-950/75 border-white/15 hover:border-white/40'
                }`;

                return canSelectFormation && onSelectFormation ? (
                  <button
                    key={fId}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectFormation(fId)}
                    className={`${cardClass} cursor-pointer`}
                  >
                    {cardBody}
                  </button>
                ) : (
                  <div
                    key={fId}
                    aria-label={`Formación inicial bloqueada ${fId}`}
                    className={cardClass}
                  >
                    {cardBody}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ZONA 3: ABAJO (Botones fijos con safe-area) */}
        <div className="shrink-0 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] px-2.5 flex items-center gap-2 border-t border-white/15 bg-black/50">
          {onOpenAlbum && (
            <button
              type="button"
              onClick={onOpenAlbum}
              aria-label="Álbum del Míster"
              className="w-12 h-12 sm:w-14 sm:h-14 min-w-[48px] min-h-[48px] rounded-xl border-2 border-[#ffd700] bg-gradient-to-b from-[#422006] via-[#2b1806] to-[#1a0f04] text-[#fde047] flex items-center justify-center shrink-0 cursor-pointer shadow-[0_3px_10px_rgba(0,0,0,0.45)] hover:opacity-95 active:scale-95 transition-transform"
            >
              <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-[#ffd700]" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            data-tutorial="prematch-play"
            onClick={onStartMatch}
            className="arcade-btn-emerald flex-1 h-12 sm:h-14 min-h-[48px] rounded-xl text-base font-bold flex items-center justify-center gap-2.5 cursor-pointer shadow-[0_4px_16px_rgba(16,185,129,0.35)] active:scale-[0.98] transition-transform whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-current" aria-hidden="true" />
            <span>Jugar Partido</span>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* VISTA TABLET Y PC (Escala fluida dentro de 100dvh sin scroll)   */}
      {/* ============================================================== */}
      <div className="hidden md:flex md:flex-col pc:flex-1 pc:min-h-0 pc:justify-between pc:overflow-y-auto pc:no-scrollbar pc-scroll-pane-fallback">
        {/* Cabecera Rival y Botón de Salto al Césped */}
        <div className="px-4 pc:px-5 py-3 pc:py-[clamp(8px,1.25dvh,14px)] border-b border-white/20 bg-black/40 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0 max-w-full">
            <div
              className="w-12 h-12 pc:w-12 pc:h-12 rounded-2xl bg-slate-950 border-2 flex items-center justify-center shrink-0"
              style={{
                borderColor: rivalTheme.primaryColor,
              }}
            >
              <RivalCrest
                theme={rivalTheme}
                isBoss={opponent.matchType === 'jefe'}
                size={32}
                idPrefix="prematch-crest-desktop"
              />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-mono-tabular font-bold uppercase tracking-wider text-[#ffd700] truncate">
                Previa ·{' '}
                {run.isInfiniteMode
                  ? `Élite T${run.infiniteSeason}`
                  : `${divisionInfo.tierLabel}`}{' '}
                · P{run.matchNumber}/{getMatchesInDivision(run.division)}
              </div>
              <h2 className="font-display text-2xl pc:text-[clamp(1.35rem,2.4dvh,1.75rem)] font-bold text-white leading-tight truncate">
                {opponent.rivalName}
              </h2>
              <p className="text-xs text-emerald-100/85 font-mono-tabular flex items-center gap-1.5 leading-tight truncate">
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

          <div className="flex items-center gap-2 shrink-0">
            {onOpenAlbum && (
              <button
                type="button"
                onClick={onOpenAlbum}
                className="tablet-touch-target gpu-layer relative overflow-hidden inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-extrabold rounded-xl border-2 border-[#ffd700] bg-gradient-to-b from-[#422006] via-[#2b1806] to-[#1a0f04] text-[#fde047] shadow-[0_3px_10px_rgba(0,0,0,0.45)] cursor-pointer whitespace-nowrap shrink-0 hover:opacity-95"
              >
                <BookOpen className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />
                <span>Álbum del Míster</span>
              </button>
            )}
            <button
              type="button"
              data-tutorial="prematch-play"
              onClick={onStartMatch}
              className="tablet-touch-target arcade-btn-emerald inline-flex items-center justify-center gap-2 px-6 py-2.5 text-base font-bold rounded-xl cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-5 h-5 fill-current" aria-hidden="true" />
              <span>Jugar Partido</span>
            </button>
          </div>
        </div>

        {/* Despacho del Día (Reto Diario) */}
        {run.isDailyChallenge && run.dailyChallenge && (
          <div className="px-4 pc:px-5 pt-2 pb-1.5 border-b border-white/15 bg-black/30 shrink-0">
            <DailyDispatchCard
              dailyMeta={run.dailyChallenge}
              lang={lang}
              variant="compact"
            />
          </div>
        )}

        {/* Informe del Rival + Plantilla (3 columnas) */}
        <div data-tutorial="prematch-rival" className="p-4 pc:px-5 pc:py-[clamp(8px,1.25dvh,16px)] grid grid-cols-3 gap-3 border-b border-white/15 bg-black/20 shrink-0">
          <div className="p-3 pc:px-3.5 pc:py-[clamp(8px,1.15dvh,14px)] rounded-xl bg-black/35 border border-white/15">
            <div className="text-xs font-semibold text-emerald-200 flex items-center gap-1 leading-tight whitespace-nowrap">
              <Swords className="w-4 h-4 text-[#ffd700] shrink-0" aria-hidden="true" />
              <span>Barra Rival</span>
            </div>
            <div className="font-display text-2xl pc:text-[clamp(1.45rem,2.7dvh,1.9rem)] font-bold tabular-nums text-[#ffd700] leading-tight mt-0.5">
              {Math.round(matchState.barraRivalBase)}
            </div>
            <div className="text-[11px] text-emerald-100/80 mt-0.5 font-mono-tabular">
              {matchState.maletinApplied ? 'Maletín aplicado' : 'Variación: ±10%'}
            </div>
          </div>

          <div className="p-3 pc:px-3.5 pc:py-[clamp(8px,1.15dvh,14px)] rounded-xl bg-black/35 border border-white/15">
            <div className="text-xs font-semibold text-emerald-200 flex items-center gap-1 leading-tight whitespace-nowrap">
              <Shield className="w-4 h-4 text-[#ff6b6b] shrink-0" aria-hidden="true" />
              <span>Goles Rival</span>
            </div>
            <div className="font-display text-2xl pc:text-[clamp(1.45rem,2.7dvh,1.9rem)] font-bold tabular-nums text-[#ff6b6b] leading-tight mt-0.5">
              {opponent.golesRivalHint}
            </div>
            <div className="text-[11px] text-emerald-100/80 mt-0.5 font-mono-tabular">
              {regularChances} ocasiones + prórroga
            </div>
          </div>

          <div className="p-3 pc:px-3.5 pc:py-[clamp(8px,1.15dvh,14px)] rounded-xl bg-black/35 border border-white/15 min-w-0 flex flex-col justify-between gap-1.5">
            <div className="text-xs pc:text-sm font-semibold text-emerald-200 flex items-center gap-1.5 leading-tight whitespace-nowrap">
              <Layers className="w-4 h-4 pc:w-4.5 pc:h-4.5 text-[#00f0ff] shrink-0" aria-hidden="true" />
              <span>{xiTexts.title}</span>
            </div>

            <div className="grid grid-cols-2 gap-1 pc:flex pc:flex-nowrap pc:items-center pc:gap-1.5 font-mono-tabular font-extrabold">
              {LINE_BADGE_CONFIG.map((line, index) => (
                <React.Fragment key={line.pos}>
                  {index > 0 && (
                    <span
                      aria-hidden="true"
                      className="hidden pc:block w-px h-5 bg-white/20 shrink-0"
                    />
                  )}
                  <span
                    title={`${countByPos[line.pos]} ${xiTexts.positions[line.pos].full}`}
                    aria-label={`${countByPos[line.pos]} ${xiTexts.positions[line.pos].full}`}
                    className={`inline-flex items-center justify-center gap-1 min-h-[24px] pc:min-h-[28px] pc:flex-1 px-1.5 pc:px-2 py-0.5 rounded-md pc:rounded-lg text-[11px] pc:text-[12.5px] leading-none whitespace-nowrap ${line.badgeClass}`}
                  >
                    <span>{countByPos[line.pos]}</span>
                    <span>{xiTexts.positions[line.pos].short}</span>
                  </span>
                </React.Fragment>
              ))}
            </div>

            <div className="text-[11px] pc:text-xs text-emerald-100/85 font-mono-tabular leading-tight flex items-center justify-between gap-1.5 min-w-0">
              <span className="truncate">
                <span className="hidden pc:inline">{xiTexts.formationPrefix} </span>
                <strong className="text-[#00f0ff] font-bold">{formation}</strong>
              </span>
              <span className="shrink-0 tabular-nums text-emerald-100/80">
                {squad.length}/{SQUAD_SIZE}
                <span className="hidden pc:inline"> {xiTexts.cardsUnit}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Pizarra Táctica (solo PC y tablet horizontal >= 1024px) */}
        <TacticalPitchBoard squad={squad} formation={formation} lang={lang} />

        {/* Formación Táctica: 4 seleccionables en Partido 1 de Carrera, bloqueada después */}
        <div data-tutorial="prematch-formation" className="p-4 pc:px-5 pc:py-[clamp(6px,1dvh,12px)] bg-black/30 space-y-2 pc:space-y-1.5 pc:shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-[#ffd700] shrink-0" aria-hidden="true" />
              <h3 className="font-display text-xl pc:text-[clamp(1.15rem,2.1dvh,1.45rem)] font-bold text-white leading-none">
                Formación Táctica
              </h3>
            </div>
            {canSelectFormation ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 bg-amber-950/60 border border-amber-400/40 rounded-lg px-2.5 py-0.5">
                <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                <span>{formationLockNotice}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-mono-tabular text-emerald-200/85 truncate">
                <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                <span>
                  {formationLockedBadge}:{' '}
                  <strong className="text-[#00f0ff]">{getLocalizedFormationText(formation, lang).label}</strong>
                </span>
              </span>
            )}
          </div>

          <div
            className={`grid gap-2.5 pc:gap-3 ${
              canSelectFormation ? 'grid-cols-4' : 'grid-cols-1'
            }`}
          >
            {displayedFormations.map((fId) => {
              const spec = getLocalizedFormationText(fId, lang);
              const isSelected = formation === fId;
              const icon =
                fId === '5-3-2' ? (
                  <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                ) : fId === '4-3-3' ? (
                  <Swords className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
                ) : fId === '3-5-2' ? (
                  <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                ) : (
                  <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                );

              const cardBody = (
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 font-display text-lg pc:text-[clamp(1.15rem,2.1dvh,1.45rem)] font-extrabold text-white leading-none whitespace-nowrap">
                      {icon}
                      {fId}
                    </span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-[#ffd700] text-slate-950 text-[9px] font-mono-tabular font-black">
                        <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                        OK
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-[#00f0ff] mt-0.5 truncate">
                    {spec.label.replace(`${fId} `, '').replace(/[()]/g, '')}
                  </div>
                  <p className="text-[11.5px] pc:text-xs text-slate-300 mt-1 leading-snug">
                    {spec.summary}
                  </p>
                </div>
              );

              const cardClass = `tablet-touch-target gpu-layer text-left p-3 pc:p-[clamp(9px,1.2dvh,14px)] rounded-xl border-2 transition-[transform,border-color,background-color] duration-150 flex flex-col justify-between gap-1.5 min-w-0 ${
                isSelected
                  ? 'bg-emerald-950/90 border-[#ffd700] ring-2 ring-[#ffd700]/70'
                  : 'bg-slate-950/75 border-white/15 hover:border-white/40'
              }`;

              return canSelectFormation && onSelectFormation ? (
                <button
                  key={fId}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectFormation(fId)}
                  className={`${cardClass} cursor-pointer`}
                >
                  {cardBody}
                </button>
              ) : (
                <div
                  key={fId}
                  aria-label={`Formación inicial bloqueada ${fId}`}
                  className={cardClass}
                >
                  {cardBody}
                </div>
              );
            })}
          </div>
        </div>

        {/* Anuncio de Modificador de Jefe */}
        {opponent.bossModifier !== 'NONE' && (
          <div className="p-4 pc:px-5 pc:py-[clamp(6px,1.05dvh,12px)] bg-gradient-to-r from-[#4c1d95]/65 via-[#7c2d12]/55 to-[#4c1d95]/65 border-t border-amber-400/50 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-xl bg-[#ffd700] text-slate-950 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-xl pc:text-[clamp(1.1rem,2dvh,1.35rem)] font-bold text-[#ffd700] leading-tight truncate">
                  {opponent.bossModifierTitle}
                </div>
                <p className="text-xs pc:text-[13px] font-semibold text-white leading-tight mt-0.5">
                  {opponent.bossModifierDescription}
                </p>
              </div>
            </div>

            {opponent.bossModifier === 'BARRO_FISICO_60' && (
              <div className="px-3 py-1 rounded-xl bg-black/45 border border-white/20 font-mono-tabular text-xs shrink-0">
                Aptos: <strong className={aptosFisico >= 9 ? 'text-[#34d399]' : 'text-[#ffd700]'}>{aptosFisico}/11</strong>
              </div>
            )}
          </div>
        )}
      </div>
        </>
      )}
    </section>
  );
};
