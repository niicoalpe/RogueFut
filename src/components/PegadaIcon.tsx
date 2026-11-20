import React from 'react';

interface PegadaIconProps {
  className?: string;
}

/**
 * Icono de impacto futbolístico (balón en llamas / disparo potente) para PEGADA.
 */
export const PegadaIcon: React.FC<PegadaIconProps> = ({
  className = 'w-5 h-5 text-[#00f0ff]',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    {/* Estelas de velocidad / fuego */}
    <path
      d="M2.5 16.5L7 14M3.5 11.5L8.5 10.5M6 19.5L10.5 17"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      opacity="0.85"
    />
    {/* Aura de llama trasera */}
    <path
      d="M8.5 7.5C10.5 4.2 14.5 3 18 4.8C16.6 5.6 15.8 6.8 16 8.2"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    {/* Balón de impacto */}
    <circle
      cx="14.5"
      cy="12.5"
      r="6.2"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="2"
    />
    {/* Pentágono central del balón */}
    <polygon
      points="14.5,9.6 17.1,11.5 16.1,14.5 12.9,14.5 11.9,11.5"
      fill="currentColor"
    />
  </svg>
);
