import React from 'react';
import type { LogoFit } from '../types/erp';

interface BrandMarkProps {
  logoDataUrl?: string;
  logoFit?: LogoFit;
  label?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  xs: 'h-6 w-6 rounded',
  sm: 'h-8 w-8 rounded-md',
  md: 'h-10 w-10 rounded-lg',
  lg: 'h-14 w-14 rounded-xl',
};

export const BrandMark: React.FC<BrandMarkProps> = ({
  logoDataUrl,
  logoFit = 'contain',
  label = 'GestFarma',
  size = 'md',
  className = '',
}) => {
  const sizeClass = SIZE_CLASSES[size];

  if (logoDataUrl) {
    return (
      <div
        className={`${sizeClass} shrink-0 overflow-hidden border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 flex items-center justify-center ${className}`}
      >
        <img
          src={logoDataUrl}
          alt={label}
          className={`h-full w-full ${logoFit === 'cover' ? 'object-cover' : 'object-contain p-0.5'}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} shrink-0 flex items-center justify-center bg-gradient-to-br from-blue-800 to-blue-950 text-white border border-blue-700/40 ${className}`}
      aria-label={label}
    >
      <svg viewBox="0 0 32 32" className="h-[62%] w-[62%]" fill="none" aria-hidden="true">
        <rect x="13" y="4" width="6" height="24" rx="1.5" fill="#FFFFFF" />
        <rect x="4" y="13" width="24" height="6" rx="1.5" fill="#FFFFFF" />
        <rect x="13" y="13" width="6" height="6" rx="1" fill="#DC2626" />
      </svg>
    </div>
  );
};
