import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Flame,
  RefreshCw,
  Shield,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  DailyUiLang,
  getMutatorById,
  pickLocalizedText,
  resolveRivalTheme,
  selectDailyMutatorForDate,
} from '../core';
import { RivalElementalArchetype, RivalTheme } from '../core/rivalThemes';
import {
  backend,
  COUNTRY_PRESETS,
  countryCodeToFlagEmoji,
  PublicManagerProfile,
} from '../services/backend';
import { RivalCrest } from './RivalCrest';

export interface ManagerProfilePreview {
  userId: string;
  managerName?: string;
  country?: string;
  countryFlag?: string;
  isCurrentUser?: boolean;
}

export interface ManagerProfileModalProps {
  isOpen: boolean;
  target: ManagerProfilePreview | null;
  lang?: DailyUiLang;
  onClose: () => void;
}

const ARCHETYPES: readonly RivalElementalArchetype[] = [
  'FIRE',
  'LIGHTNING',
  'MUD',
  'GOLD',
  'OCEAN',
  'WALL',
];

const PROFILE_MODAL_TEXTS = {
  es: {
    eyebrow: 'Ficha del Míster · RogueFut',
    youBadge: 'Tú',
    closeAria: 'Cerrar perfil del mánager',
    closeBtn: 'Cerrar',
    loading: 'Cargando perfil del mánager...',
    errorTitle: 'No se pudo cargar el perfil público.',
    errorHint: 'Comprueba tu conexión o inténtalo de nuevo.',
    retryBtn: 'Reintentar',
    notFoundTitle: 'Perfil público no disponible',
    notFoundHint:
      'Este mánager todavía no tiene estadísticas públicas registradas en el servidor.',
    careerTitle: 'Carrera',
    careerRuns: (n: number) => `${n} ${n === 1 ? 'run' : 'runs'}`,
    careerEmpty: 'Sin carreras registradas todavía.',
    bestScore: 'Mejor Peligro',
    maxDivision: 'Máx. División',
    maxWins: 'Máx. Victorias',
    totalRuns: 'Runs totales',
    dailyTitle: 'Reto Diario',
    dailyPlayedCount: (n: number) => `${n} ${n === 1 ? 'reto' : 'retos'}`,
    dailyEmpty: 'Aún no ha completado retos diarios verificados.',
    bestMark: 'Mejor resultado',
    playedLabel: 'Retos jugados',
    currentStreak: 'Racha actual',
    bestStreak: 'Mejor racha',
    daysCount: (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`,
    recentDailyTitle: 'Últimos 5 Retos Diarios',
    recentDailyEmpty: 'Sin historial diario verificado reciente.',
    winsShort: (n: number) => `${n}V`,
    divShort: (d: number) => (d >= 5 ? `Inf. T${d - 4}` : `Div. ${d}`),
    infiniteStage: (season: number) => `Élite Infinita T${season}`,
    divisionLabels: {
      1: '3ª Div. · Barro',
      2: '2ª Div. · Cemento',
      3: '1ª Div. · Plata',
      4: 'Élite · Olimpo',
    } as Record<number, string>,
    scoreUnit: 'Peligro',
  },
  en: {
    eyebrow: 'Manager Profile · RogueFut',
    youBadge: 'You',
    closeAria: 'Close manager profile',
    closeBtn: 'Close',
    loading: 'Loading manager profile...',
    errorTitle: 'Could not load public profile.',
    errorHint: 'Check your connection or try again.',
    retryBtn: 'Retry',
    notFoundTitle: 'Public profile unavailable',
    notFoundHint:
      'This manager has no public stats recorded on the server yet.',
    careerTitle: 'Career',
    careerRuns: (n: number) => `${n} ${n === 1 ? 'run' : 'runs'}`,
    careerEmpty: 'No career runs recorded yet.',
    bestScore: 'Best Danger',
    maxDivision: 'Max Division',
    maxWins: 'Max Wins',
    totalRuns: 'Total runs',
    dailyTitle: 'Daily Challenge',
    dailyPlayedCount: (n: number) => `${n} ${n === 1 ? 'daily' : 'dailies'}`,
    dailyEmpty: 'No verified daily challenges completed yet.',
    bestMark: 'Best result',
    playedLabel: 'Challenges',
    currentStreak: 'Current streak',
    bestStreak: 'Best streak',
    daysCount: (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`,
    recentDailyTitle: 'Last 5 Daily Challenges',
    recentDailyEmpty: 'No recent verified daily history.',
    winsShort: (n: number) => `${n}W`,
    divShort: (d: number) => (d >= 5 ? `Inf. S${d - 4}` : `Div. ${d}`),
    infiniteStage: (season: number) => `Infinite Elite S${season}`,
    divisionLabels: {
      1: '3rd Div. · Mud',
      2: '2nd Div. · Cement',
      3: '1st Div. · Silver',
      4: 'Elite · Olympus',
    } as Record<number, string>,
    scoreUnit: 'Danger',
  },
} as const;

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildCrestTheme(userId: string, managerName: string): RivalTheme {
  const hash = hashString(`${userId}:${managerName}`);
  const archetypeHint = ARCHETYPES[hash % ARCHETYPES.length];
  return resolveRivalTheme({
    rivalName: managerName,
    division: 3,
    matchNumber: (hash % 4) + 1,
    bossModifier: 'NONE',
    archetypeHint,
  });
}

function formatNumberLocale(value: number, lang: DailyUiLang): string {
  return Math.round(Math.max(0, value)).toLocaleString(
    lang === 'en' ? 'en-US' : 'es-ES'
  );
}

function resolveCountryName(code: string, lang: DailyUiLang): string {
  const normalized = code.trim().toUpperCase();
  if (lang === 'es') {
    const preset = COUNTRY_PRESETS.find((c) => c.code === normalized);
    if (preset) return preset.name;
  }
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const display = new Intl.DisplayNames([lang === 'en' ? 'en' : 'es'], {
        type: 'region',
      });
      const resolved = display.of(normalized);
      if (resolved) return resolved;
    }
  } catch {
    // Fallback below
  }
  return COUNTRY_PRESETS.find((c) => c.code === normalized)?.name ?? normalized;
}

