interface KanaPixLogoProps {
  size?: number;
  className?: string;
}

/**
 * Geometric voxel-bevelled "K" emblem representing KANA PIX.
 */
export function KanaPixLogo({ size = 34, className = '' }: KanaPixLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kp-bg" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="55%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
        <linearGradient id="kp-shine" x1="8" y1="6" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Rounded square voxel crest */}
      <rect x="2" y="2" width="36" height="36" rx="10" fill="url(#kp-bg)" />
      <rect x="2.75" y="2.75" width="34.5" height="34.5" rx="9.25" stroke="url(#kp-shine)" strokeWidth="1.5" />

      {/* Crisp geometric "K" lettermark */}
      <path
        d="M12.5 9.5H17.5V17.4L24.8 9.5H30.8L22.2 18.9L31.2 30.5H24.9L18.5 22.1L17.5 23.2V30.5H12.5V9.5Z"
        fill="#FFFFFF"
      />

      {/* Subtle golden pixel block accent */}
      <rect x="27.5" y="7" width="4.5" height="4.5" rx="1" fill="#FACC15" />
    </svg>
  );
}
