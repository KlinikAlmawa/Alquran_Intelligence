import React from 'react';

export const RubElHizbMark: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect
      x="14"
      y="14"
      width="36"
      height="36"
      stroke="currentColor"
      strokeWidth="2"
    />
    <rect
      x="14"
      y="14"
      width="36"
      height="36"
      transform="rotate(45 32 32)"
      stroke="currentColor"
      strokeWidth="2"
    />
    <circle cx="32" cy="32" r="6" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

export const AyahRosette: React.FC<{
  number: number;
  active?: boolean;
  variant?: 'default' | 'jewel' | 'active' | 'visited';
  className?: string;
}> = ({ number, active = false, variant, className = '' }) => {
  const resolvedVariant = variant ?? (active ? 'active' : 'default');

  const textClass =
    resolvedVariant === 'active'
      ? 'text-[#022C22]'
      : resolvedVariant === 'jewel'
        ? 'text-[#F8F5EC]'
        : resolvedVariant === 'visited'
          ? 'text-[#063D30] dark:text-[#F8F5EC]'
          : 'text-[#063D30] dark:text-[#C7A56B]';

  const strokeColor =
    resolvedVariant === 'active'
      ? '#022C22'
      : resolvedVariant === 'jewel'
        ? '#E5C384'
        : '#C7A56B';

  return (
    <span
      className={`inline-flex items-center justify-center relative w-9 h-9 text-xs font-mono-data font-semibold shrink-0 transition-colors duration-300 ${textClass} ${className}`}
      title={`Surah / Ayat ${number}`}
    >
      <svg viewBox="0 0 40 40" className="absolute inset-0 w-full h-full" aria-hidden="true">
        <polygon
          points="20,2 25,8 33,7 32,15 38,20 32,25 33,33 25,32 20,38 15,32 7,33 8,25 2,20 8,15 7,7 15,8"
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.4"
        />
        <circle
          cx="20"
          cy="20"
          r="12.5"
          fill="none"
          stroke={strokeColor}
          strokeOpacity="0.45"
          strokeWidth="0.9"
        />
      </svg>
      <span className="relative z-10">{number}</span>
    </span>
  );
};
