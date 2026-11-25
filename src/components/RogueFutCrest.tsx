import React, { useId } from 'react';

interface RogueFutCrestProps {
  className?: string;
}

const SHIELD_OUTER_PATH =
  'M50 6 L90 20 C90 66 72 92 50 109 C28 92 10 66 10 20 Z';
const SHIELD_CLIP_PATH =
  'M50 8.2 L87.8 21.4 C87.8 65.2 70.6 90.3 50 106.4 C29.4 90.3 12.2 65.2 12.2 21.4 Z';
const SHIELD_INNER_RIB_PATH =
  'M50 13 L83 24.6 C83 63.5 67 86.2 50 100.5 C33 86.2 17 63.5 17 24.6 Z';

// Tres estrellas de 5 puntas centradas con precisión y simétricas respecto a x = 50
const STAR_LEFT_POINTS =
  '32,26.5 33.18,29.88 36.76,29.95 33.9,32.12 34.94,35.55 32,33.5 29.06,35.55 30.1,32.12 27.24,29.95 30.82,29.88';
const STAR_CENTER_POINTS =
  '50,20.9 51.55,25.36 56.28,25.46 52.51,28.32 53.88,32.84 50,30.14 46.12,32.84 47.49,28.32 43.72,25.46 48.45,25.36';
const STAR_RIGHT_POINTS =
  '68,26.5 69.18,29.88 72.76,29.95 69.9,32.12 70.94,35.55 68,33.5 65.06,35.55 66.1,32.12 63.24,29.95 66.82,29.88';

