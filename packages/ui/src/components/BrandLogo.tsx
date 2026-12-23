export interface BrandLogoProps {
  readonly variant?: 'horizontal' | 'mark';
  readonly size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({ variant = 'horizontal', size = 'md' }: BrandLogoProps) {
  return (
    <span
      className={`brand-logo brand-logo--${variant} brand-logo--${size}`}
      aria-label="1515 Quince Quince Arquitectura y Construcción"
    >
      <svg
        className="brand-logo__mark"
        viewBox="0 0 370 246"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="175" height="242" fill="#ED2A90" />
        <path d="M 23 54 H 36.5 V 200" stroke="#FFFFFF" strokeWidth="6.4" />
        <path
          d="M 177 54 H 69 V 104 H 109.5 A 48.5 48.5 0 1 1 61 152.5"
          stroke="#FFFFFF"
          strokeWidth="6.4"
        />
        <path d="M 177 54 H 218 V 200" stroke="#ED2A90" strokeWidth="6.4" />
        <path
          d="M 327 54 H 249 V 104 H 290 A 48.5 48.5 0 1 1 241.5 152.5"
          stroke="#ED2A90"
          strokeWidth="6.4"
        />
        <circle cx="353" cy="28" r="11" stroke="#ED2A90" strokeWidth="2.2" />
        <text
          x="353"
          y="32.2"
          textAnchor="middle"
          fill="#ED2A90"
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontSize="12.5"
          fontWeight="700"
        >
          R
        </text>
      </svg>
      {variant !== 'mark' && (
        <span className="brand-logo__text">
          <span className="brand-logo__title">QUINCE QUINCE</span>
          <span className="brand-logo__sub">ARQUITECTURA &amp; CONSTRUCCIÓN</span>
        </span>
      )}
    </span>
  );
}
