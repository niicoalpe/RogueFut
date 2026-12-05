import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Globe,
  GraduationCap,
  Link2,
  Music,
  RotateCcw,
  Save,
  Settings,
  Share,
  ShieldCheck,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AuthAccountStatus,
  backend,
  COUNTRY_PRESETS,
  countryCodeToFlagEmoji,
  getAuthStatus,
  hasSupabaseClient,
  linkAccountWithGoogle,
  PlayerProfile,
} from '../services/backend';
import { RULES_VERSION } from '../core';
import { DailyModifierId } from '../core/types';
import { TranslationKey, useI18n } from '../i18n';
import { ALL_TUTORIAL_SECTIONS, type TutorialSectionId } from '../tutorial';
import { usePwaInstall } from '../utils/pwa';

const LazyUnitTestsConsole = import.meta.env.DEV
  ? React.lazy(() =>
      import('./UnitTestsConsole').then((m) => ({
        default: m.UnitTestsConsole,
      }))
    )
  : null;

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  sfxVolume: number;
  onChangeSfxVolume: (volume: number) => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  musicVolume: number;
  onChangeMusicVolume: (volume: number) => void;
  onResetAllData: () => void;
  onReplayTutorial?: (section?: TutorialSectionId) => boolean | void;
  hasActiveRun?: boolean;
  onAbandonRun?: () => void;
  onLaunchMutatorTest?: (modifierId: DailyModifierId) => void;
}

