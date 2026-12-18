interface CastleCornerBracketsProps {
  accentColor?: string;
  className?: string;
  glow?: boolean;
}

/**
 * Japanese architectural pixel-corner brackets evoking the intricate
 * joinery and floating wooden chambers of the Infinity Castle (Mugenjo).
 * Renders crisp, responsive pixel-aligned accents on all screen sizes.
 */
export function CastleCornerBrackets({
  accentColor,
  className = '',
  glow = true,
}: CastleCornerBracketsProps) {
  const glowClass = glow
    ? 'shadow-[0_0_8px_rgba(245,158,11,0.35)] dark:shadow-[0_0_10px_rgba(245,158,11,0.5)]'
    : '';

  return (
    <>
      {/* Top Left */}
      <span
        aria-hidden="true"
        className={`absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 pointer-events-none rounded-tl-sm transition-colors border-amber-600/75 dark:border-amber-400/90 z-20 ${glowClass} ${className}`}
        style={accentColor ? { borderColor: accentColor } : undefined}
      />
      {/* Top Right */}
      <span
        aria-hidden="true"
        className={`absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 pointer-events-none rounded-tr-sm transition-colors border-amber-600/75 dark:border-amber-400/90 z-20 ${glowClass} ${className}`}
        style={accentColor ? { borderColor: accentColor } : undefined}
      />
      {/* Bottom Left */}
      <span
        aria-hidden="true"
        className={`absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 pointer-events-none rounded-bl-sm transition-colors border-amber-600/75 dark:border-amber-400/90 z-20 ${glowClass} ${className}`}
        style={accentColor ? { borderColor: accentColor } : undefined}
      />
      {/* Bottom Right */}
      <span
        aria-hidden="true"
        className={`absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 pointer-events-none rounded-br-sm transition-colors border-amber-600/75 dark:border-amber-400/90 z-20 ${glowClass} ${className}`}
        style={accentColor ? { borderColor: accentColor } : undefined}
      />
    </>
  );
}
