import React from 'react';

const SIZE_MAP = {
  sm: 24,
  md: 32,
  lg: 56,
};

// Emblem SVG orisinal: pin lokasi darurat + rahang kunci pas (open-end spanner)
// + baut heksagonal amber + aksen crosshair presisi.
const Emblem = ({ size }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    style={{ display: 'block' }}
  >
    {/* Crosshair presisi (latar) */}
    <g stroke="#18181B" strokeWidth="1.4" strokeLinecap="square" opacity="0.55">
      <line x1="32" y1="2" x2="32" y2="10" />
      <line x1="32" y1="54" x2="32" y2="62" />
      <line x1="2" y1="32" x2="10" y2="32" />
      <line x1="54" y1="32" x2="62" y2="32" />
    </g>

    {/* Pin lokasi darurat */}
    <path
      d="M32 4 C20.95 4 12 12.95 12 24 C12 39 32 60 32 60 C32 60 52 39 52 24 C52 12.95 43.05 4 32 4 Z"
      fill="#DC2626"
      stroke="#18181B"
      strokeWidth="2.4"
      strokeLinejoin="miter"
    />

    {/* Rahang kunci pas (open-end spanner) di dalam pin */}
    <g
      transform="translate(32 24) rotate(-30)"
      fill="none"
      stroke="#F4F4F0"
      strokeWidth="3"
      strokeLinecap="square"
      strokeLinejoin="miter"
    >
      {/* rahang atas */}
      <path d="M-9 -6 L-3 -6 L-3 -2 L-9 -2" />
      {/* rahang bawah */}
      <path d="M-9 2 L-3 2 L-3 6 L-9 6" />
      {/* batang */}
      <rect x="-3" y="-6" width="14" height="12" fill="#F4F4F0" stroke="none" />
      <rect x="-3" y="-6" width="14" height="12" />
      {/* ujung terbuka */}
      <line x1="11" y1="-6" x2="11" y2="6" />
    </g>

    {/* Baut heksagonal amber di titik pusat */}
    <polygon
      points="32,19 36.33,21.5 36.33,26.5 32,29 27.67,26.5 27.67,21.5"
      fill="#D97706"
      stroke="#18181B"
      strokeWidth="1.6"
      strokeLinejoin="miter"
    />
    {/* slot baut */}
    <line x1="29.5" y1="24" x2="34.5" y2="24" stroke="#18181B" strokeWidth="1.4" />

    {/* Aksen crosshair tengah */}
    <g stroke="#D97706" strokeWidth="1.2" opacity="0.9">
      <line x1="32" y1="12" x2="32" y2="17" />
      <line x1="32" y1="31" x2="32" y2="36" />
    </g>
  </svg>
);

export default function BrandLogo({
  size = 'md',
  showWordmark = true,
  variant = 'light',
  className = '',
}) {
  const px = SIZE_MAP[size] || SIZE_MAP.md;
  const wordmarkColor =
    variant === 'dark' ? 'text-zinc-100' : 'text-zinc-900';

  return (
    <div className={`flex items-center gap-2 select-none ${className}`}>
      <Emblem size={px} />
      {showWordmark && (
        <span
          className={`font-extrabold tracking-tight leading-none ${wordmarkColor}`}
          style={{ fontSize: px * 0.42 }}
        >
          TitikKunci
        </span>
      )}
    </div>
  );
}

// Ekspor string SVG (emblem saja) untuk keperluan favicon data-URI.
export const BRAND_EMBLEM_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" fill="none"><g stroke="#18181B" stroke-width="1.4" stroke-linecap="square" opacity="0.55"><line x1="32" y1="2" x2="32" y2="10"/><line x1="32" y1="54" x2="32" y2="62"/><line x1="2" y1="32" x2="10" y2="32"/><line x1="54" y1="32" x2="62" y2="32"/></g><path d="M32 4 C20.95 4 12 12.95 12 24 C12 39 32 60 32 60 C32 60 52 39 52 24 C52 12.95 43.05 4 32 4 Z" fill="#DC2626" stroke="#18181B" stroke-width="2.4" stroke-linejoin="miter"/><g transform="translate(32 24) rotate(-30)" fill="none" stroke="#F4F4F0" stroke-width="3" stroke-linecap="square" stroke-linejoin="miter"><path d="M-9 -6 L-3 -6 L-3 -2 L-9 -2"/><path d="M-9 2 L-3 2 L-3 6 L-9 6"/><rect x="-3" y="-6" width="14" height="12" fill="#F4F4F0" stroke="none"/><rect x="-3" y="-6" width="14" height="12"/><line x1="11" y1="-6" x2="11" y2="6"/></g><polygon points="32,19 36.33,21.5 36.33,26.5 32,29 27.67,26.5 27.67,21.5" fill="#D97706" stroke="#18181B" stroke-width="1.6" stroke-linejoin="miter"/><line x1="29.5" y1="24" x2="34.5" y2="24" stroke="#18181B" stroke-width="1.4"/><g stroke="#D97706" stroke-width="1.2" opacity="0.9"><line x1="32" y1="12" x2="32" y2="17"/><line x1="32" y1="31" x2="32" y2="36"/></g></svg>`;