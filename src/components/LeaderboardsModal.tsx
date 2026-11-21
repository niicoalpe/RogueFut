import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Globe, ShieldCheck, Trophy, X } from 'lucide-react';
import { getDailyDateKeyUtc, resolveRivalTheme } from '../core';
import { RivalElementalArchetype, RivalTheme } from '../core/rivalThemes';
import {
  backend,
  COUNTRY_PRESETS,
  LeaderboardEntry,
  PlayerProfile,
  RankingScope,
  RankingsResponse,
} from '../services/backend';
import { RivalCrest } from './RivalCrest';

interface LeaderboardsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: RankingScope;
}

const ARCHETYPES: readonly RivalElementalArchetype[] = [
  'FIRE',
  'LIGHTNING',
  'MUD',
  'GOLD',
  'OCEAN',
  'WALL',
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function resolveManagerCrestTheme(entry: LeaderboardEntry): RivalTheme {
  const seedKey = `${entry.userId || entry.id}:${entry.managerName}`;
  const hash = hashString(seedKey);
  const archetypeHint = ARCHETYPES[hash % ARCHETYPES.length];
  return resolveRivalTheme({
    rivalName: entry.managerName,
    division: entry.divisionReached,
    matchNumber: (hash % 4) + 1,
    bossModifier: 'NONE',
    archetypeHint,
  });
}

function formatVictories(count: number): string {
  const safe = Math.max(0, Math.round(count));
  return `${safe} ${safe === 1 ? 'Victoria' : 'Victorias'}`;
}

function formatDivisionStage(entry: LeaderboardEntry): string {
  if (entry.divisionReached >= 5) {
    const season = entry.divisionReached - 4;
    return `Élite Infinita · Temp. ${season}`;
  }
  return entry.divisionLabel;
}

function formatPeligro(score: number): string {
  return Math.round(Math.max(0, score)).toLocaleString('es-ES');
}

function getRankDisplay(rank: number): { medal: string | null; label: string } {
  if (rank === 1) return { medal: '🥇', label: '#1' };
  if (rank === 2) return { medal: '🥈', label: '#2' };
  if (rank === 3) return { medal: '🥉', label: '#3' };
  return { medal: null, label: `#${rank}` };
}

interface LeaderboardRowProps {
  entry: LeaderboardEntry;
  scope: RankingScope;
  rowIndex: number;
}

const LeaderboardRow: React.FC<LeaderboardRowProps> = React.memo(
  ({ entry, scope, rowIndex }) => {
    const theme = useMemo(() => resolveManagerCrestTheme(entry), [entry]);
    const { medal, label } = getRankDisplay(entry.rank);
    const isBossCrest = entry.divisionReached >= 4 || entry.hasContinentalTrophy;
    const isTopThree = entry.rank <= 3;

    const rowStyle = entry.isCurrentUser
      ? 'bg-emerald-950/70 border-[#00f0ff]/70'
      : isTopThree
      ? 'bg-black/50 border-[#ffd700]/30'
      : 'bg-black/35 border-white/10';

    const rankBadgeStyle =
      entry.rank === 1
        ? 'bg-[#ffd700]/20 text-[#fde047] border-[#ffd700]/60'
        : entry.rank === 2
        ? 'bg-slate-200/15 text-slate-100 border-slate-300/50'
        : entry.rank === 3
        ? 'bg-amber-600/20 text-amber-300 border-amber-500/50'
        : 'bg-white/5 text-slate-300 border-white/10';

    return (
      <div
        className={`rounded-xl border px-2.5 py-2 sm:px-3.5 sm:py-2.5 transition-colors ${rowStyle}`}
      >
        {/* Vista Móvil Vertical (< sm): 100% contenida sin desborde horizontal */}
        <div className="flex sm:hidden items-center gap-2 min-w-0">
          <div
            className={`min-w-[42px] h-8 px-1 rounded-lg border flex items-center justify-center gap-0.5 font-mono-tabular text-[11px] font-black shrink-0 tabular-nums ${rankBadgeStyle}`}
          >
            {medal && <span aria-hidden="true">{medal}</span>}
            <span>{label}</span>
          </div>

          <div className="shrink-0 flex items-center justify-center">
            <RivalCrest
              theme={theme}
              isBoss={isBossCrest}
              size={24}
              idPrefix={`lb-mob-${scope}-${rowIndex}`}
            />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[13px] font-display font-bold text-white truncate">
                {entry.managerName}
              </span>
              <span className="text-xs shrink-0" title={entry.country}>
                {entry.countryFlag}
              </span>
              {entry.isCurrentUser && (
                <span className="text-[10px] font-mono-tabular font-black text-[#00f0ff] shrink-0">
                  (Tú)
                </span>
              )}
            </div>
            <div className="text-[10px] font-mono-tabular text-slate-300/85 truncate">
              {scope === 'DAILY'
                ? `${formatVictories(entry.matchesWon)} · ${formatDivisionStage(entry)}`
                : `${formatDivisionStage(entry)} · ${formatVictories(entry.matchesWon)}`}
            </div>
          </div>

          <div className="text-right shrink-0 flex items-center gap-1.5">
            <div className="font-mono-tabular tabular-nums">
              <div className="text-xs font-black text-[#ffd700] leading-tight">
                {formatPeligro(entry.totalScore)}
              </div>
              <div className="text-[9px] text-slate-400 leading-tight">Peligro</div>
            </div>
            <span
              className="text-xs shrink-0 w-4 text-center"
              title={entry.verified ? 'Run verificada con SHA-256' : 'Sin verificar'}
              aria-label={entry.verified ? 'Verificado' : 'Sin verificar'}
            >
              {entry.verified ? '✅' : '—'}
            </span>
          </div>
        </div>

        {/* Vista Escritorio / Tablet (>= sm): Columnas alineadas */}
        <div className="hidden sm:grid sm:grid-cols-[64px_34px_minmax(0,1.3fr)_minmax(0,1fr)_96px_32px] items-center gap-2.5 min-w-0">
          {/* Puesto */}
          <div
            className={`h-8 px-1.5 rounded-lg border flex items-center justify-center gap-1 font-mono-tabular text-xs font-black tabular-nums ${rankBadgeStyle}`}
          >
            {medal && <span aria-hidden="true">{medal}</span>}
            <span>{label}</span>
          </div>

          {/* Escudo del Club */}
          <div className="flex items-center justify-center">
            <RivalCrest
              theme={theme}
              isBoss={isBossCrest}
              size={28}
              idPrefix={`lb-desk-${scope}-${rowIndex}`}
            />
          </div>

          {/* Míster */}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-display text-base font-bold text-white truncate">
                {entry.managerName}
              </span>
              <span className="text-sm shrink-0" title={entry.country}>
                {entry.countryFlag}
              </span>
              {entry.isCurrentUser && (
                <span className="text-[10px] font-mono-tabular font-black text-[#00f0ff] shrink-0">
                  (Tú)
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono-tabular text-emerald-300/85 truncate">
              {formatDivisionStage(entry)}
            </div>
          </div>

          {/* Partidos ganados */}
          <div className="font-mono-tabular text-xs font-bold text-slate-200 tabular-nums truncate">
            {formatVictories(entry.matchesWon)}
          </div>

          {/* Peligro total */}
          <div className="text-right font-mono-tabular tabular-nums">
            <div className="text-sm font-black text-[#ffd700]">
              {formatPeligro(entry.totalScore)}
            </div>
            <div className="text-[10px] text-slate-400">Peligro</div>
          </div>

          {/* Sello de verificación */}
          <div className="flex items-center justify-center">
            <span
              className="text-sm"
              title={entry.verified ? 'Run verificada con SHA-256' : 'Sin verificar'}
              aria-label={entry.verified ? 'Verificado' : 'Sin verificar'}
            >
              {entry.verified ? '✅' : '—'}
            </span>
          </div>
        </div>
      </div>
    );
  }
);
LeaderboardRow.displayName = 'LeaderboardRow';

export const LeaderboardsModal: React.FC<LeaderboardsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'DAILY',
}) => {
  const [activeTab, setActiveTab] = useState<RankingScope>(initialTab);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [response, setResponse] = useState<RankingsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const loadRankings = useCallback(async (scope: RankingScope) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const loadedProfile = await backend.getProfile();
      const rankings = await backend.getRankings({
        scope,
        countryCode: scope === 'NACIONAL' ? loadedProfile.countryCode : undefined,
        limit: 50,
      });
      setProfile(loadedProfile);
      setResponse(rankings);
    } catch {
      setErrorMsg('No se pudieron cargar las clasificaciones locales.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void loadRankings(activeTab);
  }, [isOpen, activeTab, loadRankings]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const countryFlag = profile?.countryFlag || '🇪🇸';
  const countryCode = profile?.countryCode || 'ES';
  const countryName =
    COUNTRY_PRESETS.find((c) => c.code === countryCode)?.name ?? countryCode;
  const dailyDateKey = response?.dailyDateKey ?? getDailyDateKeyUtc();
  const entries = response?.entries ?? [];
  const currentUserEntry = response?.currentUserEntry ?? null;
  const userInDisplayedEntries = Boolean(
    currentUserEntry && entries.some((e) => e.id === currentUserEntry.id)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboards-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/85 backdrop-blur-sm animate-fade-in"
    >
      <div className="relative w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-2xl sm:rounded-3xl border-2 border-[#ffd700]/70 bg-gradient-to-b from-[#0b3d22] via-[#072916] to-[#041a0d] shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Cabecera */}
        <header className="px-3.5 py-2.5 sm:px-5 sm:py-3.5 border-b border-white/15 bg-black/55 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-b from-[#ffd700] to-[#b45309] text-slate-950 flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-mono-tabular font-bold text-[#ffd700] truncate">
                Salón de la Fama · RogueFut
              </div>
              <h2
                id="leaderboards-title"
                className="font-display text-xl sm:text-3xl font-extrabold text-white tracking-wide leading-tight truncate"
              >
                RANKINGS
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar rankings"
            className="w-11 h-11 rounded-xl bg-slate-900/85 border border-white/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* Pestañas de Clasificación (3 tabs) */}
        <nav
          aria-label="Ámbitos de clasificación"
          className="px-2.5 sm:px-4 py-2 bg-black/35 border-b border-white/10 grid grid-cols-3 gap-1.5 sm:gap-2 shrink-0"
        >
          <button
            type="button"
            onClick={() => setActiveTab('DAILY')}
            aria-pressed={activeTab === 'DAILY'}
            className={`min-h-[44px] px-1.5 sm:px-3 py-1.5 rounded-xl font-display text-[11px] sm:text-sm font-extrabold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${
              activeTab === 'DAILY'
                ? 'bg-gradient-to-b from-[#ffd700] to-[#eab308] text-slate-950'
                : 'bg-black/45 text-slate-200 hover:bg-black/65 border border-white/10'
            }`}
          >
            <span aria-hidden="true">📅</span>
            <span className="truncate">RETO DIARIO</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('MUNDIAL')}
            aria-pressed={activeTab === 'MUNDIAL'}
            className={`min-h-[44px] px-1.5 sm:px-3 py-1.5 rounded-xl font-display text-[11px] sm:text-sm font-extrabold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${
              activeTab === 'MUNDIAL'
                ? 'bg-gradient-to-b from-[#ffd700] to-[#eab308] text-slate-950'
                : 'bg-black/45 text-slate-200 hover:bg-black/65 border border-white/10'
            }`}
          >
            <span aria-hidden="true">🌍</span>
            <span className="truncate">MUNDIAL</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('NACIONAL')}
            aria-pressed={activeTab === 'NACIONAL'}
            className={`min-h-[44px] px-1.5 sm:px-3 py-1.5 rounded-xl font-display text-[11px] sm:text-sm font-extrabold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${
              activeTab === 'NACIONAL'
                ? 'bg-gradient-to-b from-[#ffd700] to-[#eab308] text-slate-950'
                : 'bg-black/45 text-slate-200 hover:bg-black/65 border border-white/10'
            }`}
          >
            <span aria-hidden="true">{countryFlag}</span>
            <span className="truncate">NACIONAL</span>
          </button>
        </nav>

        {/* Banda contextual del ámbito activo */}
        <div className="px-3 sm:px-5 py-2 bg-black/25 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
          {activeTab === 'DAILY' && (
            <>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#00f0ff]/15 border border-[#00f0ff]/45 text-[11px] sm:text-xs font-mono-tabular font-bold text-[#00f0ff]">
                <span>Reto del Día · UTC</span>
                <span aria-hidden="true">·</span>
                <span className="text-white tabular-nums">{dailyDateKey}</span>
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-300">
                Semilla sincronizada · {response?.totalParticipants ?? entries.length} místeres
              </span>
            </>
          )}

          {activeTab === 'MUNDIAL' && (
            <>
              <div className="flex items-center gap-1.5 text-xs text-cyan-200 min-w-0">
                <Globe className="w-4 h-4 text-[#00f0ff] shrink-0" aria-hidden="true" />
                <span className="truncate font-semibold">
                  Salón de la Fama · Modo Carrera e Infinito
                </span>
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-400">
                Orden: División/Temp. · Peligro total
              </span>
            </>
          )}

          {activeTab === 'NACIONAL' && (
            <>
              <div className="flex items-center gap-1.5 text-xs text-emerald-200 min-w-0">
                <span aria-hidden="true" className="text-sm shrink-0">
                  {countryFlag}
                </span>
                <span className="truncate font-semibold">
                  Clasificación Nacional · {countryName} ({countryCode})
                </span>
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-400">
                Orden: División/Temp. · Peligro total
              </span>
            </>
          )}
        </div>

        {/* Cabecera de columnas (escritorio) */}
        <div className="hidden sm:grid sm:grid-cols-[64px_34px_minmax(0,1.3fr)_minmax(0,1fr)_96px_32px] items-center gap-2.5 px-7 py-1.5 bg-black/30 border-b border-white/10 text-[10px] font-mono-tabular font-bold text-slate-400 shrink-0">
          <div className="text-center">Puesto</div>
          <div className="text-center">Club</div>
          <div>Míster</div>
          <div>Partidos</div>
          <div className="text-right">Peligro</div>
          <div className="text-center" title="Verificación SHA-256">
            Verif.
          </div>
        </div>

        {/* Listado desplazable */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2.5 py-2.5 sm:px-4 sm:py-3 space-y-1.5 no-scrollbar">
          {loading ? (
            <div className="py-10 text-center text-xs font-mono-tabular text-slate-300">
              Cargando clasificación...
            </div>
          ) : errorMsg ? (
            <div className="p-5 rounded-2xl bg-rose-950/40 border border-rose-500/40 text-center space-y-2">
              <p className="text-xs text-rose-200">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void loadRankings(activeTab)}
                className="arcade-btn-slate px-4 py-2 text-xs font-bold rounded-xl cursor-pointer"
              >
                Reintentar
              </button>
            </div>
          ) : entries.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-black/30 border border-white/10 space-y-2">
              <Trophy className="w-10 h-10 text-slate-500 mx-auto" aria-hidden="true" />
              <p className="font-display text-lg text-slate-200">
                Aún no hay marcas registradas
              </p>
              <p className="text-xs text-slate-400">
                Completa una run verificada para aparecer en esta tabla.
              </p>
            </div>
          ) : (
            <>
              {entries.map((entry, idx) => (
                <LeaderboardRow
                  key={entry.id}
                  entry={entry}
                  scope={activeTab}
                  rowIndex={idx}
                />
              ))}

              {currentUserEntry && !userInDisplayedEntries && (
                <div className="pt-2 border-t border-white/15 space-y-1">
                  <div className="text-[10px] font-mono-tabular font-bold text-[#00f0ff]">
                    Tu mejor marca en este ámbito
                  </div>
                  <LeaderboardRow
                    entry={currentUserEntry}
                    scope={activeTab}
                    rowIndex={entries.length + 1}
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* Pie */}
        <footer className="px-3 sm:px-4 py-2.5 border-t border-white/10 bg-black/45 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-300 min-w-0">
            {currentUserEntry ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#34d399] shrink-0" aria-hidden="true" />
                <span className="truncate font-mono-tabular">
                  Tu mejor puesto: <strong className="text-white">#{currentUserEntry.rank}</strong>
                </span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="truncate text-slate-400">
                  {profile?.nickname ?? 'Míster_Invitado'} · Sin marca aún
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="arcade-btn-slate min-h-[40px] px-4 py-2 text-xs font-bold rounded-xl cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
          >
            Cerrar
          </button>
        </footer>
      </div>
    </div>
  );
};
