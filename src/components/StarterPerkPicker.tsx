import React from 'react';
import { Calendar, Flame, Shield, Sparkles, Star, Swords, Zap } from 'lucide-react';
import { getLocalizedPerkText, getPerkArchetype } from '../core';
import { BuildArchetype, Perk, PerkRarity } from '../core/types';
import { useMobileLandscape } from '../utils/device';
import { PerkIllustration } from './PerkIllustration';
import { RARITY_SLOT_STYLE, TALENTS_I18N, TalentsLang } from './PerksMedalRack';
import { TalentPowerIcon } from './TalentPowerIcon';

interface StarterPerkPickerProps {
  offers: readonly Perk[];
  isDailyChallenge?: boolean;
  lang?: TalentsLang;
  onChoosePerk: (perkId: string) => void;
}

const STARTER_PICKER_I18N: Record<
  TalentsLang,
  {
    title: string;
    subtitle: string;
    dailyBadge: string;
    chooseCta: string;
    chooseAria: (name: string, archetype: string) => string;
    archetypes: Record<BuildArchetype, string>;
  }
> = {
  es: {
    title: 'Elige tu estilo de inicio',
    subtitle: 'Selecciona 1 de estos 3 Talentos para arrancar tu temporada.',
    dailyBadge: 'Mismas 3 opciones para todos hoy',
    chooseCta: 'Elegir Talento',
    chooseAria: (name, archetype) => `Elegir talento inicial ${name} (${archetype})`,
    archetypes: {
      TIKI_TAKA: 'Tiki-Taka',
      CONTRAGOLPE: 'Contragolpe',
      MURO: 'Muro',
      ESTRELLAS: 'Estrellas',
      FLEX: 'Versátil',
    },
  },
  en: {
    title: 'Choose your starting style',
    subtitle: 'Select 1 of these 3 Talents to kick off your season.',
    dailyBadge: 'Same 3 choices for everyone today',
    chooseCta: 'Choose Talent',
    chooseAria: (name, archetype) => `Choose starting talent ${name} (${archetype})`,
    archetypes: {
      TIKI_TAKA: 'Tiki-Taka',
      CONTRAGOLPE: 'Counter',
      MURO: 'Wall',
      ESTRELLAS: 'Stars',
      FLEX: 'Flex',
    },
  },
};

const ARCHETYPE_BADGE_STYLE: Record<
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

