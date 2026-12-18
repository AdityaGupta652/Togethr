import React from 'react';
import { ChevronRight } from 'lucide-react';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="flex items-end justify-between gap-3">
      <div>
        <h2 className="text-base sm:text-lg font-bold text-white">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs sm:text-sm text-[#A1A1AA]">{subtitle}</p>}
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex shrink-0 items-center gap-1 text-xs sm:text-sm font-medium text-[#A78BFA] transition hover:text-white"
        >
          <span>{actionLabel}</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
