interface MegaphoneLogoProps {
  size?: number;
  withTile?: boolean;
  className?: string;
}

/**
 * Ícone vetorial oficial do Lembretes Rápidos (megafone azul).
 * Mantém exatamente a mesma geometria do build/icon.ico e build/tray.png.
 */
export function MegaphoneLogo({ size = 36, withTile = true, className = '' }: MegaphoneLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lrHornBody" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id="lrHornAccent" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#1E40AF" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      {withTile && (
        <rect
          x="12"
          y="12"
          width="232"
          height="232"
          rx="52"
          ry="52"
          fill="#FFFFFF"
          stroke="#DBEAFE"
          strokeWidth="6"
        />
      )}
      <g
        transform={
          withTile
            ? 'translate(126, 130) rotate(-17) translate(-126, -130)'
            : 'translate(118, 128) scale(1.12) rotate(-17) translate(-126, -130)'
        }
      >
        <path
          d="M 80 148 L 106 148 L 122 192 C 124 198 120 204 114 206 L 98 210 C 92 212 86 208 84 202 Z"
          fill="url(#lrHornAccent)"
        />
        <rect x="52" y="114" width="20" height="36" rx="9" ry="9" fill="#3B82F6" />
        <rect x="64" y="106" width="38" height="52" rx="11" ry="11" fill="#1E3A8A" />
        <path
          d="M 98 106 L 160 72 C 166 69 172 73 172 80 L 172 184 C 172 191 166 195 160 192 L 98 158 Z"
          fill="url(#lrHornBody)"
        />
        <rect x="164" y="66" width="14" height="132" rx="7" ry="7" fill="#1E3A8A" />
        <path d="M 178 114 C 190 114 198 122 198 132 C 198 142 190 150 178 150 Z" fill="#3B82F6" />
        <path
          d="M 206 104 A 34 34 0 0 1 206 160"
          fill="none"
          stroke="#60A5FA"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M 224 88 A 56 56 0 0 1 224 176"
          fill="none"
          stroke="#93C5FD"
          strokeWidth="10"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
