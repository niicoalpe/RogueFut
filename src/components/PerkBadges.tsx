import React from 'react';
import { Shield, Sparkles, Star, Swords, TrendingUp, Zap } from 'lucide-react';
import { getPerkArchetype, getScaledPerkValue } from '../core';
import { BuildArchetype, Perk } from '../core/types';
import { useI18n } from '../i18n';
import { en } from '../i18n/en';
import { es } from '../i18n/es';

export type PerkUiLang = 'es' | 'en';

export const ARCHETYPE_LABELS: Record<PerkUiLang, Record<BuildArchetype, string>> = {
  es: {
    TIKI_TAKA: es['perk.archetype.TIKI_TAKA'],
    CONTRAGOLPE: es['perk.archetype.CONTRAGOLPE'],
    MURO: es['perk.archetype.MURO'],
    ESTRELLAS: es['perk.archetype.ESTRELLAS'],
    FLEX: es['perk.archetype.FLEX'],
  },
  en: {
    TIKI_TAKA: en['perk.archetype.TIKI_TAKA'],
    CONTRAGOLPE: en['perk.archetype.CONTRAGOLPE'],
    MURO: en['perk.archetype.MURO'],
    ESTRELLAS: en['perk.archetype.ESTRELLAS'],
    FLEX: en['perk.archetype.FLEX'],
  },
};

export const ARCHETYPE_BADGE_STYLE: Record<
  BuildArchetype,
  {
    pillClass: string;
    accentBorderClass: string;
    Icon: React.FC<{ className?: string }>;
  }
> = {
  TIKI_TAKA: {
    pillClass: 'bg-cyan-950/90 text-[#00f0ff] border-[#00f0ff]/55',
    accentBorderClass: 'hover:border-[#00f0ff]/90',
    Icon: Sparkles,
  },
  CONTRAGOLPE: {
    pillClass: 'bg-rose-950/90 text-rose-300 border-rose-400/55',
    accentBorderClass: 'hover:border-rose-400/90',
    Icon: Swords,
  },
  MURO: {
    pillClass: 'bg-emerald-950/90 text-[#34d399] border-[#34d399]/55',
    accentBorderClass: 'hover:border-[#34d399]/90',
    Icon: Shield,
  },
  ESTRELLAS: {
    pillClass: 'bg-amber-950/90 text-[#ffd700] border-[#ffd700]/60',
    accentBorderClass: 'hover:border-[#ffd700]/90',
    Icon: Star,
  },
  FLEX: {
    pillClass: 'bg-violet-950/90 text-violet-200 border-violet-400/55',
    accentBorderClass: 'hover:border-violet-400/90',
    Icon: Zap,
  },
};

export interface ScaledPerkDisplayInfo {
  currentValueLabel: string;
  shortValueLabel: string;
  progressLabel: string;
  colorClass: string;
  pillClass: string;
}

/**
 * Devuelve la bonificación acumulada actual y el progreso de los Talentos escalables.
 */
