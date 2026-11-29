import React from 'react';
import { Perk } from '../core/types';

interface PerkIllustrationProps {
  perk: Pick<Perk, 'id' | 'operation' | 'specialEffect'>;
  className?: string;
}

export const PerkIllustration: React.FC<PerkIllustrationProps> = ({
  perk,
  className = 'w-10 h-10',
}) => {
  switch (perk.id) {
    case 'perk-el-maletin':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Billetes verdes asomando */}
          <rect
            x="10"
            y="10"
            width="18"
            height="10"
            rx="1.5"
            transform="rotate(-8 10 10)"
            fill="#10b981"
            stroke="#064e3b"
            strokeWidth="1.5"
          />
          <rect
            x="20"
            y="8"
            width="18"
            height="10"
            rx="1.5"
            transform="rotate(9 20 8)"
            fill="#34d399"
            stroke="#064e3b"
            strokeWidth="1.5"
          />
          <circle cx="29" cy="14" r="2.2" fill="#ecfdf5" />
          {/* Asa del maletín */}
          <path
            d="M18 16V12C18 10.9 18.9 10 20 10H28C29.1 10 30 10.9 30 12V16"
            stroke="#fde047"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Cuerpo de cuero */}
          <rect
            x="6"
            y="16"
            width="36"
            height="24"
            rx="4"
            fill="#451a03"
            stroke="#facc15"
            strokeWidth="2"
          />
          <path
            d="M6 24H42"
            stroke="#fde047"
            strokeWidth="1.8"
            strokeOpacity="0.85"
          />
          {/* Cierres metálicos */}
          <rect
            x="14"
            y="21"
            width="5"
            height="6"
            rx="1"
            fill="#fde047"
            stroke="#713f12"
            strokeWidth="1"
          />
          <rect
            x="29"
            y="21"
            width="5"
            height="6"
            rx="1"
            fill="#fde047"
            stroke="#713f12"
            strokeWidth="1"
          />
          <text
            x="24"
            y="35"
            textAnchor="middle"
            fill="#34d399"
            fontSize="8"
            fontWeight="800"
            fontFamily="monospace"
          >
            -15%
          </text>
        </svg>
      );

    case 'perk-ruleta-mister':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Dado trasero (rojo rubí) */}
          <g transform="rotate(-14 18 20)">
            <rect
              x="7"
              y="9"
              width="20"
              height="20"
              rx="4"
              fill="#dc2626"
              stroke="#fecaca"
              strokeWidth="1.8"
            />
            <circle cx="13" cy="15" r="2" fill="#fef2f2" />
            <circle cx="21" cy="23" r="2" fill="#fef2f2" />
            <circle cx="17" cy="19" r="2" fill="#fde047" />
          </g>
          {/* Dado delantero (marfil y oro) */}
          <g transform="rotate(11 31 28)">
            <rect
              x="20"
              y="18"
              width="21"
              height="21"
              rx="4.5"
              fill="#fffbeb"
              stroke="#f59e0b"
              strokeWidth="2"
            />
            <circle cx="26" cy="24" r="2" fill="#0f172a" />
            <circle cx="35" cy="24" r="2" fill="#0f172a" />
            <circle cx="30.5" cy="28.5" r="2.1" fill="#dc2626" />
            <circle cx="26" cy="33" r="2" fill="#0f172a" />
            <circle cx="35" cy="33" r="2" fill="#0f172a" />
          </g>
        </svg>
      );

    case 'perk-inyeccion-milagrosa':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <g transform="rotate(-45 24 24)">
            {/* Aguja */}
            <path
              d="M24 4V11"
              stroke="#e2e8f0"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M20 11H28"
              stroke="#94a3b8"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            {/* Tubo de cristal */}
            <rect
              x="18"
              y="11"
              width="12"
              height="22"
              rx="2.5"
              fill="#0f172a"
              stroke="#7dd3fc"
              strokeWidth="1.8"
            />
            {/* Suero de adrenalina brillante */}
            <rect x="20" y="16" width="8" height="15" rx="1" fill="#10b981" />
            <rect x="21" y="18" width="2.5" height="11" rx="1" fill="#6ee7b7" />
            {/* Marcas de dosis */}
            <path
              d="M19 18H23M19 22H23M19 26H23"
              stroke="#ecfdf5"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            {/* Émbolo */}
            <path d="M24 33V40" stroke="#fde047" strokeWidth="3" />
            <path
              d="M18 40H30"
              stroke="#facc15"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </g>
          {/* Destello de energía */}
          <path
            d="M36 9L37.5 13L41 14.5L37.5 16L36 20L34.5 16L31 14.5L34.5 13Z"
            fill="#34d399"
          />
        </svg>
      );

    case 'perk-prima-por-gol':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Cuello de la bolsa */}
          <path
            d="M18 8L21 14H27L30 8L26 10L24 7L22 10Z"
            fill="#f59e0b"
            stroke="#78350f"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Cuerpo del saco de monedas */}
          <path
            d="M18 15C11 19 9 29 11 36C12.5 40 18 41 24 41C30 41 35.5 40 37 36C39 29 37 19 30 15H18Z"
            fill="#eab308"
            stroke="#fef08a"
            strokeWidth="1.8"
          />
          {/* Cuerda */}
          <rect x="17" y="13.5" width="14" height="3" rx="1.5" fill="#dc2626" />
          {/* Moneda brillante central */}
          <circle
            cx="24"
            cy="28"
            r="7"
            fill="#fde047"
            stroke="#92400e"
            strokeWidth="1.6"
          />
          <text
            x="24"
            y="31.5"
            textAnchor="middle"
            fill="#78350f"
            fontSize="10"
            fontWeight="900"
            fontFamily="sans-serif"
          >
            +2
          </text>
          {/* Moneda suelta */}
          <circle
            cx="37"
            cy="37"
            r="5"
            fill="#facc15"
            stroke="#713f12"
            strokeWidth="1.4"
          />
          <circle cx="37" cy="37" r="2.2" stroke="#92400e" strokeWidth="1" />
        </svg>
      );

    case 'perk-falso-9':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Máscara táctica bicolor */}
          <path
            d="M7 18C12 12 20 12 24 15C28 12 36 12 41 18C41 27 36 36 24 38C12 36 7 27 7 18Z"
            fill="#1e293b"
            stroke="#fde047"
            strokeWidth="2"
          />
          {/* Mitad ofensiva carmesí */}
          <path
            d="M24 15C28 12 36 12 41 18C41 27 36 36 24 38V15Z"
            fill="#dc2626"
          />
          {/* Mitad creadora ámbar */}
          <path
            d="M7 18C12 12 20 12 24 15V38C12 36 7 27 7 18Z"
            fill="#f59e0b"
          />
          {/* Ojos de la máscara */}
          <path
            d="M12 22C14.5 19.5 18.5 19.5 21 22C18.5 24.5 14.5 24.5 12 22Z"
            fill="#0f172a"
            stroke="#fef08a"
            strokeWidth="1.2"
          />
          <path
            d="M27 22C29.5 19.5 33.5 19.5 36 22C33.5 24.5 29.5 24.5 27 22Z"
            fill="#0f172a"
            stroke="#fef08a"
            strokeWidth="1.2"
          />
          {/* Escudo dorsal 9 */}
          <circle
            cx="24"
            cy="12"
            r="6.5"
            fill="#0f172a"
            stroke="#fde047"
            strokeWidth="1.6"
          />
          <text
            x="24"
            y="15.2"
            textAnchor="middle"
            fill="#fde047"
            fontSize="9"
            fontWeight="900"
            fontFamily="sans-serif"
          >
            9
          </text>
        </svg>
      );

    case 'perk-hooligans-valla':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Ondas sonoras */}
          <path
            d="M35 16C37.5 18.5 39 21.5 39 24.5C39 27.5 37.5 30.5 35 33"
            stroke="#fde047"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M39.5 12C43 15.5 44.5 20 44.5 24.5C44.5 29 43 33.5 39.5 37"
            stroke="#00f0ff"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Empuñadura */}
          <path
            d="M14 28L12 39H17L19 29"
            fill="#334155"
            stroke="#cbd5e1"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Bocina del megáfono */}
          <path
            d="M9 21L31 12V36L9 27V21Z"
            fill="#ef4444"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect
            x="6"
            y="20"
            width="5"
            height="8"
            rx="1.5"
            fill="#fde047"
            stroke="#0f172a"
            strokeWidth="1.2"
          />
          <ellipse
            cx="31"
            cy="24"
            rx="2.8"
            ry="12"
            fill="#fbbf24"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </svg>
      );

    case 'perk-botas-hierro':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path
            d="M10 14L20 12L23 23L38 26C41 26.8 42 30 41 33H9V16C9 14.8 9.4 14.2 10 14Z"
            fill="#64748b"
            stroke="#e2e8f0"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M9 33H41V36H9V33Z" fill="#0f172a" />
          <rect x="11" y="36" width="4" height="4" rx="1" fill="#00f0ff" />
          <rect x="22" y="36" width="4" height="4" rx="1" fill="#00f0ff" />
          <rect x="34" y="36" width="4" height="4" rx="1" fill="#00f0ff" />
          <path d="M16 19H21M17 23H22" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'perk-pizarra-tactica':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <rect
            x="7"
            y="9"
            width="34"
            height="30"
            rx="3"
            fill="#065f46"
            stroke="#fde047"
            strokeWidth="2"
          />
          <line x1="24" y1="9" x2="24" y2="39" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" />
          <circle cx="15" cy="18" r="2.8" stroke="#ffffff" strokeWidth="2" />
          <circle cx="16" cy="30" r="2.8" stroke="#ffffff" strokeWidth="2" />
          <path d="M29 16L35 22M35 16L29 22" stroke="#fca5a5" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M19 29C24 27 28 24 34 26"
            stroke="#fde047"
            strokeWidth="2.2"
            strokeDasharray="3 2"
            strokeLinecap="round"
          />
          <path d="M32 23L36 26.5L31.5 29" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'perk-doble-punta':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path
            d="M11 36L28 11L26 21L35 23L11 36Z"
            fill="#ef4444"
            stroke="#fecaca"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M18 39L38 14L34 25L41 28L18 39Z"
            fill="#f59e0b"
            stroke="#fef08a"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'perk-presion-alta':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <circle cx="24" cy="24" r="15" stroke="#fde047" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="24" cy="24" r="8" fill="#dc2626" stroke="#ffffff" strokeWidth="2" />
          <path d="M24 5V13M24 35V43M5 24H13M35 24H43" stroke="#00f0ff" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case 'perk-bombonera':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <ellipse cx="24" cy="29" rx="18" ry="9" fill="#0f172a" stroke="#fde047" strokeWidth="2" />
          <ellipse cx="24" cy="29" rx="12" ry="5" fill="#10b981" stroke="#ffffff" strokeWidth="1.4" />
          <path d="M12 18L16 11M36 18L32 11M24 15V9" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="16" cy="11" r="2.2" fill="#00f0ff" />
          <circle cx="24" cy="9" r="2.2" fill="#00f0ff" />
          <circle cx="32" cy="11" r="2.2" fill="#00f0ff" />
        </svg>
      );

    case 'perk-contraataque':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path
            d="M27 6L12 26H23L20 42L36 21H25L27 6Z"
            fill="#facc15"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="35" cy="34" r="6" fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />
          <circle cx="35" cy="34" r="2" fill="#0f172a" />
        </svg>
      );

    case 'perk-charla-vestuario':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path
            d="M12 23C12 17.5 16.5 13 22 13H35V21H28C28 27 23.5 32 18 32C14.5 32 12 28.5 12 23Z"
            fill="#f59e0b"
            stroke="#fef3c7"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="18.5" cy="23" r="3" fill="#0f172a" />
          <path d="M37 13L42 10M38 18H44M37 23L42 26" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'perk-balon-oro':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <circle
            cx="24"
            cy="20"
            r="12"
            fill="#fde047"
            stroke="#ffffff"
            strokeWidth="2"
          />
          <polygon points="24,13 28,17 26.5,22 21.5,22 20,17" fill="#92400e" />
          <path
            d="M16 34H32L35 41H13L16 34Z"
            fill="#b45309"
            stroke="#fde047"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'perk-catenaccio':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path
            d="M16 21V15C16 10.6 19.6 7 24 7C28.4 7 32 10.6 32 15V21"
            stroke="#cbd5e1"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <rect
            x="11"
            y="20"
            width="26"
            height="20"
            rx="4"
            fill="#334155"
            stroke="#fde047"
            strokeWidth="2"
          />
          <circle cx="24" cy="28" r="3" fill="#fde047" />
          <path d="M24 30V35" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'perk-charla-motivacional':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path
            d="M8 10H36C38.2 10 40 11.8 40 14V29C40 31.2 38.2 33 36 33H19L11 40V33H8C5.8 33 4 31.2 4 29V14C4 11.8 5.8 10 8 10Z"
            fill="#1e293b"
            stroke="#f59e0b"
            strokeWidth="2.2"
          />
          <path d="M22 15L24.5 20.5L30.5 21L26 24.8L27.5 30.5L22 27.4L16.5 30.5L18 24.8L13.5 21L19.5 20.5Z" fill="#fde047" />
        </svg>
      );

    case 'perk-pase-hueco':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <circle cx="11" cy="33" r="5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.6" />
          <circle cx="37" cy="14" r="5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.6" />
          <path d="M18 16L22 24L18 32M30 16L26 24L30 32" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M15 30L33 17" stroke="#00f0ff" strokeWidth="2.6" strokeDasharray="4 2" strokeLinecap="round" />
          <path d="M27 15.5L34.5 16L31.5 23" stroke="#00f0ff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'perk-autobus-barrio':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <rect x="6" y="13" width="36" height="21" rx="4" fill="#2563eb" stroke="#fde047" strokeWidth="2" />
          <rect x="10" y="17" width="8" height="7" rx="1.5" fill="#bae6fd" />
          <rect x="20" y="17" width="8" height="7" rx="1.5" fill="#bae6fd" />
          <rect x="30" y="17" width="8" height="9" rx="1.5" fill="#7dd3fc" />
          <circle cx="14" cy="35" r="4" fill="#0f172a" stroke="#e2e8f0" strokeWidth="2" />
          <circle cx="34" cy="35" r="4" fill="#0f172a" stroke="#e2e8f0" strokeWidth="2" />
          <rect x="6" y="28" width="36" height="3" fill="#fde047" />
        </svg>
      );

    case 'perk-suero-fisiologico':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path
            d="M24 8C24 8 13 21 13 29C13 35.1 17.9 40 24 40C30.1 40 35 35.1 35 29C35 21 24 8 24 8Z"
            fill="#0284c7"
            stroke="#bae6fd"
            strokeWidth="2.2"
          />
          <path d="M24 22V32M19 27H29" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'perk-canillera-carbono':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path
            d="M15 9C21 7 29 7 33 10L31 37C27 40 21 40 17 37L15 9Z"
            fill="#1e293b"
            stroke="#00f0ff"
            strokeWidth="2"
          />
          <path d="M18 16L30 22M18 24L30 30M30 16L18 22M30 24L18 30" stroke="#64748b" strokeWidth="1.8" />
        </svg>
      );

    case 'perk-cafe-vestuario':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M18 11C16 8 20 7 18 4M26 11C24 8 28 7 26 4" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
          <path d="M11 16H32V29C32 34.5 27.5 39 21.5 39C15.5 39 11 34.5 11 29V16Z" fill="#78350f" stroke="#fde047" strokeWidth="2" />
          <path d="M32 19H36C38.2 19 40 20.8 40 23C40 25.2 38.2 27 36 27H32" stroke="#fde047" strokeWidth="2.2" />
          <ellipse cx="21.5" cy="18" rx="8.5" ry="2.5" fill="#451a03" />
        </svg>
      );

    case 'perk-balon-parado':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M10 40V11" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M10 11L23 15L10 20Z" fill="#ef4444" stroke="#fde047" strokeWidth="1.4" />
          <path d="M16 37C24 27 31 20 38 14" stroke="#00f0ff" strokeWidth="2.4" strokeDasharray="3 2" strokeLinecap="round" />
          <circle cx="37" cy="14" r="5" fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />
        </svg>
      );

    case 'perk-silbato-casero':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <circle cx="18" cy="27" r="10" fill="#cbd5e1" stroke="#475569" strokeWidth="2" />
          <path d="M22 18H40V25H27" fill="#94a3b8" stroke="#475569" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="18" cy="27" r="4" fill="#0f172a" />
          <path d="M14 14L10 9M22 12V7" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'perk-espiritu-cantera':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M24 38V21" stroke="#34d399" strokeWidth="3" strokeLinecap="round" />
          <path d="M24 23C16 23 11 17 12 10C19 10 24 15 24 23Z" fill="#10b981" stroke="#ecfdf5" strokeWidth="1.6" />
          <path d="M24 26C32 26 37 20 36 13C29 13 24 18 24 26Z" fill="#34d399" stroke="#ecfdf5" strokeWidth="1.6" />
          <ellipse cx="24" cy="39" rx="12" ry="3.5" fill="#065f46" stroke="#fde047" strokeWidth="1.4" />
        </svg>
      );

    case 'perk-portero-libero':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M12 24C12 17 16 12 21 12C25 12 28 16 28 22V33H14V24Z" fill="#eab308" stroke="#ffffff" strokeWidth="2" />
          <path d="M31 28L41 18M41 18H33M41 18V26" stroke="#00f0ff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'perk-venda-guerrera':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <rect x="8" y="19" width="32" height="10" rx="3" transform="rotate(-22 24 24)" fill="#f8fafc" stroke="#ef4444" strokeWidth="2" />
          <rect x="8" y="19" width="32" height="10" rx="3" transform="rotate(22 24 24)" fill="#e2e8f0" stroke="#ef4444" strokeWidth="2" />
          <circle cx="24" cy="24" r="3.5" fill="#dc2626" />
        </svg>
      );

    case 'perk-calentamiento-expres':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M20 7H28M24 7V12" stroke="#fde047" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="24" cy="26" r="14" fill="#1e293b" stroke="#f97316" strokeWidth="2.5" />
          <path d="M24 17V26L31 29" stroke="#fde047" strokeWidth="2.6" strokeLinecap="round" />
          <text x="24" y="36" textAnchor="middle" fill="#00f0ff" fontSize="8" fontWeight="900">1&apos;</text>
        </svg>
      );

    case 'perk-grada-joven':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M8 22C14 14 22 14 28 20C33 25 38 22 41 17V30C37 35 32 37 26 32C20 27 14 27 8 34V22Z" fill="#ef4444" stroke="#ffffff" strokeWidth="1.8" />
          <path d="M18 17V30M29 20V33" stroke="#fde047" strokeWidth="3.5" />
        </svg>
      );

    case 'perk-banderin-corner':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M13 41V8" stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round" />
          <path d="M14 9L39 17L14 26Z" fill="#f59e0b" stroke="#fef08a" strokeWidth="2" strokeLinejoin="round" />
          <path d="M20 15L28 17L20 20" stroke="#dc2626" strokeWidth="2" fill="none" />
        </svg>
      );

    case 'perk-chubasquero-tactico':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path
            d="M17 10L24 14L31 10L40 18L35 24L33 21V39H15V21L13 24L8 18L17 10Z"
            fill="#0284c7"
            stroke="#bae6fd"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="24" y1="14" x2="24" y2="39" stroke="#fde047" strokeWidth="2" />
        </svg>
      );

    case 'perk-marcaje-hombre':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <circle cx="24" cy="24" r="14" stroke="#3b82f6" strokeWidth="2.4" />
          <circle cx="24" cy="24" r="6" stroke="#00f0ff" strokeWidth="2.2" />
          <path d="M24 6V14M24 34V42M6 24H14M34 24H42" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'perk-catenaccio-roto':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M16 20V14C16 9.6 19.6 6 24 6C27.5 6 30.5 8.2 31.6 11.4" stroke="#cbd5e1" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M10 21H22L20 31L25 40H10V21Z" fill="#334155" stroke="#00f0ff" strokeWidth="2" />
          <path d="M26 21H38V40H29L25 31L26 21Z" fill="#475569" stroke="#fde047" strokeWidth="2" />
          <path d="M24 17L21 28L26 30L23 41" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'perk-aspersor-traicionero':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <rect x="19" y="28" width="10" height="12" rx="2" fill="#475569" stroke="#cbd5e1" strokeWidth="1.8" />
          <rect x="15" y="24" width="18" height="5" rx="2" fill="#0ea5e9" stroke="#ffffff" strokeWidth="1.4" />
          <path d="M17 22C13 15 9 13 6 12M24 22V9M31 22C35 15 39 13 42 12" stroke="#00f0ff" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="8" cy="17" r="2" fill="#7dd3fc" />
          <circle cx="40" cy="17" r="2" fill="#7dd3fc" />
        </svg>
      );

    case 'perk-el-9-tanque':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <rect x="7" y="29" width="34" height="10" rx="5" fill="#334155" stroke="#fde047" strokeWidth="2" />
          <path d="M14 29L18 18H31L34 29H14Z" fill="#dc2626" stroke="#fecaca" strokeWidth="1.8" />
          <path d="M31 21H43" stroke="#fde047" strokeWidth="3.5" strokeLinecap="round" />
          <text x="24" y="26.5" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="900">9</text>
        </svg>
      );

    case 'perk-pared-infinita':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path
            d="M15 24C15 18.5 20.5 18.5 24 24C27.5 29.5 33 29.5 33 24C33 18.5 27.5 18.5 24 24C20.5 29.5 15 29.5 15 24Z"
            stroke="#00f0ff"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <circle cx="11" cy="24" r="4" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
          <circle cx="37" cy="24" r="4" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
        </svg>
      );

    case 'perk-estadio-caldera':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M12 22C12 14 18 10 21 6C20 13 24 15 26 9C31 13 36 18 35 25" fill="#ef4444" stroke="#fde047" strokeWidth="1.8" />
          <path d="M9 26H39L35 40H13L9 26Z" fill="#7f1d1d" stroke="#fca5a5" strokeWidth="2" />
          <path d="M16 32H32" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'perk-dupla-dorada':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M16 9L18.5 16L26 16.5L20 21L22 28.5L16 24L10 28.5L12 21L6 16.5L13.5 16Z" fill="#fde047" stroke="#ffffff" strokeWidth="1.4" />
          <path d="M32 18L34.5 25L42 25.5L36 30L38 37.5L32 33L26 37.5L28 30L22 25.5L29.5 25Z" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.4" />
        </svg>
      );

    case 'perk-bota-fuego':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M14 14C16 9 20 8 23 12C25 8 30 9 31 15" stroke="#f97316" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M10 18L20 16L23 25L38 28C41 29 41 33 39 35H10V18Z" fill="#dc2626" stroke="#fde047" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="15" cy="38" r="2" fill="#fde047" />
          <circle cx="25" cy="38" r="2" fill="#fde047" />
          <circle cx="34" cy="38" r="2" fill="#fde047" />
        </svg>
      );

    case 'perk-barrilete-cosmico':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M6 34C13 24 20 22 29 16" stroke="#00f0ff" strokeWidth="3" strokeDasharray="4 2" strokeLinecap="round" />
          <path d="M8 40C17 31 24 29 33 22" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="34" cy="15" r="8" fill="#fde047" stroke="#ffffff" strokeWidth="2" />
          <polygon points="34,11 37,14 35.8,18 32.2,18 31,14" fill="#1e293b" />
        </svg>
      );

    case 'perk-laser-verde':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <ellipse cx="32" cy="24" rx="11" ry="8" fill="#0f172a" stroke="#34d399" strokeWidth="2" />
          <circle cx="32" cy="24" r="4" fill="#10b981" />
          <path d="M5 18L29 24M5 30L29 24" stroke="#34d399" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="7" cy="24" r="3" fill="#6ee7b7" />
        </svg>
      );

    case 'perk-mano-de-dios':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M24 6L26 11M13 10L17 14M35 10L31 14" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M16 24V17C16 15.5 17.5 14.5 19 15.5V14.5C19 13 21 12.5 22 14V13.5C22 12 24.5 12 25 14V15.5C25.8 14.5 28 15 28 17V24L31 21C32.5 20 34 21.5 33 23L27 32H17L14 26L16 24Z"
            fill="#fde047"
            stroke="#78350f"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="29" cy="36" r="6.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />
        </svg>
      );

    case 'perk-rondo-eterno':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <circle cx="24" cy="24" r="15" stroke="#00f0ff" strokeWidth="2.8" strokeDasharray="7 4" />
          <path d="M34 11L39 16L33 19" stroke="#34d399" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="24" r="6" fill="#fde047" stroke="#ffffff" strokeWidth="1.8" />
          <circle cx="12" cy="18" r="3" fill="#f59e0b" />
          <circle cx="36" cy="30" r="3" fill="#f59e0b" />
        </svg>
      );

    case 'perk-cazagoles-contra':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <circle cx="24" cy="24" r="15" stroke="#ff6b6b" strokeWidth="2.4" />
          <path d="M24 6V14M24 34V42M6 24H14M34 24H42" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M17 31L30 17" stroke="#00f0ff" strokeWidth="3" strokeLinecap="round" />
          <circle cx="31" cy="17" r="4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1.6" />
        </svg>
      );

    case 'perk-fortin-inexpugnable':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path
            d="M11 14H17V19H21V14H27V19H31V14H37V30C37 36 30 40 24 42C18 40 11 36 11 30V14Z"
            fill="#1e3a8a"
            stroke="#60a5fa"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M18 27H30M24 22V34" stroke="#fde047" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case 'perk-clausula-rescision':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <rect x="11" y="8" width="26" height="32" rx="3" fill="#1e293b" stroke="#fde047" strokeWidth="2.2" />
          <path d="M16 16H32M16 22H28M16 28H24" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="32" cy="32" r="7" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.8" />
          <path d="M29.5 32L31.5 34L35 30" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'perk-metronomo-centro':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M16 40L24 10L32 40H16Z" fill="#0f172a" stroke="#00f0ff" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M24 36L35 16" stroke="#fde047" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="35" cy="16" r="3.5" fill="#fde047" />
          <circle cx="24" cy="35" r="2.5" fill="#34d399" />
        </svg>
      );

    case 'perk-caja-b-masia':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <rect x="9" y="14" width="30" height="22" rx="4" fill="#14532d" stroke="#fde047" strokeWidth="2.2" />
          <path d="M9 21H39" stroke="#fde047" strokeWidth="2" />
          <circle cx="24" cy="27" r="6" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.6" />
          <path d="M24 24V30M21.5 27H26.5" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
          <circle cx="34" cy="11" r="4" fill="#fde047" />
        </svg>
      );

    case 'perk-cerebro-total':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path
            d="M17 14C12.5 14 9.5 17.5 10 22C8 24 8.5 29 12 31C12.5 34.5 16 37 20 36.5H28C32 37 35.5 34.5 36 31C39.5 29 40 24 38 22C38.5 17.5 35.5 14 31 14C28.5 11.5 19.5 11.5 17 14Z"
            fill="#1e1b4b"
            stroke="#00f0ff"
            strokeWidth="2.2"
          />
          <path d="M24 13V36M16 21L24 24L32 21M16 29L24 26L32 29" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'perk-balon-en-largo':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M8 36C14 16 26 12 38 14" stroke="#00f0ff" strokeWidth="2.6" strokeDasharray="4 3" strokeLinecap="round" />
          <path d="M33 10L39 14L34 19" stroke="#00f0ff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="10" cy="36" r="5" fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />
          <circle cx="38" cy="14" r="3" fill="#fde047" />
        </svg>
      );

    case 'perk-zancada-supersonica':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M6 19H21M9 26H24M6 33H19" stroke="#00f0ff" strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M23 14L31 19L39 16L34 26L41 34L27 32L21 26L23 14Z"
            fill="#f59e0b"
            stroke="#ffffff"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'perk-contragolpe-quirurgico':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <circle cx="24" cy="24" r="15" stroke="#ff6b6b" strokeWidth="2.2" />
          <circle cx="24" cy="24" r="7" stroke="#fde047" strokeWidth="2" />
          <path d="M12 36L36 12" stroke="#00f0ff" strokeWidth="3" strokeLinecap="round" />
          <path d="M29 12H36V19" stroke="#00f0ff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'perk-doble-cerrojo':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <rect x="10" y="13" width="28" height="24" rx="4" fill="#1e293b" stroke="#60a5fa" strokeWidth="2.2" />
          <rect x="7" y="19" width="34" height="4" rx="2" fill="#fde047" />
          <rect x="7" y="27" width="34" height="4" rx="2" fill="#00f0ff" />
          <circle cx="24" cy="21" r="2.2" fill="#0f172a" />
          <circle cx="24" cy="29" r="2.2" fill="#0f172a" />
        </svg>
      );

    case 'perk-hormigon-armado':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <rect x="9" y="12" width="30" height="26" rx="3" fill="#334155" stroke="#94a3b8" strokeWidth="2.2" />
          <path d="M9 21H39M9 30H39M19 12V21M29 21V30M19 30V38" stroke="#0f172a" strokeWidth="2" />
          <path d="M14 10V38M34 10V38" stroke="#fde047" strokeWidth="1.6" strokeDasharray="3 2" />
        </svg>
      );

    case 'perk-bus-dos-pisos':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <rect x="8" y="10" width="32" height="24" rx="4" fill="#dc2626" stroke="#fde047" strokeWidth="2.2" />
          <rect x="12" y="14" width="6" height="5" rx="1" fill="#bae6fd" />
          <rect x="21" y="14" width="6" height="5" rx="1" fill="#bae6fd" />
          <rect x="30" y="14" width="6" height="5" rx="1" fill="#bae6fd" />
          <rect x="12" y="23" width="10" height="5" rx="1" fill="#fde047" />
          <rect x="25" y="23" width="11" height="5" rx="1" fill="#bae6fd" />
          <circle cx="15" cy="36" r="3.5" fill="#0f172a" stroke="#ffffff" strokeWidth="1.6" />
          <circle cx="33" cy="36" r="3.5" fill="#0f172a" stroke="#ffffff" strokeWidth="1.6" />
        </svg>
      );

    case 'perk-ojeador-elite':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <circle cx="21" cy="21" r="11" fill="#0f172a" stroke="#00f0ff" strokeWidth="2.4" />
          <path d="M29 29L39 39" stroke="#fde047" strokeWidth="3.6" strokeLinecap="round" />
          <polygon points="21,14 23,19 28,19 24,22 25.5,27 21,24 16.5,27 18,22 14,19 19,19" fill="#fde047" />
        </svg>
      );

    case 'perk-ego-galactico':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M11 32L14 16L24 23L34 16L37 32H11Z" fill="#f59e0b" stroke="#fde047" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="24" cy="13" r="3.5" fill="#00f0ff" stroke="#ffffff" strokeWidth="1.4" />
          <circle cx="14" cy="15" r="2.5" fill="#fde047" />
          <circle cx="34" cy="15" r="2.5" fill="#fde047" />
          <rect x="11" y="34" width="26" height="4" rx="2" fill="#fde047" />
        </svg>
      );

    case 'perk-tridente-galactico':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <path d="M24 8V40M13 13V22C13 26 17 28 24 28C31 28 35 26 35 22V13" stroke="#fde047" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M21 12L24 7L27 12" stroke="#00f0ff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 16L13 11L16 16" stroke="#00f0ff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M32 16L35 11L38 16" stroke="#00f0ff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
          <circle cx="24" cy="24" r="16" fill="#0ea5e9" stroke="#ffffff" strokeWidth="2" />
          <circle cx="24" cy="24" r="7" fill="#fde047" />
        </svg>
      );
  }
};
