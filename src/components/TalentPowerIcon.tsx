import React, { useId } from 'react';

interface TalentPowerIconProps {
  className?: string;
}

/**
 * Icono SVG propio de «poder especial» (estrella-centella táctica dorada con brillo sutil)
 * para los encabezados del bloque de Talentos.
 */
export const TalentPowerIcon: React.FC<TalentPowerIconProps> = ({
  className = 'w-5 h-5',
}) => {
  const gradId = `talent-power-gold-${useId()}`;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`${className} drop-shadow-[0_0_6px_rgba(255,215,0,0.42)]`}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="48%" stopColor="#ffd700" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>
      {/* Estrella principal de poder de 4 puntas */}
      <path
        d="M12 2.2L14.45 9.15L21.4 11.6L14.45 14.05L12 21L9.55 14.05L2.6 11.6L9.55 9.15L12 2.2Z"
        fill={`url(#${gradId})`}
        stroke="#fef9c3"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    {/* Faceta interior luminosa */}
    <path
      d="M12 6.4L13.15 10.45L17.2 11.6L13.15 12.75L12 16.8L10.85 12.75L6.8 11.6L10.85 10.45L12 6.4Z"
      fill="#fffbeb"
      fillOpacity="0.65"
    />
    {/* Destellos secundarios */}
    <path
      d="M18.6 3.5L19.15 5.15L20.8 5.7L19.15 6.25L18.6 7.9L18.05 6.25L16.4 5.7L18.05 5.15L18.6 3.5Z"
      fill="#fde047"
    />
      <circle cx="5.2" cy="18.2" r="1.05" fill="#fde047" fillOpacity="0.9" />
    </svg>
  );
};
