import React from 'react';
import { History, Trash2, X } from 'lucide-react';
import type { UrlHistoryEntry } from '@/utils/urlHistory';

interface RecentUrlBarProps {
  history: UrlHistoryEntry[];
  onSelect: (entry: UrlHistoryEntry) => void;
  onRemove: (url: string) => void;
  onClear: () => void;
}

export const RecentUrlBar: React.FC<RecentUrlBarProps> = ({
  history,
  onSelect,
  onRemove,
  onClear,
}) => {
  if (history.length === 0) return null;

  return (
    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-0.5">
      <span className="inline-flex items-center gap-1 text-[11px] text-[#A1A1AA] shrink-0">
        <History className="h-3 w-3 text-[#A78BFA]" />
        <span>Recent:</span>
      </span>

      <div className="flex items-center gap-1.5 min-w-0">
        {history.map((item) => (
          <div
            key={item.url}
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#0B0D14]/80 pl-2.5 pr-1 py-1 text-[11px] text-[#E4E4E7] shrink-0 hover:border-[#8B5CF6]/50"
          >
            <button
              type="button"
              onClick={() => onSelect(item)}
              title={item.url}
              className="max-w-[160px] truncate text-left hover:text-white"
            >
              {item.label}
            </button>
            <button
              type="button"
              onClick={() => onRemove(item.url)}
              aria-label={`Remove ${item.label}`}
              className="rounded-full p-0.5 text-[#71717A] hover:bg-white/10 hover:text-white"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onClear}
        title="Clear URL history"
        className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-[#71717A] hover:bg-white/5 hover:text-white shrink-0"
      >
        <Trash2 className="h-3 w-3" />
        <span>Clear</span>
      </button>
    </div>
  );
};
