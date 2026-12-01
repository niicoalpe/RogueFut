import React, { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Crown, Flame, Shield, Sparkles, Sprout, Trash2, X } from 'lucide-react';
import {
  ATTRIBUTE_RULES,
  POSITION_ROLE_RULES,
  SYNERGY_TAG_RULES,
} from '../core/rulesMetadata';
import { PlayerCard, Position, SynergyTag } from '../core/types';
import {
  CardLang,
  EDITION_META_I18N,
  getCardDisplayMeta,
  POSITION_BANNER,
  POSITION_LABELS_I18N,
} from './CollectibleCard';

interface CardDetailSheetProps {
  card: PlayerCard | null;
  lang?: CardLang;
  isSelected?: boolean;
  selectionOrder?: number;
  isExhausted?: boolean;
  isFinisher?: boolean;
  isFalso9?: boolean;
  blockedByBossModifier?: boolean;
  finisherBonusChips?: number;
  canRemove?: boolean;
  onRemove?: () => void;
  onClose: () => void;
}

const SHEET_TEXTS: Record<
  CardLang,
  {
    sheetLabel: string;
    closeAria: string;
    closeBtn: string;
    removeBtn: string;
    inPlayBadge: (order: number) => string;
    exhaustedBadge: string;
    finisherBadge: string;
    false9Badge: string;
    blockedWarning: string;
    matchesPlayed: (n: number) => string;
    statsHeading: string;
    calName: string;
    calHint: string;
    fisName: string;
    fisHint: (fis: number) => string;
    menName: string;
    menHint: string;
    editionHeading: string;
    traitHeading: string;
    noTrait: string;
    roleHeading: string;
    tagsHeading: string;
    noTags: string;
    canteranoNativeNote: string;
    roleHints: Record<Position, string>;
    tagEffects: Record<SynergyTag, string>;
  }
