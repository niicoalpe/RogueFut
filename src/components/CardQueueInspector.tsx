import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Crown,
  GripVertical,
  RotateCcw,
} from 'lucide-react';
import { getLocalizedFormationText, hasFiveThreeTwoBonus } from '../core';
import { SYNERGY_TAG_RULES } from '../core/rulesMetadata';
import { BossModifierId, CardEdition, FormationId, PlayerCard } from '../core/types';
import { useI18n } from '../i18n';
import {
  EDITION_META_I18N,
  POSITION_BANNER,
  POSITION_LABELS_I18N,
} from './CollectibleCard';

interface CardQueueInspectorProps {
  squad: PlayerCard[];
  queueCursor: number;
  formation: FormationId;
  activeChainIds: Set<string>;
  finisherCardId: string | null;
  campaignMode?: boolean;
  locked?: boolean;
  bossModifier?: BossModifierId;
  onMoveCard: (fromIndex: number, toIndex: number) => void;
  onUpdateEdition: (cardId: string, edition: CardEdition) => void;
  onUpdateCalidad: (cardId: string, calidad: number) => void;
  onResetSquad: () => void;
}

const EDITIONS: readonly CardEdition[] = [
  'NORMAL',
  'FOIL',
  'HOLOGRAFICO',
  'CANTERANO',
  'MALDITO',
];

