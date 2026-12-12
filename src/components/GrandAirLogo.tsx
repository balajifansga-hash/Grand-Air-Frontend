import React from 'react';

interface GrandAirLogoProps {
  variant?: 'dark' | 'light';
  accent?: 'blue' | 'emerald';
  className?: string;
}

/**
 * Custom vector SVG wordmark & signature breeze swoosh for Grand Air.
 * Crisp at any resolution on both mobile and desktop.
 */
export const GrandAirLogo: React.FC<GrandAirLogoProps> = ({
  variant = 'dark',
  accent = 'blue',
  className = 'h-7 w-auto'
}) => {
  const textColor = variant === 'light' ? '#ffffff' : '#0f172a';
  const swooshStart =
    variant === 'light'
      ? '#ffffff'
      : accent === 'emerald'
      ? '#059669'
      : '#2563eb';
  const swooshEnd =
    variant === 'light'
      ? '#bae6fd'
      : accent === 'emerald'
      ? '#0d9488'
      : '#4f46e5';
  const gradId = `ga-swoosh-${variant}-${accent}`;

  return (
    <svg
      viewBox="0 0 230 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Grand Air"
    >
      <defs>
        <linearGradient id={gradId} x1="40" y1="16" x2="152" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={swooshStart} />
          <stop offset="100%" stopColor={swooshEnd} />
        </linearGradient>
      </defs>

      {/* Signature flowing wind/breeze swoosh above "rand" sweeping up before "Air" */}
      <path
        d="M39 17.5C57 6.5 82 7.5 104 11.5C122 14.8 139 11.2 151 2.5C142.5 14.5 123 19.8 101 15.8C80 12 58 10.8 39 17.5Z"
        fill={`url(#${gradId})`}
      />

      {/* Rounded geometric "Grand Air" wordmark */}
      <text
        x="6"
        y="46"
        fill={textColor}
        fontFamily="'Plus Jakarta Sans', 'Nunito', 'Quicksand', system-ui, -apple-system, sans-serif"
        fontSize="36"
        fontWeight="800"
        letterSpacing="0.4"
        style={{ paintOrder: 'stroke', strokeLinejoin: 'round' }}
      >
        Grand Air
      </text>
    </svg>
  );
};