> = {
  es: {
    sheetLabel: 'Detalle del cromo',
    closeAria: 'Cerrar detalle del cromo',
    closeBtn: 'Cerrar',
    removeBtn: 'Quitar de la jugada',
    inPlayBadge: (order) => `En jugada · #${order}`,
    exhaustedBadge: 'Agotado este partido',
    finisherBadge: 'Remate +50%',
    false9Badge: 'Falso 9',
    blockedWarning: 'SIN PEGADA: Barro extremo bloquea cromos con Físico < 60',
    matchesPlayed: (n) => `${n} ${n === 1 ? 'partido' : 'partidos'}`,
    statsHeading: 'Estadísticas',
    calName: ATTRIBUTE_RULES.calidad.label.es,
    calHint: ATTRIBUTE_RULES.calidad.hint.es,
    fisName: ATTRIBUTE_RULES.fisico.label.es,
    fisHint: () => ATTRIBUTE_RULES.fisico.hint.es,
    menName: ATTRIBUTE_RULES.mentalidad.label.es,
    menHint: ATTRIBUTE_RULES.mentalidad.hint.es,
    editionHeading: 'Edición y habilidad',
    traitHeading: 'Rasgo del jugador',
    noTrait: 'Sin rasgo especial',
    roleHeading: 'Rol táctico por posición',
    tagsHeading: 'Etiquetas de sinergia y combos',
    noTags: 'Sin etiquetas de sinergia',
    canteranoNativeNote: 'Incluida por edición Canterano (sinergia + combo acumulables).',
    roleHints: {
      POR: POSITION_ROLE_RULES.POR.detailHint.es,
      DEF: POSITION_ROLE_RULES.DEF.detailHint.es,
      MED: POSITION_ROLE_RULES.MED.detailHint.es,
      DEL: POSITION_ROLE_RULES.DEL.detailHint.es,
    },
    tagEffects: {
      Canterano: SYNERGY_TAG_RULES.Canterano.synergyEffect.es,
      Veterano: SYNERGY_TAG_RULES.Veterano.synergyEffect.es,
      Crack: SYNERGY_TAG_RULES.Crack.synergyEffect.es,
      Bocazas: SYNERGY_TAG_RULES.Bocazas.synergyEffect.es,
      Muro: SYNERGY_TAG_RULES.Muro.synergyEffect.es,
      Tanque: SYNERGY_TAG_RULES.Tanque.synergyEffect.es,
    },
  },
  en: {
    sheetLabel: 'Card details',
    closeAria: 'Close card details',
    closeBtn: 'Close',
    removeBtn: 'Remove from play',
    inPlayBadge: (order) => `In play · #${order}`,
    exhaustedBadge: 'Exhausted this match',
    finisherBadge: 'Finish +50%',
    false9Badge: 'False 9',
    blockedWarning: 'NO POWER: Extreme mud blocks cards with Physical < 60',
    matchesPlayed: (n) => `${n} ${n === 1 ? 'match' : 'matches'}`,
    statsHeading: 'Stats',
    calName: ATTRIBUTE_RULES.calidad.label.en,
    calHint: ATTRIBUTE_RULES.calidad.hint.en,
    fisName: ATTRIBUTE_RULES.fisico.label.en,
    fisHint: () => ATTRIBUTE_RULES.fisico.hint.en,
    menName: ATTRIBUTE_RULES.mentalidad.label.en,
    menHint: ATTRIBUTE_RULES.mentalidad.hint.en,
    editionHeading: 'Edition & ability',
    traitHeading: 'Player trait',
    noTrait: 'No special trait',
    roleHeading: 'Positional tactical role',
    tagsHeading: 'Synergy tags & combos',
    noTags: 'No synergy tags',
    canteranoNativeNote: 'Included by Academy edition (synergy + combo stack).',
    roleHints: {
      POR: POSITION_ROLE_RULES.POR.detailHint.en,
      DEF: POSITION_ROLE_RULES.DEF.detailHint.en,
      MED: POSITION_ROLE_RULES.MED.detailHint.en,
      DEL: POSITION_ROLE_RULES.DEL.detailHint.en,
    },
    tagEffects: {
      Canterano: SYNERGY_TAG_RULES.Canterano.synergyEffect.en,
      Veterano: SYNERGY_TAG_RULES.Veterano.synergyEffect.en,
      Crack: SYNERGY_TAG_RULES.Crack.synergyEffect.en,
      Bocazas: SYNERGY_TAG_RULES.Bocazas.synergyEffect.en,
      Muro: SYNERGY_TAG_RULES.Muro.synergyEffect.en,
      Tanque: SYNERGY_TAG_RULES.Tanque.synergyEffect.en,
    },
  },
};

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export const CardDetailSheet: React.FC<CardDetailSheetProps> = ({
  card,
  lang = 'es',
  isSelected = false,
  selectionOrder = 0,
  isExhausted = false,
  isFinisher = false,
  isFalso9 = false,
  blockedByBossModifier = false,
  finisherBonusChips = 0,
  canRemove = false,
  onRemove,
  onClose,
}) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);
  const swipeStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startY: number;
    startTime: number;
    lastDy: number;
  } | null>(null);

  useEffect(() => {
    if (!card) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [card, onClose]);

  const applySwipeTransform = useCallback((dy: number, withTransition: boolean) => {
    const el = sheetRef.current;
    if (!el) return;
    const reduced = prefersReducedMotion();
    el.style.transition =
      withTransition && !reduced
        ? 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)'
        : 'none';
    el.style.transform = dy > 0 ? `translate3d(0, ${dy}px, 0)` : 'translate3d(0, 0, 0)';
  }, []);

  const handleSheetPointerDown = (
    e: React.PointerEvent,
    fromHeader: boolean
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const bodyEl = bodyScrollRef.current;
    if (!fromHeader && bodyEl && bodyEl.scrollTop > 2) {
      return;
    }
    swipeStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      startTime: performance.now(),
      lastDy: 0,
    };
  };

  const handleSheetPointerMove = (e: React.PointerEvent) => {
    const st = swipeStateRef.current;
    if (!st || !st.active || st.pointerId !== e.pointerId) return;
    const dy = e.clientY - st.startY;
    if (dy <= 0) {
      st.lastDy = 0;
      applySwipeTransform(0, false);
      return;
    }
    const bodyEl = bodyScrollRef.current;
    if (bodyEl && bodyEl.scrollTop > 2) {
      st.active = false;
      applySwipeTransform(0, true);
      return;
    }
    st.lastDy = dy;
    applySwipeTransform(dy, false);
  };

  const handleSheetPointerEnd = (e: React.PointerEvent) => {
    const st = swipeStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const elapsed = Math.max(1, performance.now() - st.startTime);
    const velocity = st.lastDy / elapsed;
    const shouldClose = st.active && (st.lastDy > 72 || (st.lastDy > 24 && velocity > 0.45));
    swipeStateRef.current = null;

    if (shouldClose) {
      onClose();
    } else {
      applySwipeTransform(0, true);
    }
  };

  if (!card || typeof document === 'undefined') return null;

  const t = SHEET_TEXTS[lang];
  const pos = POSITION_BANNER[card.position];
  const posLabels = POSITION_LABELS_I18N[lang][card.position];
  const editionInfo = EDITION_META_I18N[lang][card.edition];
  const { editionLabel } = getCardDisplayMeta(card, lang);
  const effectiveTags: SynergyTag[] =
    card.edition === 'CANTERANO' && !card.tags.includes('Canterano')
      ? [...card.tags, 'Canterano']
      : [...card.tags];
  const isMaldito = card.edition === 'MALDITO';
  const isHolo = card.edition === 'HOLOGRAFICO';

  const cardSurfaceClass =
    card.edition === 'FOIL'
      ? 'edition-foil'
      : card.edition === 'CANTERANO'
      ? 'card-stock edition-canterano'
      : isMaldito
      ? 'edition-maldito'
      : 'card-stock border border-black/20';

  const innerCard = (
    <div
      className={`relative rounded-2xl overflow-hidden ${cardSurfaceClass} shadow-lg`}
    >
      {/* Cabecera de Posición y Nacionalidad */}
      <div
        className={`${pos.bg} ${pos.text} px-3.5 py-2 flex items-center justify-between gap-2 border-b-2 ${pos.border}`}
      >
        <div className="font-display text-lg font-extrabold tracking-wide leading-none flex items-center gap-2 min-w-0">
          <span>{posLabels.label}</span>
          <span className="opacity-90">· {posLabels.fullName}</span>
          {card.nationalityCode && (
            <span className="font-mono-tabular text-xs font-bold opacity-85">
              {card.nationalityCode}
            </span>
          )}
        </div>
        {card.matchesPlayed !== undefined && card.matchesPlayed > 0 && (
          <span className="font-mono-tabular text-[11px] font-bold opacity-85 shrink-0">
            {t.matchesPlayed(card.matchesPlayed)}
          </span>
        )}
      </div>

      <div className="p-3.5 space-y-3">
        {/* Nombre y badges de estado */}
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3
              className={`font-display text-2xl font-extrabold leading-tight ${
                isMaldito ? 'text-purple-50' : 'text-slate-950'
              }`}
            >
              {card.name}
            </h3>
            <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
              {isSelected && selectionOrder > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-slate-950 text-[#ffd700] border border-[#ffd700]/70 font-mono-tabular text-[11px] font-extrabold">
                  {t.inPlayBadge(selectionOrder)}
                </span>
              )}
              {isExhausted && (
                <span className="px-2 py-0.5 rounded-md bg-slate-950 text-sky-200 border border-sky-400/60 font-mono-tabular text-[11px] font-extrabold">
                  {t.exhaustedBadge}
                </span>
              )}
            </div>
          </div>

          {(isFinisher || isFalso9 || card.nationality) && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {card.nationality && (
                <span
                  className={
                    isMaldito ? 'text-purple-200/85' : 'text-slate-600 font-medium'
                  }
                >
                  {card.nationality}
                </span>
              )}
              {isFinisher && !blockedByBossModifier && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#ffd700] text-slate-950 font-mono-tabular text-[11px] font-extrabold">
                  <Crown className="w-3 h-3" aria-hidden="true" />
                  {t.finisherBadge}
                  {finisherBonusChips > 0 ? ` (+${finisherBonusChips} PG)` : ''}
                </span>
              )}
              {isFalso9 && !isFinisher && !blockedByBossModifier && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono-tabular text-[11px] font-extrabold">
                  <Crown className="w-3 h-3" aria-hidden="true" />
                  {t.false9Badge}
                </span>
              )}
            </div>
          )}
        </div>

        {blockedByBossModifier && (
          <div className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold">
            {t.blockedWarning}
          </div>
        )}

        {/* Estadísticas grandes CAL / FIS / MEN */}
        <div>
          <div
            className={`text-[11px] font-bold uppercase tracking-wider mb-1 ${
              isMaldito ? 'text-purple-200/80' : 'text-slate-500'
            }`}
          >
            {t.statsHeading}
          </div>
          <div
            className={`grid grid-cols-3 gap-1.5 rounded-xl p-2 border ${
              isMaldito
                ? 'bg-purple-950/65 border-purple-400/35'
                : 'bg-slate-900/5 border-slate-900/15'
            }`}
          >
            <div className="text-center px-1">
              <div
                className={`text-[10px] mland:text-[11px] font-bold uppercase tracking-wider ${
                  isMaldito ? 'text-purple-200' : 'text-slate-600'
                }`}
              >
                {t.calName}
              </div>
              <div
                className={`font-mono-tabular text-xl font-extrabold leading-tight ${
                  blockedByBossModifier
                    ? 'line-through text-rose-500'
                    : isMaldito
                    ? 'text-[#00f0ff]'
                    : 'text-sky-700'
                }`}
              >
                {card.attributes.calidad}
              </div>
              <div
                className={`text-[10px] mland:text-[11px] leading-tight ${
                  isMaldito ? 'text-purple-200/75' : 'text-slate-500'
                }`}
              >
                {t.calHint}
              </div>
            </div>

            <div className="text-center px-1 border-x border-current/15">
              <div
                className={`text-[10px] mland:text-[11px] font-bold uppercase tracking-wider ${
                  isMaldito ? 'text-purple-200' : 'text-slate-600'
                }`}
              >
                {t.fisName}
              </div>
              <div
                className={`font-mono-tabular text-xl font-extrabold leading-tight ${
                  blockedByBossModifier
                    ? 'text-rose-500'
                    : isMaldito
                    ? 'text-purple-50'
                    : 'text-slate-900'
                }`}
              >
                {card.attributes.fisico}
              </div>
              <div
                className={`text-[10px] mland:text-[11px] leading-tight ${
                  isMaldito ? 'text-purple-200/75' : 'text-slate-500'
                }`}
              >
                {t.fisHint(card.attributes.fisico)}
              </div>
            </div>

            <div className="text-center px-1">
              <div
                className={`text-[10px] mland:text-[11px] font-bold uppercase tracking-wider ${
                  isMaldito ? 'text-purple-200' : 'text-slate-600'
                }`}
              >
                {t.menName}
              </div>
              <div
                className={`font-mono-tabular text-xl font-extrabold leading-tight ${
                  isMaldito ? 'text-purple-50' : 'text-slate-900'
                }`}
              >
                {card.attributes.mentalidad}
              </div>
              <div
                className={`text-[10px] mland:text-[11px] leading-tight ${
                  isMaldito ? 'text-purple-200/75' : 'text-slate-500'
                }`}
              >
                {t.menHint}
              </div>
            </div>
          </div>
        </div>

        {/* Edición y Habilidad */}
        <div
          className={`rounded-xl p-2.5 border ${
            isMaldito
              ? 'bg-purple-950/50 border-purple-400/30'
              : 'bg-white/60 border-slate-900/10'
          }`}
        >
          <div
            className={`text-[11px] font-bold uppercase tracking-wider mb-1 ${
              isMaldito ? 'text-purple-200/80' : 'text-slate-500'
            }`}
          >
            {t.editionHeading}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-sm font-extrabold ${
                isMaldito ? 'text-purple-100' : 'text-slate-900'
              }`}
            >
              {card.edition === 'FOIL' && (
                <Sparkles className="w-4 h-4 text-cyan-700 shrink-0" aria-hidden="true" />
              )}
              {isHolo && (
                <Sparkles className="w-4 h-4 text-fuchsia-700 shrink-0" aria-hidden="true" />
              )}
              {card.edition === 'CANTERANO' && (
                <Sprout className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              )}
              {isMaldito && (
                <Flame className="w-4 h-4 text-purple-300 shrink-0" aria-hidden="true" />
              )}
              {card.edition === 'NORMAL' && (
                <Shield className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              )}
              {editionLabel ?? editionInfo.label}
            </span>
            <span
              className={`font-mono-tabular text-xs font-bold ${
                isMaldito ? 'text-[#00f0ff]' : 'text-slate-700'
              }`}
            >
              {card.edition === 'NORMAL'
                ? `+${card.attributes.calidad} ${lang === 'en' ? 'POWER' : 'PEGADA'}`
                : editionInfo.effect}
            </span>
          </div>
        </div>

        {/* Rasgo del Jugador + Rol Táctico */}
        <div
          className={`rounded-xl p-2.5 border space-y-2 ${
            isMaldito
              ? 'bg-purple-950/50 border-purple-400/30'
              : 'bg-white/60 border-slate-900/10'
          }`}
        >
          <div>
            <div
              className={`text-[11px] font-bold uppercase tracking-wider mb-0.5 ${
                isMaldito ? 'text-purple-200/80' : 'text-slate-500'
              }`}
            >
              {t.traitHeading}
            </div>
            <div
              className={`text-sm font-bold leading-snug ${
                isMaldito ? 'text-amber-200' : 'text-amber-950'
              }`}
            >
              {card.trait && card.trait.trim() ? card.trait : t.noTrait}
            </div>
          </div>

          <div className="pt-1.5 border-t border-current/10">
            <div
              className={`text-[11px] font-bold uppercase tracking-wider mb-0.5 ${
                isMaldito ? 'text-purple-200/80' : 'text-slate-500'
              }`}
            >
              {t.roleHeading}
            </div>
            <p
              className={`text-xs leading-snug ${
                isMaldito ? 'text-purple-100/90' : 'text-slate-700'
              }`}
            >
              {t.roleHints[card.position]}
            </p>
          </div>
        </div>

        {/* Todas las Etiquetas y Sinergias */}
        <div
          className={`rounded-xl p-2.5 border ${
            isMaldito
              ? 'bg-purple-950/50 border-purple-400/30'
              : 'bg-white/60 border-slate-900/10'
          }`}
        >
          <div
            className={`text-[11px] font-bold uppercase tracking-wider mb-1.5 ${
              isMaldito ? 'text-purple-200/80' : 'text-slate-500'
            }`}
          >
            {t.tagsHeading}
          </div>

          {effectiveTags.length > 0 ? (
            <div className="space-y-2">
              {effectiveTags.map((tag) => {
                const rule = SYNERGY_TAG_RULES[tag];
                const combo = rule?.associatedCombo;
                return (
                  <div key={tag} className="flex items-start gap-2 text-xs leading-snug">
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold shrink-0 ${
                        isMaldito
                          ? 'bg-purple-900/90 text-[#00f0ff] border border-purple-400/50'
                          : 'bg-emerald-950/10 text-emerald-900 border border-emerald-800/25'
                      }`}
                    >
                      {rule ? rule.label[lang] : tag}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className={isMaldito ? 'text-purple-100/90' : 'text-slate-700'}>
                        {t.tagEffects[tag]}
                      </div>
                      {combo && (
                        <div
                          className={`text-[11px] font-semibold ${
                            isMaldito ? 'text-[#fde047]' : 'text-emerald-900'
                          }`}
                        >
                          {lang === 'en' ? 'Stackable combo' : 'Combo acumulable'}:{' '}
                          {combo.name[lang]} ({combo.requirement[lang]} → {combo.effect[lang]})
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className={`text-xs ${isMaldito ? 'text-purple-200/75' : 'text-slate-500'}`}>
              {t.noTags}
            </p>
          )}

          {card.edition === 'CANTERANO' && (
            <p
              className={`mt-1.5 text-[11px] font-semibold ${
                isMaldito ? 'text-emerald-300' : 'text-emerald-800'
              }`}
            >
              {t.canteranoNativeNote}
            </p>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end md:items-center mland:items-center justify-center md:p-4 mland:p-2 overlay-safe-padding"
      role="dialog"
      aria-modal="true"
      aria-label={t.sheetLabel}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className="animate-sheet-backdrop fixed inset-0 bg-black/75 backdrop-blur-[2px]"
      />

      {/* Hoja Inferior (móvil) / Modal Centrado (tablet & PC & móvil apaisado) */}
      <div
        ref={sheetRef}
        onPointerMove={handleSheetPointerMove}
        onPointerUp={handleSheetPointerEnd}
        onPointerCancel={handleSheetPointerEnd}
        className="gpu-layer animate-sheet-up relative z-10 w-full max-w-[480px] mland:max-w-[540px] max-h-[86dvh] md:max-h-[90dvh] mland:max-h-[92dvh] rounded-t-3xl md:rounded-3xl mland:rounded-2xl border-t-2 border-x-2 md:border-2 mland:border-2 border-[#ffd700]/55 bg-[#0b1914] shadow-[0_-16px_44px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
      >
        {/* Cabecera de arrastre + cerrar */}
        <div
          onPointerDown={(e) => handleSheetPointerDown(e, true)}
          className="shrink-0 px-4 pt-2.5 pb-2 flex items-center justify-between gap-2 border-b border-white/10 touch-none select-none"
        >
          <div className="w-10" aria-hidden="true" />
          <div className="flex flex-col items-center gap-1">
            <span className="w-10 h-1.5 rounded-full bg-white/30" aria-hidden="true" />
            <span className="font-display text-xs font-bold uppercase tracking-wider text-emerald-200/80">
              {t.sheetLabel}
            </span>
          </div>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            aria-label={t.closeAria}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ffd700]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Contenido scrollable de la carta */}
        <div
          ref={bodyScrollRef}
          onPointerDown={(e) => handleSheetPointerDown(e, false)}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5"
        >
          {isHolo ? (
            <div className="edition-holo-frame p-[3px] rounded-[18px]">{innerCard}</div>
          ) : (
            innerCard
          )}
        </div>

        {/* Botonera inferior: Quitar (si está en casilla) y/o Cerrar */}
        {canRemove && onRemove && (
          <div className="shrink-0 px-3.5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-white/10 bg-black/45 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onRemove();
                onClose();
              }}
              className="tablet-touch-target arcade-btn-crimson flex-1 min-h-[46px] px-4 py-2 rounded-xl font-display text-base font-bold tracking-wide inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.removeBtn}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="tablet-touch-target arcade-btn-slate min-h-[46px] px-4 py-2 rounded-xl font-display text-base font-bold cursor-pointer border border-white/15"
            >
              {t.closeBtn}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
