import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { isMobileLandscapeViewport } from '../utils/device';
import {
  findVisibleTutorialTarget,
  type TutorialPreferredPosition,
  type TutorialStep,
} from '../tutorial';

export interface TutorialOverlayProps {
  isActive: boolean;
  steps: readonly TutorialStep[];
  currentStepIndex: number;
  currentStep: TutorialStep | null;
  canGoBack: boolean;
  isLastStep: boolean;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
  onStepUnavailable: () => void;
}

type LayoutMode = 'mobile' | 'mland' | 'tablet' | 'pc';

interface SpotlightRect {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
}

interface TooltipLayout {
  mode: LayoutMode;
  x: number;
  y: number;
  width: number;
  placement: TutorialPreferredPosition | 'center' | 'sheet-bottom' | 'sheet-top';
  arrowOffset: number;
}

const SPOTLIGHT_PADDING = 6;
const VIEWPORT_MARGIN = 12;
const PC_TOOLTIP_WIDTH = 340;
const PC_GAP = 14;
const TABLET_MAX_WIDTH = 408;

function resolveLayoutMode(vw: number): LayoutMode {
  if (isMobileLandscapeViewport()) {
    return 'mland';
  }
  if (vw < 768) {
    return 'mobile';
  }
  if (vw < 1024) {
    return 'tablet';
  }
  return 'pc';
}

function getPreferredOrder(
  preferred: TutorialPreferredPosition
): readonly TutorialPreferredPosition[] {
  switch (preferred) {
    case 'top':
      return ['top', 'bottom', 'right', 'left'];
    case 'bottom':
      return ['bottom', 'top', 'right', 'left'];
    case 'left':
      return ['left', 'right', 'bottom', 'top'];
    case 'right':
      return ['right', 'left', 'bottom', 'top'];
  }
}

function clamp(val: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.max(min, Math.min(max, val));
}

function overlapArea(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  b: SpotlightRect
): number {
  const ox = Math.max(0, Math.min(ax + aw, b.left + b.width) - Math.max(ax, b.left));
  const oy = Math.max(0, Math.min(ay + ah, b.top + b.height) - Math.max(ay, b.top));
  return ox * oy;
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  b: SpotlightRect,
  pad = 10
): boolean {
  return (
    ax < b.left + b.width + pad &&
    ax + aw > b.left - pad &&
    ay < b.top + b.height + pad &&
    ay + ah > b.top - pad
  );
}