export const CardQueueInspector: React.FC<CardQueueInspectorProps> = ({
  squad,
  queueCursor,
  formation,
  activeChainIds,
  finisherCardId,
  campaignMode = false,
  locked = false,
  bossModifier = 'NONE',
  onMoveCard,
  onUpdateEdition,
  onUpdateCalidad,
  onResetSquad,
}) => {
  const { t, lang } = useI18n();
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const defCount = squad.filter((c) => c.position === 'DEF').length;
  const medCount = squad.filter((c) => c.position === 'MED').length;
  const delCount = squad.filter((c) => c.position === 'DEL').length;
  const fiveThreeTwoActive = hasFiveThreeTwoBonus(squad, formation);

  const handleDragStart = (index: number) => {
    if (locked) return;
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    if (locked) return;
    e.preventDefault();
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    if (locked) return;
    e.preventDefault();
    if (draggedIndex !== null && draggedIndex !== targetIndex) {
      onMoveCard(draggedIndex, targetIndex);
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  return (
    <section
      aria-label={t('queue.sectionAria')}
      className="dugout-shelf border-2 border-white/15 rounded-2xl overflow-hidden"
    >
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-white/12 bg-black/25">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-wide text-white leading-none">
            {t('queue.title')}
          </h2>
          <p className="text-xs text-emerald-200/80 mt-1 font-mono-tabular">
            {t('queue.subtitle', {
              next: queueCursor + 1,
              name: squad[queueCursor]?.name ?? '',
              def: defCount,
              med: medCount,
              del: delCount,
            })}
          </p>
        </div>

        {!campaignMode && (
          <button
            type="button"
            onClick={onResetSquad}
            className="arcade-btn-slate inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-transform whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {t('queue.resetBtn')}
          </button>
        )}
      </div>

      {/* Selector de Formación Táctica */}
      <div className="px-5 py-3.5 border-b border-white/12 bg-black/20">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-semibold text-slate-200">
            {t('queue.formationLocked', { formation })}
          </span>
          <span className="text-xs text-slate-300">
            {getLocalizedFormationText(formation, lang).summary}
            {formation === '5-3-2' && (
              <span
                className={
                  fiveThreeTwoActive
                    ? ' text-[#00f0ff] font-semibold'
                    : ' text-amber-300 font-semibold'
                }
              >
                {fiveThreeTwoActive ? t('queue.fiveThreeTwoActive') : t('queue.fiveThreeTwoReq')}
              </span>
            )}
          </span>
        </div>
      </div>

      {/* Lista de los 11 Cromos en Cola Circular */}
      <div className="p-3 space-y-2.5">
        {squad.map((card, index) => {
          const isCursor = index === queueCursor;
          const isInChain = activeChainIds.has(card.id);
          const isFinisher = finisherCardId === card.id;
          const isDropTarget = dragOverIndex === index && draggedIndex !== index;
          const blockedByBarro =
            bossModifier === 'BARRO_FISICO_60' && card.attributes.fisico < 60;
          const pos = POSITION_BANNER[card.position];
          const posLabels = POSITION_LABELS_I18N[lang][card.position];
          const editionMeta = EDITION_META_I18N[lang];
          const localizedTags = card.tags.map(
            (tag) => SYNERGY_TAG_RULES[tag]?.label[lang] ?? tag
          );
          const isMaldito = card.edition === 'MALDITO';
          const isFoil = card.edition === 'FOIL';
          const isHolo = card.edition === 'HOLOGRAFICO';
          const isCanterano = card.edition === 'CANTERANO';

          const rowCardClass = isMaldito
            ? 'edition-maldito'
            : isFoil
            ? 'edition-foil'
            : isCanterano
            ? 'card-stock edition-canterano'
            : 'card-stock shadow-[0_6px_14px_rgba(0,0,0,0.35)]';

          const cardInner = (
            <div
              draggable={!locked}
              onDragStart={() => handleDragStart(index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDrop={(e) => handleDrop(e, index)}
              onDragEnd={handleDragEnd}
              className={`rounded-xl overflow-hidden transition-transform ${rowCardClass} ${
                isDropTarget
                  ? 'ring-3 ring-[#ffd700]'
                  : isInChain
                  ? 'ring-3 ring-[#ffd700]'
                  : isCursor
                  ? 'ring-2 ring-[#00f0ff]'
                  : ''
              }`}
            >
              {/* Franja de Posición */}
              <div
                title={`${posLabels.label} (${posLabels.fullName})`}
                className={`${pos.bg} ${pos.text} px-3 py-1 flex flex-wrap items-center justify-between gap-1.5 border-b ${pos.border} min-w-0`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {!locked && (
                    <span
                      className="cursor-grab opacity-80 hover:opacity-100 shrink-0"
                      title={t('queue.dragTitle')}
                    >
                      <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  )}
                  <span className="font-mono-tabular text-[11px] font-bold shrink-0">
                    #{String(index + 1).padStart(2, '0')} · {posLabels.label} ({posLabels.fullName})
                  </span>
                  <span className="font-display text-base font-bold tracking-wide truncate">
                    {card.name}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] font-bold shrink-0">
                  {blockedByBarro && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-950 text-rose-200 border border-rose-400/60">
                      {t('queue.barroBlocked')}
                    </span>
                  )}
                  {isCursor && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-950 text-[#00f0ff]">
                      {t('queue.nextBadge', { num: index + 1 })}
                    </span>
                  )}
                  {isInChain && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#ffd700] text-slate-950">
                      {isFinisher && <Crown className="w-3 h-3" aria-hidden="true" />}
                      {isFinisher ? t('queue.finisherBadge') : t('queue.inChainBadge')}
                    </span>
                  )}
                </div>
              </div>

              {/* Fila de Atributos y Edición */}
              <div className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2.5 text-xs font-mono-tabular">
                    {campaignMode ? (
                      <span
                        title={t('queue.calidadTitle')}
                        className={isMaldito ? 'text-purple-200' : 'text-slate-700'}
                      >
                        {t('common.quaShort')}{' '}
                        <strong
                          className={`${
                            blockedByBarro
                              ? isMaldito
                                ? 'line-through text-rose-400'
                                : 'line-through text-rose-600'
                              : isMaldito
                              ? 'text-[#00f0ff]'
                              : 'text-sky-700'
                          }`}
                        >
                          {card.attributes.calidad}
                        </strong>
                      </span>
                    ) : (
                      <label
                        className="inline-flex items-center gap-1 font-bold"
                        title={t('queue.calidadTitle')}
                      >
                        <span className={isMaldito ? 'text-purple-200' : 'text-slate-600'}>
                          {t('common.quaShort')}
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={card.attributes.calidad}
                          onChange={(e) =>
                            onUpdateCalidad(card.id, Number(e.target.value) || 1)
                          }
                          aria-label={t('queue.calidadAria', { name: card.name })}
                          className={`w-12 px-1.5 py-0.5 rounded font-bold text-right border focus:outline-none ${
                            isMaldito
                              ? 'bg-purple-950 border-purple-400/50 text-[#00f0ff]'
                              : 'bg-white border-slate-300 text-sky-700 focus:border-sky-500'
                          }`}
                        />
                      </label>
                    )}
                    <span
                      title={t('queue.fisicoTitle')}
                      className={
                        blockedByBarro
                          ? isMaldito
                            ? 'text-rose-400 font-bold'
                            : 'text-rose-600 font-bold'
                          : isMaldito
                          ? 'text-purple-200'
                          : 'text-slate-700'
                      }
                    >
                      {t('common.phyShort')} <strong>{card.attributes.fisico}</strong>
                    </span>
                    <span
                      title={t('queue.mentalidadTitle')}
                      className={isMaldito ? 'text-purple-200' : 'text-slate-700'}
                    >
                      {t('common.menShort')} <strong>{card.attributes.mentalidad}</strong>
                    </span>
                  </div>

                  <div
                    className={`text-[11px] font-medium ${
                      isMaldito ? 'text-purple-200' : 'text-slate-600'
                    }`}
                  >
                    {localizedTags.length > 0 ? localizedTags.join(' · ') : t('queue.noTags')} ·{' '}
                    <span className="font-semibold">
                      {editionMeta[card.edition].effect}
                    </span>
                  </div>
                </div>

                {/* Selector de Edición y Botones Subir/Bajar */}
                <div className="flex items-center gap-1.5">
                  {campaignMode ? (
                    <span
                      className={`px-2 py-0.5 text-[11px] font-mono-tabular font-bold rounded border ${
                        isMaldito
                          ? 'bg-purple-950 border-purple-400/50 text-purple-100'
                          : 'bg-slate-200/80 border-slate-300 text-slate-800'
                      }`}
                    >
                      {editionMeta[card.edition].label}
                    </span>
                  ) : (
                    <select
                      aria-label={t('queue.editionAria', { name: card.name })}
                      value={card.edition}
                      onChange={(e) =>
                        onUpdateEdition(card.id, e.target.value as CardEdition)
                      }
                      className={`px-2 py-1 text-[11px] font-mono-tabular font-bold rounded border cursor-pointer focus:outline-none ${
                        isMaldito
                          ? 'bg-purple-950 border-purple-400/50 text-purple-100'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    >
                      {EDITIONS.map((ed) => (
                        <option key={ed} value={ed}>
                          {editionMeta[ed].label}
                        </option>
                      ))}
                    </select>
                  )}

                  {!locked && (
                    <>
                      <button
                        type="button"
                        aria-label={t('shop.moveUpAria', { name: card.name })}
                        title={t('queue.moveUpTitle')}
                        disabled={index === 0}
                        onClick={() => onMoveCard(index, index - 1)}
                        className={`p-1.5 rounded border disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer ${
                          isMaldito
                            ? 'border-purple-400/30 text-purple-200 hover:bg-purple-800/50'
                            : 'border-slate-300 text-slate-700 hover:bg-slate-200/70'
                        }`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={t('shop.moveDownAria', { name: card.name })}
                        title={t('queue.moveDownTitle')}
                        disabled={index === squad.length - 1}
                        onClick={() => onMoveCard(index, index + 1)}
                        className={`p-1.5 rounded border disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer ${
                          isMaldito
                            ? 'border-purple-400/30 text-purple-200 hover:bg-purple-800/50'
                            : 'border-slate-300 text-slate-700 hover:bg-slate-200/70'
                        }`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );

          if (isHolo) {
            return (
              <div key={card.id} className="edition-holo-frame p-[2.5px] rounded-[14px]">
                {cardInner}
              </div>
            );
          }

          return <React.Fragment key={card.id}>{cardInner}</React.Fragment>;
        })}
      </div>
    </section>
  );
};