function formatDivisionLabel(division: number, lang: DailyUiLang): string {
  if (division <= 0) return '—';
  const t = PROFILE_MODAL_TEXTS[lang];
  if (division >= 5) {
    return t.infiniteStage(division - 4);
  }
  return t.divisionLabels[division] ?? `Div. ${division}`;
}

export const ManagerProfileModal: React.FC<ManagerProfileModalProps> = React.memo(
  ({ isOpen, target, lang = 'es', onClose }) => {
    const t = PROFILE_MODAL_TEXTS[lang];
    const [profile, setProfile] = useState<PublicManagerProfile | null>(null);
    const [loading, setLoading] = useState<boolean>(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const loadSeqRef = useRef(0);

    const targetUserId = target?.userId ?? '';

    const loadProfile = useCallback(
      async (userId: string) => {
        if (!userId) return;
        const seq = ++loadSeqRef.current;
        setLoading(true);
        setErrorMsg(null);

        try {
          const loaded = await backend.getPublicManagerProfile(userId);
          if (loadSeqRef.current !== seq) return;
          setProfile(loaded);
        } catch {
          if (loadSeqRef.current !== seq) return;
          setProfile(null);
          setErrorMsg(t.errorTitle);
        } finally {
          if (loadSeqRef.current === seq) {
            setLoading(false);
          }
        }
      },
      [t.errorTitle]
    );

    useEffect(() => {
      if (!isOpen || !targetUserId) {
        setProfile(null);
        setLoading(false);
        setErrorMsg(null);
        return;
      }
      void loadProfile(targetUserId);
    }, [isOpen, targetUserId, loadProfile]);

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

    const displayName =
      profile?.managerName ?? target?.managerName ?? 'Míster_Invitado';
    const displayCountry = profile?.country ?? target?.country ?? 'ES';
    const displayFlag =
      profile?.countryFlag ??
      target?.countryFlag ??
      countryCodeToFlagEmoji(displayCountry);
    const displayCountryName = resolveCountryName(displayCountry, lang);
    const isCurrentUser = Boolean(
      profile?.isCurrentUser ?? target?.isCurrentUser
    );

    const crestTheme = useMemo(
      () => buildCrestTheme(targetUserId || 'guest', displayName),
      [targetUserId, displayName]
    );

    if (!isOpen || !target) return null;

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="manager-profile-title"
        onClick={onClose}
        className="fixed inset-0 z-[60] flex items-center justify-center p-2.5 sm:p-5 overlay-safe-padding bg-black/85 backdrop-blur-sm animate-fade-in"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="gpu-layer w-full max-w-lg mland:max-w-2xl max-h-[92dvh] flex flex-col rounded-2xl sm:rounded-3xl border-2 border-[#00f0ff]/60 bg-gradient-to-b from-[#0b3d22] via-[#072916] to-[#041a0d] text-slate-100 shadow-[0_20px_50px_rgba(0,0,0,0.88)] overflow-hidden"
        >
          {/* Cabecera */}
          <header className="px-3.5 py-2.5 sm:px-5 sm:py-3.5 mland:py-2 border-b border-white/15 bg-black/55 flex items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-black/50 border border-white/15 flex items-center justify-center shrink-0">
                <RivalCrest
                  theme={crestTheme}
                  isBoss={Boolean(profile && profile.career.maxDivision >= 4)}
                  size={30}
                  idPrefix="profile-modal-crest"
                />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] mland:text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-[#00f0ff] truncate">
                  {t.eyebrow}
                </div>
                <div className="flex items-center gap-1.5 min-w-0 mt-0.5">
                  <h2
                    id="manager-profile-title"
                    className="font-display text-lg sm:text-2xl font-black text-white leading-tight truncate"
                  >
                    {displayName}
                  </h2>
                  {isCurrentUser && (
                    <span className="px-1.5 py-0.5 rounded bg-[#00f0ff]/20 border border-[#00f0ff]/60 text-[#00f0ff] text-[10px] mland:text-[11px] font-mono-tabular font-black uppercase shrink-0">
                      {t.youBadge}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-slate-300 truncate">
                  <span aria-hidden="true">{displayFlag}</span>
                  <span className="truncate">
                    {displayCountryName} ({displayCountry})
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeAria}
              className="tablet-touch-target min-w-[40px] min-h-[40px] w-10 h-10 rounded-xl bg-slate-900/85 border border-white/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </header>

          {/* Cuerpo desplazable */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-5 mland:p-3 space-y-3 no-scrollbar">
            {loading ? (
              <div
                aria-busy="true"
                aria-label={t.loading}
                className="space-y-3 animate-pulse"
              >
                <div className="text-center text-xs font-mono-tabular text-slate-300">
                  {t.loading}
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/40 p-3 space-y-2">
                  <div className="h-4 w-28 rounded bg-white/15" />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="h-14 rounded-xl bg-white/10" />
                    <div className="h-14 rounded-xl bg-white/10" />
                    <div className="h-14 rounded-xl bg-white/10" />
                    <div className="h-14 rounded-xl bg-white/10" />
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/40 p-3 space-y-2">
                  <div className="h-4 w-32 rounded bg-white/15" />
                  <div className="grid grid-cols-2 gap-2">
                    <div className="h-14 rounded-xl bg-white/10" />
                    <div className="h-14 rounded-xl bg-white/10" />
                  </div>
                </div>
              </div>
            ) : errorMsg ? (
              <div className="p-5 rounded-2xl bg-rose-950/40 border border-rose-500/40 text-center space-y-2">
                <AlertTriangle
                  className="w-7 h-7 text-rose-300 mx-auto"
                  aria-hidden="true"
                />
                <p className="font-display text-base font-bold text-rose-100">
                  {errorMsg}
                </p>
                <p className="text-xs text-rose-200/80">{t.errorHint}</p>
                <button
                  type="button"
                  onClick={() => void loadProfile(targetUserId)}
                  className="tablet-touch-target arcade-btn-slate min-h-[40px] px-4 py-2 text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.retryBtn}</span>
                </button>
              </div>
            ) : !profile ? (
              <div className="p-6 rounded-2xl bg-black/40 border border-white/15 text-center space-y-2">
                <User
                  className="w-9 h-9 text-slate-400 mx-auto"
                  aria-hidden="true"
                />
                <p className="font-display text-base font-bold text-white">
                  {t.notFoundTitle}
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t.notFoundHint}
                </p>
              </div>
            ) : (
              <>
                {/* Bloque Carrera */}
                <section className="rounded-2xl border border-emerald-400/30 bg-black/45 p-3 sm:p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs sm:text-sm font-display font-extrabold uppercase tracking-wide text-[#34d399]">
                      <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.careerTitle}</span>
                    </div>
                    <span className="text-[11px] font-mono-tabular text-slate-300 tabular-nums">
                      {t.careerRuns(profile.career.totalRuns)}
                    </span>
                  </div>

                  {profile.career.totalRuns === 0 ? (
                    <p className="text-xs text-slate-300/85">{t.careerEmpty}</p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
                      <div className="rounded-xl bg-black/50 border border-white/10 px-2.5 py-2 min-w-0">
                        <div className="text-[10px] mland:text-[11px] font-mono-tabular uppercase text-slate-400 truncate">
                          {t.bestScore}
                        </div>
                        <div className="font-display text-base sm:text-lg font-black text-[#ffd700] tabular-nums truncate">
                          {formatNumberLocale(profile.career.bestScore, lang)}
                        </div>
                      </div>

                      <div className="rounded-xl bg-black/50 border border-white/10 px-2.5 py-2 min-w-0">
                        <div className="text-[10px] mland:text-[11px] font-mono-tabular uppercase text-slate-400 truncate">
                          {t.maxDivision}
                        </div>
                        <div className="font-display text-xs sm:text-sm font-extrabold text-emerald-200 leading-tight mt-0.5 truncate">
                          {formatDivisionLabel(profile.career.maxDivision, lang)}
                        </div>
                      </div>

                      <div className="rounded-xl bg-black/50 border border-white/10 px-2.5 py-2 min-w-0">
                        <div className="text-[10px] mland:text-[11px] font-mono-tabular uppercase text-slate-400 truncate">
                          {t.maxWins}
                        </div>
                        <div className="font-display text-base sm:text-lg font-black text-white tabular-nums truncate">
                          {formatNumberLocale(profile.career.maxMatchesWon, lang)}
                        </div>
                      </div>

                      <div className="rounded-xl bg-black/50 border border-white/10 px-2.5 py-2 min-w-0">
                        <div className="text-[10px] mland:text-[11px] font-mono-tabular uppercase text-slate-400 truncate">
                          {t.totalRuns}
                        </div>
                        <div className="font-display text-base sm:text-lg font-black text-cyan-200 tabular-nums truncate">
                          {formatNumberLocale(profile.career.totalRuns, lang)}
                        </div>
                      </div>
                    </div>
                  )}
                </section>

                {/* Bloque Reto Diario */}
                <section className="rounded-2xl border border-indigo-400/35 bg-black/45 p-3 sm:p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs sm:text-sm font-display font-extrabold uppercase tracking-wide text-indigo-200">
                      <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.dailyTitle}</span>
                    </div>
                    <span className="text-[11px] font-mono-tabular text-slate-300 tabular-nums">
                      {t.dailyPlayedCount(profile.daily.totalPlayed)}
                    </span>
                  </div>

                  {/* Rachas 🔥 */}
                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                    <div className="rounded-xl bg-amber-950/35 border border-amber-400/30 px-2.5 py-2 flex items-center justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <div className="text-[10px] mland:text-[11px] font-mono-tabular uppercase text-amber-200/80 truncate">
                          {t.currentStreak}
                        </div>
                        <div className="font-display text-sm sm:text-base font-black text-amber-200 tabular-nums truncate">
                          {t.daysCount(profile.daily.currentStreak)}
                        </div>
                      </div>
                      <Flame
                        className={`w-5 h-5 shrink-0 ${
                          profile.daily.currentStreak > 0
                            ? 'text-amber-400'
                            : 'text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                    </div>

                    <div className="rounded-xl bg-cyan-950/30 border border-cyan-400/25 px-2.5 py-2 flex items-center justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <div className="text-[10px] mland:text-[11px] font-mono-tabular uppercase text-cyan-200/80 truncate">
                          {t.bestStreak}
                        </div>
                        <div className="font-display text-sm sm:text-base font-black text-cyan-200 tabular-nums truncate">
                          {t.daysCount(profile.daily.bestStreak)}
                        </div>
                      </div>
                      <Trophy
                        className="w-4 h-4 text-[#00f0ff] shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  {profile.daily.totalPlayed === 0 ? (
                    <p className="text-xs text-slate-300/85">{t.dailyEmpty}</p>
                  ) : (
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                      <div className="rounded-xl bg-black/50 border border-white/10 px-2.5 py-2 min-w-0">
                        <div className="text-[10px] mland:text-[11px] font-mono-tabular uppercase text-slate-400 truncate">
                          {t.bestScore}
                        </div>
                        <div className="font-display text-sm sm:text-base font-black text-[#ffd700] tabular-nums truncate">
                          {formatNumberLocale(profile.daily.bestScore, lang)}
                        </div>
                      </div>

                      <div className="rounded-xl bg-black/50 border border-white/10 px-2.5 py-2 min-w-0">
                        <div className="text-[10px] mland:text-[11px] font-mono-tabular uppercase text-slate-400 truncate">
                          {t.bestMark}
                        </div>
                        <div className="font-display text-xs sm:text-sm font-black text-[#34d399] tabular-nums truncate mt-0.5">
                          {t.winsShort(profile.daily.bestMatchesWon)} ·{' '}
                          {t.divShort(profile.daily.bestDivisionReached)}
                        </div>
                      </div>

                      <div className="rounded-xl bg-black/50 border border-white/10 px-2.5 py-2 min-w-0">
                        <div className="text-[10px] mland:text-[11px] font-mono-tabular uppercase text-slate-400 truncate">
                          {t.playedLabel}
                        </div>
                        <div className="font-display text-sm sm:text-base font-black text-white tabular-nums truncate">
                          {formatNumberLocale(profile.daily.totalPlayed, lang)}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Historial breve: últimos 5 retos diarios verificados */}
                  <div className="pt-1 border-t border-white/10 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-slate-300">
                      <Shield className="w-3.5 h-3.5 text-indigo-300 shrink-0" aria-hidden="true" />
                      <span>{t.recentDailyTitle}</span>
                    </div>

                    {profile.recentDaily.length === 0 ? (
                      <p className="text-xs text-slate-400">{t.recentDailyEmpty}</p>
                    ) : (
                      <div className="space-y-1">
                        {profile.recentDaily.map((item) => {
                          const mutator =
                            getMutatorById(item.mutatorId) ??
                            selectDailyMutatorForDate(item.dailyDate).mutator;
                          const mutatorTitle = pickLocalizedText(
                            mutator.titulo,
                            lang
                          );

                          return (
                            <div
                              key={`${item.dailyDate}-${item.totalScore}`}
                              className="rounded-xl bg-black/50 border border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2 min-w-0"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-[11px] font-mono-tabular font-bold text-[#00f0ff] shrink-0 tabular-nums">
                                    {item.dailyDate}
                                  </span>
                                  <span className="text-xs font-display font-bold text-white truncate">
                                    {mutatorTitle}
                                  </span>
                                </div>
                                <div className="text-[11px] font-mono-tabular text-slate-300/85 tabular-nums truncate">
                                  {t.winsShort(item.matchesWon)} ·{' '}
                                  {t.divShort(item.divisionReached)}
                                </div>
                              </div>

                              <div className="text-right font-mono-tabular tabular-nums shrink-0">
                                <div className="text-xs sm:text-sm font-black text-[#ffd700]">
                                  {formatNumberLocale(item.totalScore, lang)}
                                </div>
                                <div className="text-[10px] mland:text-[11px] text-slate-400 leading-none">
                                  {t.scoreUnit}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              </>
            )}
          </div>

          {/* Pie fijo */}
          <footer className="px-3.5 py-2.5 sm:px-5 sm:py-3 mland:py-2 bg-black/45 border-t border-white/15 flex justify-end shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="tablet-touch-target arcade-btn-slate min-h-[40px] px-4 py-1.5 text-xs font-bold rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
            >
              {t.closeBtn}
            </button>
          </footer>
        </div>
      </div>
    );
  }
);
ManagerProfileModal.displayName = 'ManagerProfileModal';