export const StarterPerkPicker: React.FC<StarterPerkPickerProps> = ({
  offers,
  isDailyChallenge = false,
  lang = 'es',
  onChoosePerk,
}) => {
  const isMobileLandscape = useMobileLandscape();
  const texts = STARTER_PICKER_I18N[lang];
  const talentTexts = TALENTS_I18N[lang];

  return (
    <section
      aria-label={texts.title}
      className={`pc-screen-lock flex-1 min-h-0 flex flex-col justify-between md:justify-center gap-2 pc:gap-5 ${
        isMobileLandscape
          ? 'overflow-hidden py-0.5'
          : 'overflow-y-auto no-scrollbar py-1 md:py-2 pc:overflow-hidden'
      }`}
    >
      {/* Cabecera de selección */}
      <div className="shrink-0 text-center space-y-1 px-1">
        <div className="inline-flex items-center justify-center gap-2">
          <span className="w-7 h-7 pc:w-9 pc:h-9 rounded-xl bg-amber-950/90 border border-[#ffd700]/60 flex items-center justify-center shadow-[0_0_12px_rgba(255,215,0,0.2)] shrink-0">
            <TalentPowerIcon className="w-4 h-4 pc:w-5 pc:h-5 text-[#ffd700]" />
          </span>
          <h1 className="font-display text-xl sm:text-2xl pc:text-3xl font-black tracking-wide uppercase text-white leading-tight">
            {texts.title}
          </h1>
        </div>

        <p className="text-[11px] sm:text-xs pc:text-sm text-emerald-100/85 max-w-xl mx-auto leading-snug">
          {texts.subtitle}
        </p>

        {isDailyChallenge && (
          <div className="pt-0.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-950/90 border border-[#00f0ff]/55 text-[#00f0ff] text-[11px] font-bold">
              <Calendar className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{texts.dailyBadge}</span>
            </span>
          </div>
        )}
      </div>

      {/* Rejilla de 3 tarjetas: vertical compacta en 360×640 / 390×844 y 3 columnas en móvil horizontal / PC */}
      <div
        className={`w-full max-w-5xl mx-auto min-h-0 ${
          isMobileLandscape
            ? 'flex-1 grid grid-cols-3 gap-2 items-stretch'
            : 'flex flex-col gap-2 md:gap-2.5 pc:grid pc:grid-cols-3 pc:gap-5 pc:items-stretch'
        }`}
      >
        {offers.map((perk) => {
          const rarity: PerkRarity = perk.rarity ?? 'COMUN';
          const rarityStyle = RARITY_SLOT_STYLE[rarity];
          const archetype = getPerkArchetype(perk);
          const archStyle = ARCHETYPE_BADGE_STYLE[archetype];
          const ArchIcon = archStyle.Icon;
          const archLabel = texts.archetypes[archetype];
          const rarityLabel = talentTexts.rarity[rarity];
          const perkText = getLocalizedPerkText(perk, lang);

          return (
            <div
              key={perk.id}
              className={`dugout-shelf rounded-2xl border-2 transition-all duration-150 flex flex-col min-w-0 ${
                rarityStyle.cardClass
              } ${archStyle.accentBorderClass} ${
                isMobileLandscape
                  ? 'p-2 justify-between gap-1.5 min-h-0'
                  : 'p-2.5 sm:p-3 pc:p-5 justify-between gap-2 pc:gap-4'
              }`}
            >
              {/* Modo móvil vertical (< pc y no apaisado): fila compacta icono + textos; PC y apaisado: columna centrada */}
              <div
                className={
                  isMobileLandscape
                    ? 'flex flex-col items-center text-center gap-1.5 flex-1 min-h-0 overflow-y-auto no-scrollbar'
                    : 'flex flex-row pc:flex-col items-start pc:items-center pc:text-center gap-2.5 pc:gap-3 flex-1 min-h-0'
                }
              >
                {/* Icono */}
                <div
                  className={`rounded-xl border flex items-center justify-center shrink-0 ${
                    rarityStyle.iconWellClass
                  } ${
                    isMobileLandscape
                      ? 'w-11 h-11 p-1.5'
                      : 'w-12 h-12 sm:w-13 sm:h-13 pc:w-20 pc:h-20 p-1.5 pc:p-2.5'
                  }`}
                >
                  <PerkIllustration perk={perk} className="w-full h-full" />
                </div>

                {/* Metadatos, nombre y descripción completa */}
                <div className="flex-1 min-w-0 flex flex-col gap-1 pc:items-center">
                  <div
                    className={`flex flex-wrap items-center gap-1 ${
                      isMobileLandscape ? 'justify-center' : 'pc:justify-center'
                    }`}
                  >
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-extrabold tracking-wide uppercase whitespace-nowrap ${archStyle.pillClass}`}
                    >
                      <ArchIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{archLabel}</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold uppercase whitespace-nowrap ${rarityStyle.badgeClass}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${rarityStyle.dotClass}`}
                        aria-hidden="true"
                      />
                      <span>{rarityLabel}</span>
                    </span>
                  </div>

                  <h2
                    className={`font-display font-black tracking-wide leading-tight ${
                      rarityStyle.nameClass
                    } ${
                      isMobileLandscape
                        ? 'text-base'
                        : 'text-base sm:text-lg pc:text-2xl'
                    }`}
                  >
                    {perkText.name}
                  </h2>

                  <p
                    className={`text-slate-200/95 leading-snug ${
                      isMobileLandscape
                        ? 'text-[11px]'
                        : 'text-[11px] sm:text-xs pc:text-sm'
                    }`}
                  >
                    {perkText.description}
                  </p>
                </div>
              </div>

              {/* Botón de selección */}
              <button
                type="button"
                onClick={() => onChoosePerk(perk.id)}
                aria-label={texts.chooseAria(perkText.name, archLabel)}
                className={`w-full rounded-xl arcade-btn-gold tablet-touch-target font-display font-black tracking-wide uppercase flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98] shrink-0 ${
                  isMobileLandscape
                    ? 'min-h-[40px] py-1.5 px-2 text-xs'
                    : 'min-h-[40px] py-2 px-3 text-sm pc:min-h-[46px] pc:text-base'
                }`}
              >
                <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{texts.chooseCta}</span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
