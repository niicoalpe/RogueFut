import React from 'react';
import { RivalTheme } from '../core/rivalThemes';

interface RivalCrestProps {
  theme: RivalTheme;
  isBoss?: boolean;
  size?: number;
  idPrefix?: string;
  className?: string;
}

/**
 * Pure SVG <g> group rendered in a 32x34 coordinate system so it can be embedded
 * directly inside the goalkeeper's SVG torso or inside standalone <RivalCrest />.
 */
export const RivalCrestVector: React.FC<{
  theme: RivalTheme;
  isBoss?: boolean;
  clipId: string;
}> = ({ theme, isBoss = false, clipId }) => {
  const { archetype, primaryColor, secondaryColor, accentColor } = theme;

  const shieldPath =
    archetype === 'WALL'
      ? 'M5 4 H27 V18 L16 31 L5 18 Z'
      : archetype === 'LIGHTNING'
      ? 'M16 1.5 L29 6 L26 21 L16 32.5 L6 21 L3 6 Z'
      : 'M16 2 L28 6.5 V16 C28 24 22.5 29.5 16 32 C9.5 29.5 4 24 4 16 V6.5 L16 2 Z';

  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <path d={shieldPath} />
        </clipPath>
      </defs>

      {/* Fondo base del escudo */}
      <path d={shieldPath} fill={secondaryColor} />

      {/* Patrón interior del escudo según identidad del club */}
      <g clipPath={`url(#${clipId})`}>
        {archetype === 'FIRE' && (
          <>
            <rect x="4" y="2" width="6" height="30" fill={primaryColor} />
            <rect x="13" y="2" width="6" height="30" fill={primaryColor} />
            <rect x="22" y="2" width="6" height="30" fill={primaryColor} />
          </>
        )}
        {archetype === 'LIGHTNING' && (
          <polygon points="4,2 28,2 10,32 4,32" fill="#082f49" />
        )}
        {archetype === 'MUD' && (
          <>
            <rect x="4" y="18" width="24" height="14" fill="#451a03" />
            <path d="M4 18 Q10 14 16 18 T28 18 V22 H4 Z" fill={primaryColor} />
          </>
        )}
        {archetype === 'GOLD' && (
          <>
            <polygon points="4,24 28,6 28,14 4,32" fill={primaryColor} opacity="0.85" />
          </>
        )}
        {archetype === 'OCEAN' && (
          <>
            <rect x="16" y="2" width="14" height="30" fill="#1e3a8a" />
            <path
              d="M3 20 Q9 16 16 20 T29 20 V32 H3 Z"
              fill={primaryColor}
              opacity="0.7"
            />
          </>
        )}
        {archetype === 'WALL' && (
          <>
            <rect x="4" y="2" width="24" height="30" fill="#1e293b" />
            <line x1="16" y1="2" x2="16" y2="32" stroke="#475569" strokeWidth="1.5" />
            <line x1="4" y1="15" x2="28" y2="15" stroke="#475569" strokeWidth="1.5" />
          </>
        )}
      </g>

      {/* Marco exterior del escudo */}
      <path
        d={shieldPath}
        fill="none"
        stroke={isBoss ? '#fde047' : accentColor}
        strokeWidth="2"
      />

      {/* Emblema central según arquetipo */}
      {archetype === 'LIGHTNING' && (
        <path
          d="M17.5 6.5 L10 17.5 H15.5 L13.5 27 L22 15.5 H16.5 Z"
          fill={primaryColor}
          stroke="#082f49"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      )}

      {archetype === 'FIRE' && (
        <path
          d="M16 7 C19 11, 22 13, 21.5 18.5 C21 22.5, 18.8 25.5, 16 26.5 C13.2 25.5, 11 22.5, 10.5 18.5 C10 14.5, 12.2 12.5, 13.8 11 C13.5 13.5, 14.5 14.8, 15.8 14.8 C15 12, 15 9.5, 16 7 Z"
          fill={accentColor}
          stroke="#7f1d1d"
          strokeWidth="1.1"
        />
      )}

      {archetype === 'MUD' && (
        <>
          <path
            d="M9.5 13 L12.5 8.5 L16 11.5 L19.5 8.5 L22.5 13 V16.5 H9.5 Z"
            fill="#fbbf24"
            stroke="#451a03"
            strokeWidth="0.9"
          />
          <path
            d="M11 20 C13 18.5, 19 18.5, 21 20 L19.5 25.5 C17.5 27, 14.5 27, 12.5 25.5 Z"
            fill={accentColor}
            stroke="#451a03"
            strokeWidth="1"
          />
        </>
      )}

      {archetype === 'GOLD' && (
        <>
          <path
            d="M9 14 L12 8.5 L16 12.5 L20 8.5 L23 14 V17.5 H9 Z"
            fill="#fef08a"
            stroke="#713f12"
            strokeWidth="1"
          />
          <polygon
            points="16,19 20.5,23 16,27.5 11.5,23"
            fill="#00f0ff"
            stroke="#ffffff"
            strokeWidth="1"
          />
        </>
      )}

      {archetype === 'OCEAN' && (
        <g stroke="#e0f2fe" strokeWidth="1.6" strokeLinecap="round" fill="none">
          <circle cx="16" cy="9.5" r="2" fill={secondaryColor} />
          <line x1="16" y1="11.5" x2="16" y2="25" />
          <line x1="12" y1="15" x2="20" y2="15" />
          <path d="M10.5 20.5 C11.5 24.5, 20.5 24.5, 21.5 20.5" />
        </g>
      )}

      {archetype === 'WALL' && (
        <g>
          <polygon
            points="16,8 22,11 22,19 16,25 10,19 10,11"
            fill={secondaryColor}
            stroke="#f8fafc"
            strokeWidth="1.3"
          />
          <circle cx="8" cy="8.5" r="1.1" fill="#e2e8f0" />
          <circle cx="24" cy="8.5" r="1.1" fill="#e2e8f0" />
          <circle cx="16" cy="28" r="1.1" fill="#e2e8f0" />
        </g>
      )}
    </g>
  );
};

export const RivalCrest: React.FC<RivalCrestProps> = React.memo(
  ({
    theme,
    isBoss = false,
    size = 36,
    idPrefix = 'crest',
    className = '',
  }) => {
    return (
      <svg
        width={size}
        height={Math.round((size * 34) / 32)}
        viewBox="0 0 32 34"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <RivalCrestVector
          theme={theme}
          isBoss={isBoss}
          clipId={`${idPrefix}-${theme.archetype}`}
        />
      </svg>
    );
  }
);
RivalCrest.displayName = 'RivalCrest';