// El botón «Vincular con Google» solo se activa cuando existe cliente de Supabase.

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  soundEnabled,
  onToggleSound,
  sfxVolume,
  onChangeSfxVolume,
  musicEnabled,
  onToggleMusic,
  musicVolume,
  onChangeMusicVolume,
  onResetAllData,
  onReplayTutorial,
  hasActiveRun = false,
  onAbandonRun,
  onLaunchMutatorTest,
}) => {
  const { lang, setLang, t, formatNumber, formatRegionName } = useI18n();
  const { canInstall, isIosSafari, isInstalled, promptInstall } = usePwaInstall();
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [confirmingAbandon, setConfirmingAbandon] = useState(false);
  const [tutorialPickerOpen, setTutorialPickerOpen] = useState(false);
  const [tutorialQueued, setTutorialQueued] = useState(false);

  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [nickname, setNickname] = useState('');
  const [countryCode, setCountryCode] = useState('ES');
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    key?: TranslationKey;
    raw?: string;
  } | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);
  const [copiedGuestId, setCopiedGuestId] = useState(false);
  const [authStatus, setAuthStatus] = useState<AuthAccountStatus | null>(null);
  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const [confirmingGoogleSwitch, setConfirmingGoogleSwitch] = useState(false);
  const [testsConsoleOpen, setTestsConsoleOpen] = useState(false);
  const secretTapRef = useRef<{ count: number; lastAt: number }>({
    count: 0,
    lastAt: 0,
  });

  const supabaseReady = hasSupabaseClient();

  useEffect(() => {
    if (!isOpen) {
      setConfirmingReset(false);
      setConfirmingAbandon(false);
      setTutorialPickerOpen(false);
      setTutorialQueued(false);
      setProfileFeedback(null);
      setFeedbackSuccess(false);
      setCopiedGuestId(false);
      setLinkingGoogle(false);
      setConfirmingGoogleSwitch(false);
      setTestsConsoleOpen(false);
      secretTapRef.current = { count: 0, lastAt: 0 };
      return;
    }

    let cancelled = false;
    setLoadingProfile(true);
    Promise.all([backend.getProfile(), getAuthStatus()])
      .then(([loaded, status]) => {
        if (cancelled) return;
        setProfile(loaded);
        setNickname(loaded.nickname);
        setCountryCode(loaded.countryCode);
        setAuthStatus(status);
      })
      .catch(() => {
        if (!cancelled) {
          setFeedbackSuccess(false);
          setProfileFeedback({ key: 'settings.profile.loadError' });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingProfile(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const trimmedNickname = nickname.replace(/\s+/g, ' ').trim();
  const isNicknameValid = trimmedNickname.length >= 2;
  const hasProfileChanges =
    Boolean(profile) &&
    (trimmedNickname !== profile!.nickname || countryCode !== profile!.countryCode);

  const presetMatch = COUNTRY_PRESETS.find((c) => c.code === countryCode);
  const activeFlag = presetMatch?.flag ?? countryCodeToFlagEmoji(countryCode);
  const resolvedProfileFeedback = profileFeedback
    ? profileFeedback.key
      ? t(profileFeedback.key)
      : (profileFeedback.raw ?? null)
    : null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isNicknameValid || savingProfile) return;

    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      const updated = await backend.saveProfile({
        nickname: trimmedNickname,
        countryCode,
        countryFlag: activeFlag,
      });
      setProfile(updated);
      setNickname(updated.nickname);
      setCountryCode(updated.countryCode);
      setFeedbackSuccess(true);
      setProfileFeedback({ key: 'settings.profile.saved' });
    } catch {
      setFeedbackSuccess(false);
      setProfileFeedback({ key: 'settings.profile.saveError' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLinkWithGoogle = async (allowOAuthAccountSwitch = false) => {
    if (!supabaseReady || linkingGoogle || authStatus?.isGoogleLinked) return;
    setLinkingGoogle(true);
    setProfileFeedback(null);
    if (allowOAuthAccountSwitch) {
      setConfirmingGoogleSwitch(false);
    }
    try {
      const result = await linkAccountWithGoogle({ allowOAuthAccountSwitch });
      const feedbackKey = `settings.google.code.${result.code}` as TranslationKey;
      if (result.requiresOAuthSwitchConfirmation) {
        setConfirmingGoogleSwitch(true);
        setFeedbackSuccess(false);
        setProfileFeedback({ key: feedbackKey });
        return;
      }
      setConfirmingGoogleSwitch(false);
      setFeedbackSuccess(result.ok);
      setProfileFeedback({ key: feedbackKey });
      if (result.alreadyLinked) {
        const [loaded, status] = await Promise.all([
          backend.getProfile(),
          getAuthStatus(),
        ]);
        setProfile(loaded);
        setAuthStatus(status);
      }
    } catch {
      setFeedbackSuccess(false);
      setProfileFeedback({ key: 'settings.profile.googleLinkError' });
    } finally {
      setLinkingGoogle(false);
    }
  };

  const handleCopyGuestId = async () => {
    if (!profile?.guestId) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(profile.guestId);
        setCopiedGuestId(true);
        window.setTimeout(() => setCopiedGuestId(false), 1800);
      }
    } catch {
      // Ignorar si el portapapeles está restringido en el navegador
    }
  };

  const handleSecretTap = () => {
    if (!import.meta.env.DEV) return;
    const now = Date.now();
    const prev = secretTapRef.current;
    const nextCount = now - prev.lastAt <= 2000 ? prev.count + 1 : 1;
    if (nextCount >= 7) {
      secretTapRef.current = { count: 0, lastAt: 0 };
      setTestsConsoleOpen(true);
    } else {
      secretTapRef.current = { count: nextCount, lastAt: now };
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 overlay-safe-padding bg-black/85 backdrop-blur-md animate-fade-in"
    >
      <div className="relative w-full max-w-md mland:max-w-2xl max-h-[92dvh] flex flex-col rounded-3xl border-2 border-white/20 bg-gradient-to-b from-[#0b3d22] via-[#072916] to-[#041a0d] shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Cabecera */}
        <div className="px-4 py-3 mland:py-2 sm:px-5 sm:py-4 border-b border-white/15 bg-black/50 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-800 text-slate-200 flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] mland:text-[11px] font-mono-tabular font-extrabold uppercase tracking-widest text-[#ffd700] truncate">
                {t('settings.badge')}
              </div>
              <h2
                id="settings-title"
                onClick={import.meta.env.DEV ? handleSecretTap : undefined}
                className="font-display text-xl mland:text-lg sm:text-2xl font-bold text-white leading-tight truncate select-none"
              >
                {t('settings.title')}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('settings.closeAria')}
            className="tablet-touch-target w-10 h-10 rounded-xl bg-slate-900/80 border border-white/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 min-h-0 p-3.5 mland:p-3 sm:p-5 space-y-3 mland:space-y-0 mland:grid mland:grid-cols-2 mland:gap-3 mland:items-start sm:space-y-4 overflow-y-auto overflow-x-hidden">
          {/* Perfil del Míster */}
          <form
            onSubmit={handleSaveProfile}
            className="p-3 sm:p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-3 min-w-0"
          >
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <User className="w-4 h-4 text-[#ffd700] shrink-0" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-white truncate">
                  {t('settings.profile.title')}
                </h3>
              </div>
              {resolvedProfileFeedback && (
                <span
                  className={`text-[11px] font-mono-tabular font-bold shrink-0 ${
                    feedbackSuccess ? 'text-[#34d399]' : 'text-rose-300'
                  }`}
                >
                  {resolvedProfileFeedback}
                </span>
              )}
            </div>

            {loadingProfile && !profile ? (
              <p className="text-xs text-slate-400">{t('settings.profile.loading')}</p>
            ) : (
              <>
                {/* Apodo y País */}
                <div data-tutorial="settings-profile" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
                  <div className="space-y-1 min-w-0">
                    <label
                      htmlFor="settings-nickname"
                      className="block text-[11px] font-semibold text-slate-300"
                    >
                      {t('settings.profile.nicknameLabel')}
                    </label>
                    <input
                      id="settings-nickname"
                      type="text"
                      value={nickname}
                      onChange={(e) => {
                        setNickname(e.target.value);
                        if (profileFeedback) setProfileFeedback(null);
                      }}
                      maxLength={24}
                      placeholder={t('settings.profile.nicknamePlaceholder')}
                      className="w-full min-w-0 min-h-[42px] px-3 py-2 rounded-xl bg-slate-950/75 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] focus-visible:ring-2 focus-visible:ring-[#00f0ff]/60 transition-colors"
                    />
                  </div>

                  <div className="space-y-1 min-w-0">
                    <label
                      htmlFor="settings-country"
                      className="block text-[11px] font-semibold text-slate-300"
                    >
                      {t('settings.profile.countryLabel')}
                    </label>
                    <select
                      id="settings-country"
                      value={countryCode}
                      onChange={(e) => {
                        setCountryCode(e.target.value);
                        if (profileFeedback) setProfileFeedback(null);
                      }}
                      className="w-full min-w-0 min-h-[42px] px-2.5 py-2 rounded-xl bg-slate-950/75 border border-white/15 text-sm text-white focus:outline-none focus:border-[#00f0ff] focus-visible:ring-2 focus-visible:ring-[#00f0ff]/60 transition-colors cursor-pointer"
                    >
                      {!presetMatch && (
                        <option value={countryCode} className="bg-slate-950 text-white">
                          {activeFlag} {countryCode}
                        </option>
                      )}
                      {COUNTRY_PRESETS.map((country) => (
                        <option
                          key={country.code}
                          value={country.code}
                          className="bg-slate-950 text-white"
                        >
                          {country.flag} {country.code} · {formatRegionName(country.code, country.name)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {!isNicknameValid && (
                  <p className="text-[11px] text-amber-300">
                    {t('settings.profile.nicknameValidation', {
                      min: formatNumber(2),
                      max: formatNumber(24),
                    })}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={!isNicknameValid || !hasProfileChanges || savingProfile}
                  className={`w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${
                    !isNicknameValid || !hasProfileChanges || savingProfile
                      ? 'bg-white/10 text-slate-400 border border-white/10 cursor-not-allowed'
                      : 'arcade-btn-emerald cursor-pointer'
                  }`}
                >
                  <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {savingProfile
                      ? t('settings.profile.saving')
                      : t('settings.profile.saveButton')}
                  </span>
                </button>

                {/* ID de invitado / cuenta visible */}
                <div className="pt-2.5 border-t border-white/10 space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span className="font-semibold text-slate-300">
                      {authStatus?.isGoogleLinked
                        ? t('settings.profile.accountId')
                        : t('settings.profile.guestId')}
                    </span>
                    <span>{activeFlag} {countryCode}</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <code
                      data-testid="guest-id-value"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-950/70 text-[11px] font-mono-tabular text-slate-200 break-all select-all"
                    >
                      {profile?.guestId ?? '—'}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyGuestId}
                      disabled={!profile?.guestId}
                      aria-label={t('settings.profile.copyGuestIdAria')}
                      className="tablet-touch-target min-h-[36px] mland:min-h-[40px] px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-semibold flex items-center justify-center gap-1 shrink-0 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
                    >
                      {copiedGuestId ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#34d399]" aria-hidden="true" />
                          <span>{t('settings.profile.copied')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t('settings.profile.copy')}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Vincular con Google */}
                <div className="pt-2.5 border-t border-white/10 space-y-1.5 min-w-0">
                  {authStatus?.isGoogleLinked ? (
                    <div className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-950/50 border border-[#34d399]/40 text-xs font-bold text-[#34d399] flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 min-w-0">
                        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{t('settings.profile.googleLinked')}</span>
                      </span>
                      {authStatus.email && (
                        <span className="text-[10px] mland:text-[11px] font-mono-tabular text-emerald-200/80 truncate max-w-[160px]">
                          {authStatus.email}
                        </span>
                      )}
                    </div>
                  ) : (
                    <>
                      {confirmingGoogleSwitch ? (
                        <div
                          role="alert"
                          className="rounded-xl bg-amber-950/65 border border-amber-400/55 p-2.5 space-y-2"
                        >
                          <div className="flex items-start gap-2 text-[11px] text-amber-100 leading-snug">
                            <AlertTriangle className="w-4 h-4 text-[#ffd700] shrink-0 mt-0.5" aria-hidden="true" />
                            <div className="space-y-0.5">
                              <div className="font-bold text-[#ffd700]">
                                {t('settings.profile.googleSwitchConfirmTitle')}
                              </div>
                              <p>{t('settings.profile.googleSwitchConfirmDesc')}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={linkingGoogle}
                              onClick={() => setConfirmingGoogleSwitch(false)}
                              className="tablet-touch-target arcade-btn-slate flex-1 min-h-[38px] px-2.5 py-1.5 text-[11px] font-bold rounded-lg cursor-pointer"
                            >
                              {t('common.cancel')}
                            </button>
                            <button
                              type="button"
                              disabled={linkingGoogle}
                              onClick={() => void handleLinkWithGoogle(true)}
                              className="tablet-touch-target flex-1 min-h-[38px] px-2.5 py-1.5 text-[11px] font-bold rounded-lg cursor-pointer bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors"
                            >
                              {t('settings.profile.googleSwitchConfirmCta')}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={!supabaseReady || linkingGoogle}
                            onClick={() => void handleLinkWithGoogle(false)}
                            className={`w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${
                              supabaseReady && !linkingGoogle
                                ? 'arcade-btn-slate border border-white/20 cursor-pointer'
                                : 'bg-white/5 text-slate-400 border border-white/15 opacity-65 cursor-not-allowed'
                            }`}
                          >
                            <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>
                              {linkingGoogle
                                ? t('settings.profile.googleLinking')
                                : t('settings.profile.googleLink')}
                            </span>
                          </button>
                          {!supabaseReady ? (
                            <p className="text-[11px] text-slate-400 leading-snug">
                              {t('settings.profile.googleUnavailableHint')}
                            </p>
                          ) : (
                            <p className="text-[11px] text-slate-400 leading-snug">
                              {t('settings.profile.googleGuestHint')}
                            </p>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </form>

          {/* Columna derecha en horizontal: Idioma, Audio, Info, Abandonar y Reset */}
          <div className="space-y-3 min-w-0">
          {/* Selector de Idioma */}
          <div data-tutorial="settings-controls" className="p-3 sm:p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-2.5 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <Globe className="w-5 h-5 text-[#00f0ff] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <div className="font-display text-base font-bold text-white truncate">
                  {t('settings.language.title')}
                </div>
                <div className="text-xs text-slate-400 truncate">
                  {t('settings.language.subtitle')}
                </div>
              </div>
            </div>

            <div
              role="group"
              aria-label={t('settings.language.selectorAria')}
              className="grid grid-cols-2 gap-2"
            >
              <button
                type="button"
                aria-pressed={lang === 'es'}
                onClick={() => setLang('es')}
                className={`tablet-touch-target min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${
                  lang === 'es'
                    ? 'bg-[#00f0ff] text-slate-950 font-black shadow-[0_0_12px_rgba(0,240,255,0.3)]'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white border border-white/10'
                }`}
              >
                🇪🇸 {t('settings.language.es')}
              </button>
              <button
                type="button"
                aria-pressed={lang === 'en'}
                onClick={() => setLang('en')}
                className={`tablet-touch-target min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${
                  lang === 'en'
                    ? 'bg-[#00f0ff] text-slate-950 font-black shadow-[0_0_12px_rgba(0,240,255,0.3)]'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white border border-white/10'
                }`}
              >
                🇬🇧 {t('settings.language.en')}
              </button>
            </div>
          </div>

          {/* Audio / Jukebox */}
          <div className="p-3 sm:p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-3 min-w-0">
            {/* Música */}
            <div className="space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-3 min-w-0">
                  {musicEnabled ? (
                    <Music className="w-5 h-5 text-[#ffd700] shrink-0" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-5 h-5 text-slate-500 shrink-0" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold text-white truncate">
                      {t('settings.audio.musicTitle')}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {t('settings.audio.musicSubtitle')}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  aria-pressed={musicEnabled}
                  onClick={onToggleMusic}
                  className={`tablet-touch-target min-h-[38px] mland:min-h-[40px] px-3 py-1.5 rounded-xl font-mono-tabular text-xs font-black cursor-pointer transition-colors shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${
                    musicEnabled
                      ? 'bg-[#ffd700] text-slate-950'
                      : 'bg-white/10 text-slate-400 hover:bg-white/20'
                  }`}
                >
                  {musicEnabled ? t('settings.audio.on') : t('settings.audio.off')}
                </button>
              </div>

              <div className="flex items-center gap-2.5 pl-8">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(musicVolume * 100)}
                  onChange={(e) => onChangeMusicVolume(Number(e.target.value) / 100)}
                  aria-label={t('settings.audio.musicVolumeAria')}
                  className="flex-1 min-w-0 accent-[#ffd700] cursor-pointer"
                />
                <span className="w-9 text-right text-[11px] font-mono-tabular font-bold text-slate-300 shrink-0">
                  {formatNumber(Math.round(musicVolume * 100))}%
                </span>
              </div>
            </div>

            <div className="border-t border-white/10 pt-3 space-y-2 min-w-0">
              {/* Efectos */}
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-3 min-w-0">
                  {soundEnabled ? (
                    <Volume2 className="w-5 h-5 text-[#00f0ff] shrink-0" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-5 h-5 text-slate-500 shrink-0" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold text-white truncate">
                      {t('settings.audio.sfxTitle')}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {t('settings.audio.sfxSubtitle')}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  aria-pressed={soundEnabled}
                  onClick={onToggleSound}
                  className={`tablet-touch-target min-h-[38px] mland:min-h-[40px] px-3 py-1.5 rounded-xl font-mono-tabular text-xs font-black cursor-pointer transition-colors shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${
                    soundEnabled
                      ? 'bg-[#00f0ff] text-slate-950'
                      : 'bg-white/10 text-slate-400 hover:bg-white/20'
                  }`}
                >
                  {soundEnabled ? t('settings.audio.on') : t('settings.audio.off')}
                </button>
              </div>

              <div className="flex items-center gap-2.5 pl-8">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(sfxVolume * 100)}
                  onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
                  aria-label={t('settings.audio.sfxVolumeAria')}
                  className="flex-1 min-w-0 accent-[#00f0ff] cursor-pointer"
                />
                <span className="w-9 text-right text-[11px] font-mono-tabular font-bold text-slate-300 shrink-0">
                  {formatNumber(Math.round(sfxVolume * 100))}%
                </span>
              </div>
            </div>
          </div>

          {/* Instalar App (PWA) */}
          {(canInstall || isIosSafari || isInstalled) && (
            <div className="p-3 sm:p-3.5 rounded-2xl bg-black/40 border border-[#34d399]/25 space-y-2.5 min-w-0">
              <div className="flex items-start gap-2.5 min-w-0">
                <Download
                  className="w-5 h-5 text-[#34d399] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-white leading-tight">
                    {t('pwa.install.title')}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                    {t('pwa.install.subtitle')}
                  </p>
                </div>
              </div>

              {isInstalled ? (
                <div className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-emerald-950/50 border border-[#34d399]/40 text-xs font-bold text-[#34d399] flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{t('pwa.install.installed')}</span>
                </div>
              ) : canInstall ? (
                <button
                  type="button"
                  onClick={() => void promptInstall()}
                  className="tablet-touch-target arcade-btn-emerald w-full min-h-[42px] py-2 px-3 text-xs font-extrabold rounded-xl cursor-pointer flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('pwa.install.cta')}</span>
                </button>
              ) : isIosSafari ? (
                <div className="px-3 py-2.5 rounded-xl bg-emerald-950/45 border border-emerald-400/30 text-[11px] text-emerald-100 flex items-start gap-2 leading-snug">
                  <Share className="w-4 h-4 text-[#ffd700] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{t('pwa.install.iosHint')}</span>
                </div>
              ) : null}
            </div>
          )}

          {/* Info del Motor */}
          <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-1.5 text-xs text-slate-300">
            <div className="flex items-center gap-2 text-white font-bold font-display text-sm">
              <ShieldCheck className="w-4 h-4 text-[#34d399] shrink-0" />
              {t('settings.engine.title')}
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              {t('settings.engine.description', {
                count: formatNumber(7500),
                prefixes: formatNumber(18),
              })}
            </p>
          </div>

          {/* Tutorial Guiado */}
          {onReplayTutorial && (
            <div className="p-3.5 rounded-2xl bg-black/40 border border-[#ffd700]/25 space-y-2.5 min-w-0">
              <div className="flex items-start gap-2.5 min-w-0">
                <GraduationCap
                  className="w-5 h-5 text-[#ffd700] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-white leading-tight">
                    {t('settings.tutorial.title')}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                    {t('settings.tutorial.description')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-expanded={tutorialPickerOpen}
                onClick={() => {
                  setTutorialPickerOpen((prev) => !prev);
                  setTutorialQueued(false);
                }}
                className="tablet-touch-target arcade-btn-gold w-full min-h-[42px] py-2 px-3 text-xs font-extrabold rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
              >
                <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('settings.tutorial.cta')}</span>
              </button>

              {tutorialPickerOpen && (
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="text-[11px] font-semibold text-emerald-200/90">
                    {t('settings.tutorial.choosePrompt')}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const startedNow = onReplayTutorial();
                      setTutorialPickerOpen(false);
                      if (!startedNow) {
                        setTutorialQueued(true);
                      }
                    }}
                    className="tablet-touch-target arcade-btn-emerald w-full min-h-[40px] py-2 px-3 text-xs font-extrabold rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('settings.tutorial.full')}</span>
                  </button>

                  <div className="grid grid-cols-2 gap-1.5">
                    {ALL_TUTORIAL_SECTIONS.map((sectionId) => (
                      <button
                        key={sectionId}
                        type="button"
                        onClick={() => {
                          const startedNow = onReplayTutorial(sectionId);
                          setTutorialPickerOpen(false);
                          if (!startedNow) {
                            setTutorialQueued(true);
                          }
                        }}
                        className="tablet-touch-target min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-slate-100 text-left truncate cursor-pointer transition-colors"
                      >
                        {t(`settings.tutorial.section.${sectionId}` as TranslationKey)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tutorialQueued && (
                <p
                  role="status"
                  className="text-[11px] font-semibold text-[#34d399] text-center leading-snug"
                >
                  {t('settings.tutorial.queued')}
                </p>
              )}
            </div>
          )}

          {/* Abandonar Run Activa */}
          {hasActiveRun && onAbandonRun && (
            <div className="p-3.5 rounded-2xl bg-amber-950/30 border border-amber-500/30 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-amber-200">
                    {t('settings.abandon.title')}
                  </div>
                  <p className="text-xs text-amber-200/80 mt-0.5 leading-relaxed">
                    {t('settings.abandon.description')}
                  </p>
                </div>
              </div>

              {!confirmingAbandon ? (
                <button
                  type="button"
                  onClick={() => setConfirmingAbandon(true)}
                  className="w-full min-h-[42px] py-2.5 text-xs font-bold rounded-xl cursor-pointer flex items-center justify-center gap-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t('settings.abandon.cta')}
                </button>
              ) : (
                <div className="space-y-2 pt-1 border-t border-amber-500/20">
                  <p className="text-[11px] font-mono-tabular text-amber-300 text-center font-bold">
                    {t('settings.abandon.confirmPrompt')}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingAbandon(false)}
                      className="tablet-touch-target arcade-btn-slate flex-1 min-h-[40px] py-2 text-xs font-bold rounded-xl cursor-pointer"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onAbandonRun();
                        setConfirmingAbandon(false);
                        onClose();
                      }}
                      className="tablet-touch-target flex-1 min-h-[40px] py-2 text-xs font-bold rounded-xl cursor-pointer bg-amber-600 hover:bg-amber-500 text-slate-950 font-mono-tabular transition-colors"
                    >
                      {t('common.confirm')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Reset Data */}
          <div className="p-3.5 rounded-2xl bg-rose-950/30 border border-rose-500/30 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <div className="font-display text-base font-bold text-rose-200">
                  {t('settings.reset.title')}
                </div>
                <p className="text-xs text-rose-200/80 mt-0.5 leading-relaxed">
                  {t('settings.reset.description')}
                </p>
              </div>
            </div>

            {!confirmingReset ? (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="arcade-btn-crimson w-full min-h-[42px] py-2.5 text-xs font-bold rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t('settings.reset.cta')}
              </button>
            ) : (
              <div className="space-y-2 pt-1 border-t border-rose-500/20">
                <p className="text-[11px] font-mono-tabular text-rose-300 text-center font-bold">
                  {t('settings.reset.confirmPrompt')}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="tablet-touch-target arcade-btn-slate flex-1 min-h-[40px] py-2 text-xs font-bold rounded-xl cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllData();
                      setConfirmingReset(false);
                      onClose();
                    }}
                    className="tablet-touch-target arcade-btn-crimson flex-1 min-h-[40px] py-2 text-xs font-bold rounded-xl cursor-pointer"
                  >
                    {t('settings.reset.confirmCta')}
                  </button>
                </div>
              </div>
            )}
          </div>
          </div>
        </div>

        {/* Pie */}
        <div className="p-3 mland:py-2 sm:p-4 border-t border-white/10 bg-black/40 flex items-center justify-between gap-2 shrink-0">
          <span
            onClick={import.meta.env.DEV ? handleSecretTap : undefined}
            className="text-[11px] font-mono-tabular text-slate-500/80 select-none"
          >
            v{RULES_VERSION}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="tablet-touch-target arcade-btn-slate min-h-[40px] px-5 py-2 text-xs font-bold rounded-xl cursor-pointer"
          >
            {t('common.accept')}
          </button>
        </div>
      </div>

      {import.meta.env.DEV && testsConsoleOpen && LazyUnitTestsConsole && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('settings.testsConsoleAria')}
          className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-5 overlay-safe-padding bg-black/90 backdrop-blur-md"
        >
          <div className="w-full max-w-3xl h-[92dvh] max-h-[92dvh] flex flex-col min-h-0">
            <React.Suspense fallback={null}>
              <LazyUnitTestsConsole
                onClose={() => setTestsConsoleOpen(false)}
                onLaunchMutatorTest={
                  onLaunchMutatorTest
                    ? (modifierId) => {
                        setTestsConsoleOpen(false);
                        onClose();
                        onLaunchMutatorTest(modifierId);
                      }
                    : undefined
                }
              />
            </React.Suspense>
          </div>
        </div>
      )}
    </div>
  );
};

