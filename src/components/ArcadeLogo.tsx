import React from 'react';
import { RogueFutCrest } from './RogueFutCrest';

export const ArcadeLogo: React.FC = React.memo(() => {
  return (
    <div
      className="relative inline-flex items-center gap-2.5 select-none shrink-0"
      aria-label="RogueFut Arcade"
    >
      {/* Emblema Central Unificado */}
      <div className="relative w-10 h-11 flex items-center justify-center shrink-0">
        <RogueFutCrest className="w-10 h-11 drop-shadow-[0_3px_8px_rgba(0,0,0,0.68)] drop-shadow-[0_0_10px_rgba(250,204,21,0.26)]" />
      </div>

      {/* Tipografía 3D en Capas con Bisel Verde + Cromo Dorado + Destello Barrido */}
      <div className="relative overflow-hidden py-0.5 pr-1">
        <div className="relative font-display text-3xl sm:text-[34px] font-black italic tracking-wider leading-none uppercase drop-shadow-[0_0_10px_rgba(250,204,21,0.22)]">
          {/* Capa 3D Profunda (Sombra + Bisel Verde Oscuro) */}
          <span
            aria-hidden="true"
            className="absolute left-[2px] top-[3px] text-[#041b0f] select-none"
            style={{ WebkitTextStroke: '3px #052e16' }}
          >
            ROGUEFUT
          </span>
          <span
            aria-hidden="true"
            className="absolute left-[1px] top-[1.5px] text-[#34d399] select-none"
          >
            ROGUEFUT
          </span>

          {/* Cara Frontal en Cromo Dorado unificado con el escudo */}
          <span className="relative bg-gradient-to-b from-[#fffbeb] via-[#ffd700] to-[#ca8a04] bg-clip-text text-transparent">
            ROGUE
            <span className="from-[#d9f99d] via-[#34d399] to-[#059669] bg-gradient-to-b bg-clip-text text-transparent">
              FUT
            </span>
          </span>
        </div>

        {/* Destello de luz periódico que barre las letras */}
        <span
          aria-hidden="true"
          className="gpu-layer pointer-events-none absolute inset-y-0 -left-10 w-10 bg-gradient-to-r from-transparent via-white/70 to-transparent skew-x-[-24deg] animate-logo-glint"
        />
      </div>
    </div>
  );
});
ArcadeLogo.displayName = 'ArcadeLogo';
