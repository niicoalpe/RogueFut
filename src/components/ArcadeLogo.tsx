import React from 'react';

export const ArcadeLogo: React.FC = React.memo(() => {
  return (
    <div
      className="relative inline-flex items-center gap-2.5 select-none shrink-0"
      aria-label="RogueFut Arcade"
    >
      {/* Emblema Central: Escudo de Campeón Dorado + Balón en Llamas + Destellos */}
      <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
        {/* Resplandor trasero ligero sin filter blur */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(255,215,0,0.38)_0%,rgba(52,211,153,0.18)_55%,transparent_75%)]"
        />

        <svg
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
          className="relative w-11 h-11"
        >
          <defs>
            <linearGradient id="crestGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="45%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id="crestEmerald" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#065f46" />
              <stop offset="100%" stopColor="#022c22" />
            </linearGradient>
            <linearGradient id="flameOrange" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
          </defs>

          {/* Escudo Campeón Dorado */}
          <path
            d="M24 3L42 9.5V22.5C42 33.5 34.2 41.2 24 45C13.8 41.2 6 33.5 6 22.5V9.5L24 3Z"
            fill="url(#crestEmerald)"
            stroke="url(#crestGold)"
            strokeWidth="3"
          />
          <path
            d="M24 6.5L38.5 11.8V22.2C38.5 31.2 32.1 37.6 24 41C15.9 37.6 9.5 31.2 9.5 22.2V11.8L24 6.5Z"
            fill="none"
            stroke="#34d399"
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />

          {/* Llamas detrás del balón */}
          <path
            d="M14 29C11 23 13.5 16 19.5 12.5C18.2 16 19.8 18 21.8 17C22.4 12.5 26 9.5 30 9.5C28.5 13 30.2 15.2 32.8 16.5C35.8 19.5 35.5 26.5 31.5 31"
            fill="url(#flameOrange)"
            opacity="0.95"
          />

          {/* Balón Iluminado */}
          <circle
            cx="24"
            cy="25.5"
            r="9"
            fill="#fffbeb"
            stroke="#0f172a"
            strokeWidth="1.8"
          />
          <polygon
            points="24,20.8 28.1,23.8 26.5,28.6 21.5,28.6 19.9,23.8"
            fill="#0f172a"
          />
          <path
            d="M24 16.8V20.8M32.4 23L28.1 23.8M29.4 32.5L26.5 28.6M18.6 32.5L21.5 28.6M15.6 23L19.9 23.8"
            stroke="#0f172a"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>

        {/* Destellos de estrellas pulsantes */}
        <span
          aria-hidden="true"
          className="gpu-layer absolute -top-0.5 right-0 text-[#fef08a] text-[10px] leading-none animate-star-twinkle"
        >
          ✦
        </span>
        <span
          aria-hidden="true"
          style={{ animationDelay: '700ms' }}
          className="gpu-layer absolute bottom-0.5 -left-0.5 text-[#34d399] text-[9px] leading-none animate-star-twinkle"
        >
          ✦
        </span>
      </div>

      {/* Tipografía 3D en Capas con Bisel Verde Neón + Cromo Dorado + Destello Barrido */}
      <div className="relative overflow-hidden py-0.5 pr-1">
        <div className="relative font-display text-3xl sm:text-[34px] font-black italic tracking-wider leading-none uppercase">
          {/* Capa 3D Profunda (Sombra + Bisel Verde Neón Eléctrico) */}
          <span
            aria-hidden="true"
            className="absolute left-[2px] top-[3px] text-[#042f2e] select-none"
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

          {/* Cara Frontal en Cromo Dorado */}
          <span className="relative bg-gradient-to-b from-[#fffbeb] via-[#fde047] to-[#d97706] bg-clip-text text-transparent">
            ROGUE
            <span className="from-[#a7f3d0] via-[#34d399] to-[#059669] bg-gradient-to-b bg-clip-text text-transparent">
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