export function getScaledPerkDisplayInfo(
  perk: Pick<Perk, 'specialEffect' | 'value' | 'scalingStacks'>,
  totalRunGoals = 0,
  lang: PerkUiLang = 'es'
): ScaledPerkDisplayInfo | null {
  const scaled = getScaledPerkValue(perk, totalRunGoals);
  const stacks = Math.max(0, perk.scalingStacks ?? 0);
  const goals = Math.max(0, totalRunGoals);
  const dict = lang === 'en' ? en : es;
  const pegUnit = dict['perk.scaling.pegUnit'];
  const formatCount = (template: string, count: number) =>
    template.replace('{count}', String(count));

  switch (perk.specialEffect) {
    case 'RONDO_ETERNO_PARED_CONTROL':
      return {
        currentValueLabel: `+${scaled} ${pegUnit}`,
        shortValueLabel: `+${scaled} ${pegUnit}`,
        progressLabel: formatCount(
          stacks === 1 ? dict['perk.scaling.stackOne'] : dict['perk.scaling.stackMany'],
          stacks
        ),
        colorClass: 'text-[#00f0ff]',
        pillClass: 'bg-cyan-950/85 border-[#00f0ff]/45 text-[#00f0ff]',
      };
    case 'CAZAGOLES_CONTRA_GOALS_MULT':
      return {
        currentValueLabel: `+${scaled.toFixed(2)} Mult`,
        shortValueLabel: `+${scaled.toFixed(2)} Mult`,
        progressLabel: formatCount(
          goals === 1 ? dict['perk.scaling.goalOne'] : dict['perk.scaling.goalMany'],
          goals
        ),
        colorClass: 'text-amber-300',
        pillClass: 'bg-amber-950/85 border-amber-400/45 text-amber-300',
      };
    case 'FORTIN_INEXPUGNABLE_2DEF_WIN':
      return {
        currentValueLabel: `+${scaled} ${pegUnit}`,
        shortValueLabel: `+${scaled} ${pegUnit}`,
        progressLabel: formatCount(
          stacks === 1 ? dict['perk.scaling.winOne'] : dict['perk.scaling.winMany'],
          stacks
        ),
        colorClass: 'text-[#00f0ff]',
        pillClass: 'bg-cyan-950/85 border-[#00f0ff]/45 text-[#00f0ff]',
      };
    case 'CLAUSULA_RESCISION_SHOP_MULT':
      return {
        currentValueLabel: `+${scaled.toFixed(2)} Mult`,
        shortValueLabel: `+${scaled.toFixed(2)} Mult`,
        progressLabel: formatCount(
          stacks === 1 ? dict['perk.scaling.upgradeOne'] : dict['perk.scaling.upgradeMany'],
          stacks
        ),
        colorClass: 'text-amber-300',
        pillClass: 'bg-amber-950/85 border-amber-400/45 text-amber-300',
      };
    default:
      return null;
  }
}

interface PerkArchetypeBadgeProps {
  perk: Pick<Perk, 'archetype'>;
  lang?: PerkUiLang;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

/**
 * Insignia discreta con el arquetipo del Talento (Tiki-Taka, Contragolpe, Muro, Estrellas o Flex).
 */
export const PerkArchetypeBadge: React.FC<PerkArchetypeBadgeProps> = ({
  perk,
  lang,
  size = 'sm',
  className = '',
}) => {
  const { t } = useI18n();
  const archetype = getPerkArchetype(perk);
  const style = ARCHETYPE_BADGE_STYLE[archetype];
  const Icon = style.Icon;
  const label = lang ? ARCHETYPE_LABELS[lang][archetype] : t(`perk.archetype.${archetype}`);

  const sizeClass =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[9px] mland:text-[11px] gap-0.5'
      : size === 'md'
      ? 'px-2 py-0.5 text-[11px] font-extrabold gap-1'
      : 'px-1.5 py-0.5 text-[9.5px] mland:text-[11px] gap-1';

  return (
    <span
      className={`inline-flex items-center rounded-full border font-bold tracking-wide uppercase whitespace-nowrap shrink-0 leading-none ${style.pillClass} ${sizeClass} ${className}`}
    >
      <Icon className={size === 'xs' ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

interface PerkScalingBadgeProps {
  perk: Pick<Perk, 'specialEffect' | 'value' | 'scalingStacks'>;
  totalRunGoals?: number;
  lang?: PerkUiLang;
  compact?: boolean;
  className?: string;
}

/**
 * Insignia con la bonificación acumulada actual para Talentos que escalan.
 */
export const PerkScalingBadge: React.FC<PerkScalingBadgeProps> = ({
  perk,
  totalRunGoals = 0,
  lang,
  compact = false,
  className = '',
}) => {
  const { t, lang: ctxLang } = useI18n();
  const activeLang = lang ?? ctxLang;
  const info = getScaledPerkDisplayInfo(perk, totalRunGoals, activeLang);
  if (!info) return null;

  const prefix = lang
    ? (lang === 'en' ? en : es)['perk.scaling.currentPrefix']
    : t('perk.scaling.currentPrefix');

  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border font-mono-tabular font-bold whitespace-nowrap shrink-0 leading-none ${
        compact ? 'text-[9.5px] mland:text-[11px]' : 'text-[10.5px] mland:text-[11px]'
      } ${info.pillClass} ${className}`}
    >
      <TrendingUp className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
      <span>{compact ? info.shortValueLabel : `${prefix}: ${info.shortValueLabel}`}</span>
    </span>
  );
};
