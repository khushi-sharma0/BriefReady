interface BrandLogoProps {
  size: number;
}

/**
 * Displays the icon mark from the attached BriefReady logo asset at exact 1:1
 * proportions without redrawing it. (Source PNG is 2000x2000; icon bbox is
 * x: 880..1119, y: 750..989 = 239x239.)
 */
export function BrandLogo({ size }: BrandLogoProps) {
  return (
    <span
      className="relative block shrink-0 overflow-hidden"
      style={{ width: size, height: size }}
    >
      <img
        src="/assets/aistudio/BriefReady_logo_f220fe4e.png"
        alt="BriefReady logo"
        draggable={false}
        className="pointer-events-none absolute max-w-none select-none"
        style={{
          width: `${(2000 / 239) * 100}%`,
          height: `${(2000 / 239) * 100}%`,
          left: `${(-880 / 239) * 100}%`,
          top: `${(-750 / 239) * 100}%`,
        }}
      />
    </span>
  );
}
