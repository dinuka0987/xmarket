import { useId } from 'react';

export function Brand({ compact = false }: { compact?: boolean }) {
  const gradient = useId();
  return (
    <span className="brand-lockup">
      <svg className="brand-symbol" viewBox="0 0 44 44" fill="none" aria-hidden="true">
        <defs>
          <linearGradient
            id={gradient}
            x1="4"
            y1="5"
            x2="40"
            y2="40"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#FFB16A" />
            <stop offset=".52" stopColor="#FF8A3D" />
            <stop offset="1" stopColor="#E95735" />
          </linearGradient>
        </defs>
        <path
          d="M5 8h11l8 10-6 7L5 8Zm21 20 6-7 8 15H29l-3-8Z"
          fill={`url(#${gradient})`}
          opacity=".6"
        />
        <path d="M5 36 28 8h12L17 36H5Z" fill={`url(#${gradient})`} />
        <path d="m27 8 4-4h9v9l-4-5h-9Z" fill="#FFC078" />
      </svg>
      {!compact && (
        <span className="brand-wordmark">
          X<span>Market</span>
          <i />
        </span>
      )}
    </span>
  );
}
