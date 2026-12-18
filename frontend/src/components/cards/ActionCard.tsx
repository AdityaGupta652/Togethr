import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Card } from '@/components/common/Card';

interface ActionCardProps {
  title: string;
  description: string;
  bullets: string[];
  icon: React.ReactNode;
  accentClass: string;
  badgeText?: string;
  onClick: () => void;
}

export const ActionCard: React.FC<ActionCardProps> = ({
  title,
  description,
  bullets,
  icon,
  accentClass,
  badgeText,
  onClick,
}) => {
  return (
    <Card
      interactive
      onClick={onClick}
      className="group relative overflow-hidden flex flex-col justify-between min-h-[176px]"
    >
      <div
        className={`pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-20 blur-2xl transition-opacity group-hover:opacity-35 ${accentClass}`}
      />
      <div>
        <div className="flex items-start justify-between gap-2">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-2xl ${accentClass} text-white shadow-lg`}
          >
            {icon}
          </div>
          <div className="flex items-center gap-1.5">
            {badgeText && (
              <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-[#C4B5FD]">
                {badgeText}
              </span>
            )}
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.05] text-[#A1A1AA] transition group-hover:bg-[#8B5CF6] group-hover:text-white">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
        </div>

        <h3 className="mt-4 text-base font-bold text-white">{title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">{description}</p>
      </div>

      <ul className="mt-3 flex flex-wrap gap-1.5">
        {bullets.map((bullet) => (
          <li
            key={bullet}
            className="rounded-lg bg-white/[0.04] px-2 py-1 text-[11px] text-[#D4D4D8]"
          >
            {bullet}
          </li>
        ))}
      </ul>
    </Card>
  );
};
