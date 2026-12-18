import React from 'react';

type BadgeTone = 'neutral' | 'accent' | 'success' | 'danger' | 'indigo';

interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
  dot?: boolean;
}

const toneMap: Record<BadgeTone, string> = {
  neutral: 'bg-white/[0.06] text-[#A1A1AA] border-white/[0.08]',
  accent: 'bg-[#8B5CF6]/15 text-[#C4B5FD] border-[#8B5CF6]/30',
  indigo: 'bg-[#6366F1]/15 text-[#A5B4FC] border-[#6366F1]/30',
  success: 'bg-[#22C55E]/15 text-[#4ADE80] border-[#22C55E]/30',
  danger: 'bg-[#EF4444]/15 text-[#FCA5A5] border-[#EF4444]/30',
};

const dotColorMap: Record<BadgeTone, string> = {
  neutral: 'bg-[#A1A1AA]',
  accent: 'bg-[#8B5CF6]',
  indigo: 'bg-[#6366F1]',
  success: 'bg-[#22C55E]',
  danger: 'bg-[#EF4444]',
};

export const Badge: React.FC<BadgeProps> = ({
  tone = 'neutral',
  children,
  className = '',
  dot = false,
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5 ${toneMap[tone]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotColorMap[tone]}`} />}
      {children}
    </span>
  );
};