function computeTooltipLayout(
  spotlight: SpotlightRect,
  cardWidth: number,
  cardHeight: number,
  vw: number,
  vh: number,
  preferred: TutorialPreferredPosition
): TooltipLayout {
  const mode = resolveLayoutMode(vw);

  if (mode === 'mland') {
    const margin = 8;
    const gap = 10;
    const width = Math.min(300, Math.max(220, Math.round(vw * 0.44)));
    const clampedH = Math.min(cardHeight, Math.max(110, vh - margin * 2));
    const targetCenterX = spotlight.left + spotlight.width / 2;
    const targetCenterY = spotlight.top + spotlight.height / 2;

    const sideOrder: readonly TutorialPreferredPosition[] =
      preferred === 'left'
        ? ['left', 'right', 'bottom', 'top']
        : ['right', 'left', 'bottom', 'top'];

    const tryMlandPlace = (pos: TutorialPreferredPosition) => {
      let x = margin;
      let y = margin;
      let inBounds = false;

      if (pos === 'right') {
        x = spotlight.left + spotlight.width + gap;
        y = clamp(targetCenterY - clampedH / 2, margin, vh - clampedH - margin);
        inBounds = x + width <= vw - margin;
      } else if (pos === 'left') {
        x = spotlight.left - width - gap;
        y = clamp(targetCenterY - clampedH / 2, margin, vh - clampedH - margin);
        inBounds = x >= margin;
      } else if (pos === 'bottom') {
        y = spotlight.top + spotlight.height + gap;
        x = clamp(targetCenterX - width / 2, margin, vw - width - margin);
        inBounds = y + clampedH <= vh - margin;
      } else {
        y = spotlight.top - clampedH - gap;
        x = clamp(targetCenterX - width / 2, margin, vw - width - margin);
        inBounds = y >= margin;
      }

      const cx = clamp(x, margin, vw - width - margin);
      const cy = clamp(y, margin, vh - clampedH - margin);
      const fitsClean = inBounds && !rectsOverlap(cx, cy, width, clampedH, spotlight, 6);
      return { pos, x: cx, y: cy, fitsClean };
    };

    for (const pos of sideOrder) {
      const attempt = tryMlandPlace(pos);
      if (attempt.fitsClean) {
        return {
          mode,
          x: Math.round(attempt.x),
          y: Math.round(attempt.y),
          width,
          placement: attempt.pos,
          arrowOffset: 0,
        };
      }
    }

    // Fallback: probar los 4 extremos del viewport y elegir el de menor solape con el foco
    const fallbackPoints: Array<{
      x: number;
      y: number;
      placement: TooltipLayout['placement'];
    }> = [
      { x: vw - width - margin, y: margin, placement: 'right' },
      { x: margin, y: margin, placement: 'left' },
      { x: vw - width - margin, y: vh - clampedH - margin, placement: 'sheet-bottom' },
      { x: margin, y: vh - clampedH - margin, placement: 'sheet-bottom' },
    ];

    let best = fallbackPoints[0];
    let bestOverlap = Infinity;
    for (const pt of fallbackPoints) {
      const cx = clamp(pt.x, margin, vw - width - margin);
      const cy = clamp(pt.y, margin, vh - clampedH - margin);
      const area = overlapArea(cx, cy, width, clampedH, spotlight);
      if (area < bestOverlap) {
        bestOverlap = area;
        best = { x: cx, y: cy, placement: pt.placement };
      }
    }

    return {
      mode,
      x: Math.round(best.x),
      y: Math.round(best.y),
      width,
      placement: best.placement,
      arrowOffset: 0,
    };
  }

  if (mode === 'mobile') {
    const horizontalMargin = 10;
    const width = Math.min(460, Math.max(240, vw - horizontalMargin * 2));
    const x = Math.round((vw - width) / 2);
    const bottomY = Math.max(VIEWPORT_MARGIN, vh - cardHeight - VIEWPORT_MARGIN);
    const topY = VIEWPORT_MARGIN;

    const overlapsBottom = rectsOverlap(x, bottomY, width, cardHeight, spotlight, 8);
    if (!overlapsBottom) {
      return {
        mode,
        x,
        y: Math.round(bottomY),
        width,
        placement: 'sheet-bottom',
        arrowOffset: 0,
      };
    }

    const overlapsTop = rectsOverlap(x, topY, width, cardHeight, spotlight, 8);
    if (!overlapsTop) {
      return {
        mode,
        x,
        y: Math.round(topY),
        width,
        placement: 'sheet-top',
        arrowOffset: 0,
      };
    }

    // Si el elemento es muy alto, elegimos el borde con mayor espacio libre
    const spaceAbove = spotlight.top;
    const spaceBelow = vh - (spotlight.top + spotlight.height);
    const useTop = spaceAbove > spaceBelow;
    return {
      mode,
      x,
      y: Math.round(useTop ? topY : bottomY),
      width,
      placement: useTop ? 'sheet-top' : 'sheet-bottom',
      arrowOffset: 0,
    };
  }

  if (mode === 'tablet') {
    const width = Math.min(TABLET_MAX_WIDTH, Math.max(280, vw - 32));
    const x = Math.round((vw - width) / 2);
    const centeredY = Math.round((vh - cardHeight) / 2);

    if (!rectsOverlap(x, centeredY, width, cardHeight, spotlight, 12)) {
      return {
        mode,
        x,
        y: clamp(centeredY, VIEWPORT_MARGIN, vh - cardHeight - VIEWPORT_MARGIN),
        width,
        placement: 'center',
        arrowOffset: 0,
      };
    }

    const belowY = spotlight.top + spotlight.height + 16;
    const aboveY = spotlight.top - cardHeight - 16;
    const fitsBelow = belowY + cardHeight <= vh - VIEWPORT_MARGIN;
    const fitsAbove = aboveY >= VIEWPORT_MARGIN;

    let finalY: number;
    if (preferred === 'top' && fitsAbove) {
      finalY = aboveY;
    } else if (fitsBelow) {
      finalY = belowY;
    } else if (fitsAbove) {
      finalY = aboveY;
    } else {
      const spaceAbove = spotlight.top;
      const spaceBelow = vh - (spotlight.top + spotlight.height);
      finalY =
        spaceBelow >= spaceAbove
          ? vh - cardHeight - VIEWPORT_MARGIN
          : VIEWPORT_MARGIN;
    }

    return {
      mode,
      x,
      y: Math.round(clamp(finalY, VIEWPORT_MARGIN, vh - cardHeight - VIEWPORT_MARGIN)),
      width,
      placement: 'center',
      arrowOffset: 0,
    };
  }

  // Modo PC (>= 1024px): junto al elemento con flecha, volteando si no cabe
  const width = Math.min(PC_TOOLTIP_WIDTH, vw - VIEWPORT_MARGIN * 2);
  const targetCenterX = spotlight.left + spotlight.width / 2;
  const targetCenterY = spotlight.top + spotlight.height / 2;

  const candidates = getPreferredOrder(preferred);

  const tryPlace = (pos: TutorialPreferredPosition) => {
    let x = 0;
    let y = 0;
    let fits = false;

    if (pos === 'bottom') {
      y = spotlight.top + spotlight.height + PC_GAP;
      x = clamp(targetCenterX - width / 2, VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN);
      fits = y + cardHeight <= vh - VIEWPORT_MARGIN;
    } else if (pos === 'top') {
      y = spotlight.top - cardHeight - PC_GAP;
      x = clamp(targetCenterX - width / 2, VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN);
      fits = y >= VIEWPORT_MARGIN;
    } else if (pos === 'right') {
      x = spotlight.left + spotlight.width + PC_GAP;
      y = clamp(targetCenterY - cardHeight / 2, VIEWPORT_MARGIN, vh - cardHeight - VIEWPORT_MARGIN);
      fits = x + width <= vw - VIEWPORT_MARGIN;
    } else {
      x = spotlight.left - width - PC_GAP;
      y = clamp(targetCenterY - cardHeight / 2, VIEWPORT_MARGIN, vh - cardHeight - VIEWPORT_MARGIN);
      fits = x >= VIEWPORT_MARGIN;
    }

    return { pos, x, y, fits };
  };

  let chosen = tryPlace(candidates[0]);
  if (!chosen.fits) {
    let foundFit = false;
    for (let i = 1; i < candidates.length; i += 1) {
      const attempt = tryPlace(candidates[i]);
      if (attempt.fits) {
        chosen = attempt;
        foundFit = true;
        break;
      }
    }
    if (!foundFit) {
      let bestOverlap = Infinity;
      for (const pos of candidates) {
        const attempt = tryPlace(pos);
        const cx = clamp(attempt.x, VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN);
        const cy = clamp(attempt.y, VIEWPORT_MARGIN, vh - cardHeight - VIEWPORT_MARGIN);
        const area = overlapArea(cx, cy, width, cardHeight, spotlight);
        if (area < bestOverlap) {
          bestOverlap = area;
          chosen = { ...attempt, x: cx, y: cy };
        }
      }
    }
  }

  const finalX = Math.round(clamp(chosen.x, VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN));
  const finalY = Math.round(clamp(chosen.y, VIEWPORT_MARGIN, vh - cardHeight - VIEWPORT_MARGIN));

  const arrowOffset =
    chosen.pos === 'top' || chosen.pos === 'bottom'
      ? Math.round(clamp(targetCenterX - finalX, 24, width - 24))
      : Math.round(clamp(targetCenterY - finalY, 24, cardHeight - 24));

  return {
    mode,
    x: finalX,
    y: finalY,
    width,
    placement: chosen.pos,
    arrowOffset,
  };
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  isActive,
  steps,
  currentStepIndex,
  currentStep,
  canGoBack,
  isLastStep,
  onNext,
  onBack,
  onSkip,
  onStepUnavailable,
}) => {
  const { t } = useI18n();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const retryFrameRef = useRef<number | null>(null);
  const unavailableRetriesRef = useRef<number>(0);
  const targetElRef = useRef<HTMLElement | null>(null);

  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);
  const [tooltipLayout, setTooltipLayout] = useState<TooltipLayout | null>(null);

  const measure = useCallback(
    (allowScroll = false) => {
      if (!isActive || !currentStep) return;

      const el = findVisibleTutorialTarget(currentStep.target, allowScroll);
      if (!el) {
        if (unavailableRetriesRef.current < 2) {
          unavailableRetriesRef.current += 1;
          if (retryFrameRef.current !== null) {
            window.cancelAnimationFrame(retryFrameRef.current);
          }
          retryFrameRef.current = window.requestAnimationFrame(() => {
            retryFrameRef.current = null;
            measure(true);
          });
          return;
        }
        targetElRef.current = null;
        setSpotlight(null);
        onStepUnavailable();
        return;
      }

      unavailableRetriesRef.current = 0;
      targetElRef.current = el;
      const rect = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const pad = SPOTLIGHT_PADDING;
      const left = clamp(rect.left - pad, 2, vw - 4);
      const top = clamp(rect.top - pad, 2, vh - 4);
      const right = clamp(rect.right + pad, left + 4, vw - 2);
      const bottom = clamp(rect.bottom + pad, top + 4, vh - 2);

      const computedRadius = parseFloat(window.getComputedStyle(el).borderRadius || '0');
      const radius =
        Number.isFinite(computedRadius) && computedRadius > 0
          ? Math.min(20, Math.max(10, computedRadius + 2))
          : 14;

      const nextSpotlight: SpotlightRect = {
        left: Math.round(left),
        top: Math.round(top),
        width: Math.round(right - left),
        height: Math.round(bottom - top),
        radius: Math.round(radius),
      };

      setSpotlight((prev) =>
        prev &&
        prev.left === nextSpotlight.left &&
        prev.top === nextSpotlight.top &&
        prev.width === nextSpotlight.width &&
        prev.height === nextSpotlight.height &&
        prev.radius === nextSpotlight.radius
          ? prev
          : nextSpotlight
      );

      const measuredCardWidth =
        cardRef.current?.offsetWidth ||
        (vw >= 1024 ? PC_TOOLTIP_WIDTH : Math.min(TABLET_MAX_WIDTH, vw - 24));
      const measuredCardHeight = cardRef.current?.offsetHeight || 184;

      const nextLayout = computeTooltipLayout(
        nextSpotlight,
        measuredCardWidth,
        measuredCardHeight,
        vw,
        vh,
        currentStep.preferredPosition
      );

      setTooltipLayout((prev) =>
        prev &&
        prev.mode === nextLayout.mode &&
        prev.x === nextLayout.x &&
        prev.y === nextLayout.y &&
        prev.width === nextLayout.width &&
        prev.placement === nextLayout.placement &&
        prev.arrowOffset === nextLayout.arrowOffset
          ? prev
          : nextLayout
      );
    },
    [isActive, currentStep, onStepUnavailable]
  );

  const scheduleMeasure = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      measure(false);
    });
  }, [measure]);

  // Medición síncrona al cambiar de paso (con scroll previo al target) + reajuste tras altura real
  useLayoutEffect(() => {
    unavailableRetriesRef.current = 0;
    if (retryFrameRef.current !== null) {
      window.cancelAnimationFrame(retryFrameRef.current);
      retryFrameRef.current = null;
    }
    if (!isActive || !currentStep) {
      setSpotlight(null);
      setTooltipLayout(null);
      return;
    }
    measure(true);
    const followUpFrame = window.requestAnimationFrame(() => {
      measure(false);
    });
    return () => {
      window.cancelAnimationFrame(followUpFrame);
      if (retryFrameRef.current !== null) {
        window.cancelAnimationFrame(retryFrameRef.current);
        retryFrameRef.current = null;
      }
    };
  }, [isActive, currentStep, measure]);

  // Recalcular en resize, cambio de orientación, scroll (capture) y ResizeObserver
  useEffect(() => {
    if (!isActive || !currentStep) return;

    window.addEventListener('resize', scheduleMeasure, { passive: true });
    window.addEventListener('orientationchange', scheduleMeasure, { passive: true });
    window.addEventListener('scroll', scheduleMeasure, { capture: true, passive: true });

    const vv = window.visualViewport;
    vv?.addEventListener('resize', scheduleMeasure);
    vv?.addEventListener('scroll', scheduleMeasure);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        scheduleMeasure();
      });
      if (targetElRef.current) {
        observer.observe(targetElRef.current);
      }
      if (cardRef.current) {
        observer.observe(cardRef.current);
      }
    }

    return () => {
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('orientationchange', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, { capture: true });
      vv?.removeEventListener('resize', scheduleMeasure);
      vv?.removeEventListener('scroll', scheduleMeasure);
      observer?.disconnect();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isActive, currentStep, scheduleMeasure]);

  // Atajos de teclado (Escape para saltar sin cerrar modales subyacentes, flechas para navegar)
  useEffect(() => {
    if (!isActive) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        onSkip();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        event.stopPropagation();
        onNext();
      } else if (event.key === 'ArrowLeft' && canGoBack) {
        event.preventDefault();
        event.stopPropagation();
        onBack();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [isActive, canGoBack, onBack, onNext, onSkip]);

  if (!isActive || !currentStep || !spotlight || typeof document === 'undefined') {
    return null;
  }

  const titleText = t(currentStep.titleKey);
  const bodyText = t(currentStep.bodyKey);
  const isPcArrow =
    tooltipLayout?.mode === 'pc' &&
    (tooltipLayout.placement === 'top' ||
      tooltipLayout.placement === 'bottom' ||
      tooltipLayout.placement === 'left' ||
      tooltipLayout.placement === 'right');

  const arrowStyle: React.CSSProperties | undefined =
    isPcArrow && tooltipLayout
      ? tooltipLayout.placement === 'bottom'
        ? {
            left: `${tooltipLayout.arrowOffset - 7}px`,
            top: '-8px',
          }
        : tooltipLayout.placement === 'top'
          ? {
              left: `${tooltipLayout.arrowOffset - 7}px`,
              bottom: '-8px',
            }
          : tooltipLayout.placement === 'right'
            ? {
                left: '-8px',
                top: `${tooltipLayout.arrowOffset - 7}px`,
              }
            : {
                right: '-8px',
                top: `${tooltipLayout.arrowOffset - 7}px`,
              }
      : undefined;

  const arrowBorderClass =
    tooltipLayout?.placement === 'bottom'
      ? 'border-l-2 border-t-2'
      : tooltipLayout?.placement === 'top'
        ? 'border-r-2 border-b-2'
        : tooltipLayout?.placement === 'right'
          ? 'border-l-2 border-b-2'
          : 'border-r-2 border-t-2';

  const overlayNode = (
    <div
      className="fixed inset-0 z-[90] overflow-hidden"
      role="presentation"
      aria-live="polite"
    >
      {/* Capa bloqueadora de clics sobre el resto de la interfaz */}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-transparent"
        onClick={(event) => event.stopPropagation()}
      />

      {/* Foco luminoso con recorte box-shadow 0 0 0 9999px rgba(0,0,0,.78) */}
      <div
        aria-hidden="true"
        className="tutorial-spotlight-box fixed top-0 left-0 pointer-events-none border-2 border-[#ffd700]"
        style={{
          width: `${spotlight.width}px`,
          height: `${spotlight.height}px`,
          borderRadius: `${spotlight.radius}px`,
          transform: `translate3d(${spotlight.left}px, ${spotlight.top}px, 0)`,
        }}
      >
        {/* Anillo de pulso suave (solo transform + opacity) */}
        <div
          className="tutorial-spotlight-pulse absolute -inset-[3px] pointer-events-none border-2 border-[#fde047]"
          style={{
            borderRadius: `${spotlight.radius + 3}px`,
          }}
        />
      </div>

      {/* Bocadillo / Hoja inferior / Tarjeta centrada */}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('tutorial.dialogAria')}
        aria-labelledby="tutorial-step-title"
        aria-describedby="tutorial-step-body"
        className="tutorial-tooltip-positioner fixed top-0 left-0 z-10 max-w-[calc(100vw-20px)] box-border"
        style={
          tooltipLayout
            ? {
                width: `${tooltipLayout.width}px`,
                transform: `translate3d(${tooltipLayout.x}px, ${tooltipLayout.y}px, 0)`,
                opacity: 1,
              }
            : {
                width: '320px',
                transform: 'translate3d(16px, 16px, 0)',
                opacity: 0,
              }
        }
      >
        <div key={currentStep.id} className="relative w-full max-w-full">
          {/* Flecha direccional en PC (fuera del contenedor con overflow para no provocar scroll horizontal) */}
          {isPcArrow && arrowStyle && (
            <span
              aria-hidden="true"
              style={arrowStyle}
              className={`absolute z-10 w-3.5 h-3.5 rotate-45 bg-[#0b2e1b] border-[#ffd700]/80 pointer-events-none ${arrowBorderClass}`}
            />
          )}

          <div
            className="tutorial-tooltip-card relative w-full max-w-full box-border rounded-2xl border-2 border-[#ffd700]/80 bg-gradient-to-b from-[#0b2e1b] via-[#071f13] to-[#05150d] text-slate-100 shadow-[0_18px_48px_rgba(0,0,0,0.75)] px-3.5 sm:px-4 py-3.5 mland:px-3 mland:py-2.5 max-h-[calc(100dvh-16px)] overflow-y-auto overflow-x-hidden"
          >
            {/* Cabecera del bocadillo: título + botón "Saltar tutorial" siempre visible */}
            <div className="flex items-start justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0 pt-1">
                <Sparkles
                  className="w-4 h-4 text-[#ffd700] shrink-0"
                  aria-hidden="true"
                />
                <h3
                  id="tutorial-step-title"
                  className="font-display text-base sm:text-lg mland:text-sm font-extrabold text-[#ffd700] leading-tight tracking-wide line-clamp-2 break-words min-w-0"
                >
                  {titleText}
                </h3>
              </div>

              <button
                type="button"
                onClick={onSkip}
                aria-label={t('tutorial.skipAria')}
                title={t('tutorial.skipNote')}
                className="tablet-touch-target inline-flex items-center gap-1 px-2 py-1.5 min-h-[40px] -mt-1 rounded-lg text-[11px] font-semibold text-emerald-200/85 hover:text-white hover:bg-white/10 active:scale-95 transition-[transform,opacity] duration-150 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span>{t('tutorial.skip')}</span>
                <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>

            {/* Descripción del paso */}
            <p
              id="tutorial-step-body"
              className="mt-1.5 mland:mt-1 text-[13px] mland:text-[12px] text-emerald-50/95 leading-snug break-words"
            >
              {bodyText}
            </p>

            <p className="mt-1.5 mland:mt-1 text-[10.5px] mland:text-[10px] text-emerald-200/70 leading-tight break-words">
              {t('tutorial.skipNote')}
            </p>

            {/* Pie: puntos de progreso + navegación Atrás / Siguiente */}
            <div className="mt-3 mland:mt-2 pt-2.5 mland:pt-2 border-t border-white/12 flex flex-wrap items-center justify-between gap-2 min-w-0">
              {/* Puntos de progreso */}
              <div
                className="flex items-center gap-1.5 min-w-0"
                role="group"
                aria-label={t('tutorial.progressAria', {
                  current: currentStepIndex + 1,
                  total: steps.length,
                })}
              >
                {steps.map((step, index) => {
                  const isCurrent = index === currentStepIndex;
                  const isPast = index < currentStepIndex;
                  return (
                    <span
                      key={step.id}
                      aria-current={isCurrent ? 'step' : undefined}
                      className={`h-2 rounded-full transition-[transform,opacity] duration-200 ${
                        isCurrent
                          ? 'w-5 bg-[#ffd700] opacity-100'
                          : isPast
                            ? 'w-2 bg-emerald-400 opacity-85'
                            : 'w-2 bg-white/30 opacity-60'
                      }`}
                    />
                  );
                })}
                <span className="ml-1 font-mono-tabular text-[11px] font-bold text-emerald-200/80 shrink-0">
                  {currentStepIndex + 1}/{steps.length}
                </span>
              </div>

              {/* Botones Atrás / Siguiente */}
              <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                <button
                  type="button"
                  onClick={onBack}
                  disabled={!canGoBack}
                  className="tablet-touch-target min-h-[40px] px-2.5 py-1.5 rounded-xl border border-white/20 bg-white/8 hover:bg-white/15 disabled:opacity-35 disabled:cursor-not-allowed text-xs font-bold text-slate-100 inline-flex items-center gap-1 active:scale-95 transition-[transform,opacity] duration-150 cursor-pointer whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('tutorial.back')}</span>
                </button>

                <button
                  type="button"
                  onClick={onNext}
                  className="tablet-touch-target arcade-btn-emerald min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 active:scale-95 transition-[transform,opacity] duration-150 cursor-pointer whitespace-nowrap"
                >
                  <span>{isLastStep ? t('tutorial.finish') : t('tutorial.next')}</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(overlayNode, document.body);
};
