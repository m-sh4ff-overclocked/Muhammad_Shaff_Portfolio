interface MonogramMarkProps {
  className?: string;
  accentColor?: string;
}

export function MonogramMark({ className = 'w-8 h-8', accentColor }: MonogramMarkProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Pixelated geometric frame around m-sh4ff-overclocked */}
      <rect x="2" y="2" width="6" height="6" fill="currentColor" opacity="0.9" />
      <rect x="10" y="2" width="6" height="6" fill="currentColor" opacity="0.35" />
      <rect x="32" y="2" width="6" height="6" fill={accentColor || '#3B82F6'} />
      <rect x="2" y="32" width="6" height="6" fill={accentColor || '#3B82F6'} opacity="0.7" />
      <rect x="32" y="32" width="6" height="6" fill="currentColor" opacity="0.35" />

      {/* Stylized geometric 'M' + '4' overclocked step grid */}
      <rect x="8" y="12" width="4" height="16" fill="currentColor" />
      <rect x="12" y="12" width="4" height="4" fill="currentColor" />
      <rect x="16" y="16" width="4" height="6" fill="currentColor" />
      <rect x="20" y="12" width="4" height="4" fill="currentColor" />
      <rect x="24" y="12" width="4" height="16" fill="currentColor" />

      {/* Overclocked '4' pulse step */}
      <rect x="29" y="12" width="3" height="8" fill={accentColor || '#3B82F6'} />
      <rect x="29" y="18" width="7" height="3" fill={accentColor || '#3B82F6'} />
      <rect x="33" y="14" width="3" height="14" fill={accentColor || '#3B82F6'} />
    </svg>
  );
}