export const RogueFutCrest: React.FC<RogueFutCrestProps> = React.memo(
  ({ className = 'w-full h-full' }) => {
    const uid = useId().replace(/:/g, '');
    const goldBorderId = `rf-gold-border-${uid}`;
    const goldTrimId = `rf-gold-trim-${uid}`;
    const goldStarId = `rf-gold-star-${uid}`;
    const greenFieldId = `rf-green-field-${uid}`;
    const emeraldAuraId = `rf-emerald-aura-${uid}`;
    const glossSheenId = `rf-gloss-sheen-${uid}`;
    const ballSphereId = `rf-ball-sphere-${uid}`;
    const shieldClipId = `rf-shield-clip-${uid}`;
    const ballClipId = `rf-ball-clip-${uid}`;

    return (
      <svg
        viewBox="0 0 100 116"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <defs>
          {/* Mismo degradado dorado del wordmark ROGUEFUT */}
          <linearGradient id={goldBorderId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fffbeb" />
            <stop offset="26%" stopColor="#fde047" />
            <stop offset="56%" stopColor="#ffd700" />
            <stop offset="84%" stopColor="#ca8a04" />
            <stop offset="100%" stopColor="#92400e" />
          </linearGradient>

          <linearGradient id={goldTrimId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="52%" stopColor="#ffd700" />
            <stop offset="100%" stopColor="#ca8a04" />
          </linearGradient>

          <linearGradient id={goldStarId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fffbeb" />
            <stop offset="44%" stopColor="#ffd700" />
            <stop offset="100%" stopColor="#ca8a04" />
          </linearGradient>

          {/* Interior en verde muy oscuro de los paneles y fondo de la app (sutil degradado vertical) */}
          <linearGradient id={greenFieldId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0b3d22" />
            <stop offset="52%" stopColor="#072916" />
            <stop offset="100%" stopColor="#041b0f" />
          </linearGradient>

          <radialGradient id={emeraldAuraId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.18" />
            <stop offset="60%" stopColor="#059669" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#059669" stopOpacity="0" />
          </radialGradient>

          {/* Reflejo diagonal sutil coherente con el destello del wordmark */}
          <linearGradient id={glossSheenId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fffbeb" stopOpacity="0.12" />
            <stop offset="48%" stopColor="#fffbeb" stopOpacity="0.03" />
            <stop offset="100%" stopColor="#fffbeb" stopOpacity="0" />
          </linearGradient>

          <radialGradient id={ballSphereId} cx="36%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="58%" stopColor="#f8fafc" />
            <stop offset="86%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </radialGradient>

          <clipPath id={shieldClipId}>
            <path d={SHIELD_CLIP_PATH} />
          </clipPath>

          <clipPath id={ballClipId}>
            <circle cx="50" cy="60.5" r="17" />
          </clipPath>
        </defs>

        {/* Contorno exterior fino crema-dorado para separar el escudo sobre fondo verde y oscuro sin parecer un parche */}
        <path
          d={SHIELD_OUTER_PATH}
          fill="none"
          stroke="#fef08a"
          strokeWidth="7.8"
          strokeLinejoin="round"
          opacity="0.42"
        />

        {/* Perfil exterior verde-negro para garantizar contraste nítido en fondos claros, verdes y oscuros */}
        <path
          d={SHIELD_OUTER_PATH}
          fill="#03130a"
          stroke="#03130a"
          strokeWidth="6.4"
          strokeLinejoin="round"
        />

        {/* Cuerpo del escudo en verde oscuro de la app con marco dorado del wordmark */}
        <path
          d={SHIELD_OUTER_PATH}
          fill={`url(#${greenFieldId})`}
          stroke={`url(#${goldBorderId})`}
          strokeWidth="4.4"
          strokeLinejoin="round"
        />

        {/* Interior recortado al escudo */}
        <g clipPath={`url(#${shieldClipId})`}>
          {/* Resplandor sutil simétrico en verde esmeralda en la base del campo */}
          <ellipse
            cx="50"
            cy="83"
            rx="29"
            ry="21"
            fill={`url(#${emeraldAuraId})`}
          />

          {/* Brillo diagonal sutil en la parte superior izquierda */}
          <polygon
            points="10,8 68,8 28,84 10,84"
            fill={`url(#${glossSheenId})`}
          />

          {/* Bisel superior cálido sutil para profundidad */}
          <path
            d="M50 8.2 L87.8 21.4 L87.8 24.6 L50 11.6 L12.2 24.6 L12.2 21.4 Z"
            fill="#fef08a"
            opacity="0.14"
          />

          {/* Filo interior más oscuro en el borde del escudo para dar volumen */}
          <path
            d={SHIELD_CLIP_PATH}
            fill="none"
            stroke="#78350f"
            strokeWidth="1.9"
            strokeLinejoin="round"
            opacity="0.9"
          />

          {/* Ribete dorado interior */}
          <path
            d={SHIELD_INNER_RIB_PATH}
            fill="none"
            stroke={`url(#${goldTrimId})`}
            strokeWidth="1.15"
            strokeLinejoin="round"
            opacity="0.68"
          />

          {/* Tres estrellas superiores simétricas y equidistantes (central mayor y más alta) */}
          <polygon
            points={STAR_LEFT_POINTS}
            fill={`url(#${goldStarId})`}
            stroke="#78350f"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
          <polygon
            points={STAR_CENTER_POINTS}
            fill={`url(#${goldStarId})`}
            stroke="#78350f"
            strokeWidth="0.65"
            strokeLinejoin="round"
          />
          <polygon
            points={STAR_RIGHT_POINTS}
            fill={`url(#${goldStarId})`}
            stroke="#78350f"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />

          {/* Sombra de relieve bajo el balón, coherente con la luz superior izquierda */}
          <circle cx="50" cy="62.3" r="18.1" fill="#021008" opacity="0.56" />

          {/* Balón clásico blanco limpio con pentágonos en el verde oscuro del escudo */}
          <g clipPath={`url(#${ballClipId})`}>
            <circle cx="50" cy="60.5" r="17" fill={`url(#${ballSphereId})`} />

            {/* Pequeño brillo especular sobre el gajo blanco superior izquierdo */}
            <ellipse
              cx="42.4"
              cy="51.1"
              rx="3.4"
              ry="1.7"
              transform="rotate(-34 42.4 51.1)"
              fill="#ffffff"
              opacity="0.85"
            />

            {/* Pentágono central */}
            <polygon
              points="50,54.6 55.61,58.68 53.47,65.27 46.53,65.27 44.39,58.68"
              fill="#052e16"
            />

            {/* Costuras radiales */}
            <g stroke="#052e16" strokeWidth="1.55" strokeLinecap="round">
              <line x1="50" y1="54.6" x2="50" y2="48.1" />
              <line x1="55.61" y1="58.68" x2="61.79" y2="56.67" />
              <line x1="53.47" y1="65.27" x2="57.29" y2="70.53" />
              <line x1="46.53" y1="65.27" x2="42.71" y2="70.53" />
              <line x1="44.39" y1="58.68" x2="38.21" y2="56.67" />
            </g>

            {/* Paneles perimetrales simétricos */}
            <g fill="#052e16">
              <polygon points="50,48.1 45.12,45.47 46.47,42.34 53.53,42.34 54.88,45.47" />
              <polygon points="61.79,56.67 62.78,51.21 66.18,51.53 68.36,58.25 65.8,60.5" />
              <polygon points="57.29,70.53 62.78,69.79 63.53,73.12 57.82,77.27 54.88,75.53" />
              <polygon points="42.71,70.53 45.12,75.53 42.18,77.27 36.47,73.12 37.22,69.79" />
              <polygon points="38.21,56.67 34.2,60.5 31.64,58.25 33.82,51.53 37.22,51.21" />
            </g>
          </g>

          {/* Contorno nítido del balón */}
          <circle
            cx="50"
            cy="60.5"
            r="17"
            fill="none"
            stroke="#04180d"
            strokeWidth="2.1"
          />
        </g>
      </svg>
    );
  }
);
RogueFutCrest.displayName = 'RogueFutCrest';
