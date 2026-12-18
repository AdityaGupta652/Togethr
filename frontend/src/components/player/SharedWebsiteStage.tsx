import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, LayoutPanelTop, Link2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { InlineWebsiteFrame } from '@/components/player/InlineWebsiteFrame';
import { RecentUrlBar } from '@/components/player/RecentUrlBar';
import { normalizeWebsiteInput } from '@/utils/embedUrl';
import { useUrlHistory } from '@/utils/urlHistory';

interface SharedWebsiteStageProps {
  sharedWebsiteUrl: string | null;
  canUpdateUrl: boolean;
  onUpdateUrl: (nextUrl: string) => Promise<void> | void;
}

export const SharedWebsiteStage: React.FC<SharedWebsiteStageProps> = ({
  sharedWebsiteUrl,
  canUpdateUrl,
  onUpdateUrl,
}) => {
  const [viewMode, setViewMode] = useState<'embed' | 'card'>('embed');
  const [urlInput, setUrlInput] = useState(sharedWebsiteUrl || '');
  const [frameNonce, setFrameNonce] = useState(0);
  const [updating, setUpdating] = useState(false);
  const { history: urlHistory, rememberUrl, removeUrl, clearHistory } = useUrlHistory();

  useEffect(() => {
    setUrlInput(sharedWebsiteUrl || '');
    setFrameNonce((n) => n + 1);
  }, [sharedWebsiteUrl]);

  const loadUrlIntoRoom = async (raw: string) => {
    const normalized = normalizeWebsiteInput(raw);
    if (!normalized) return;
    setUpdating(true);
    try {
      rememberUrl(normalized, raw);
      await onUpdateUrl(normalized);
      setViewMode('embed');
    } finally {
      setUpdating(false);
    }
  };

  const handleLoadTogether = async (e: React.FormEvent) => {
    e.preventDefault();
    await loadUrlIntoRoom(urlInput);
  };

  return (
    <Card padding="none" className="overflow-hidden border border-white/10">
      {/* Shared Website Control Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-white/10 bg-[#131725] px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="h-4 w-4 text-[#A78BFA] shrink-0" />
          <span className="text-xs font-semibold text-white shrink-0">Shared Website</span>
          {sharedWebsiteUrl && (
            <span className="truncate font-mono text-[11px] text-[#C4B5FD]">
              {sharedWebsiteUrl}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {sharedWebsiteUrl && (
            <>
              <div className="inline-flex rounded-lg bg-[#0B0D14] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setViewMode('embed')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${
                    viewMode === 'embed' ? 'bg-[#8B5CF6] text-white' : 'text-[#A1A1AA]'
                  }`}
                >
                  <LayoutPanelTop className="h-3 w-3" />
                  <span>Embedded</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('card')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${
                    viewMode === 'card' ? 'bg-[#8B5CF6] text-white' : 'text-[#A1A1AA]'
                  }`}
                >
                  <Link2 className="h-3 w-3" />
                  <span>Link Card</span>
                </button>
              </div>

              {viewMode === 'embed' && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setFrameNonce((n) => n + 1)}
                  title="Reload embedded website"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </Button>
              )}

              <a
                href={sharedWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B5CF6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
              >
                <span>Open Tab</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </>
          )}
        </div>
      </div>

      {/* Host Shared URL Bar */}
      {canUpdateUrl && (
        <div className="border-b border-white/10 bg-[#0B0D14]/60 px-4 py-2.5 space-y-2">
          <form onSubmit={handleLoadTogether} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              list="togethr-room-url-history"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://en.wikipedia.org or any website URL..."
              className="flex-1 rounded-xl border border-white/10 bg-[#191F30] px-3 py-2 text-xs text-white placeholder-[#71717A] focus:border-[#8B5CF6] focus:outline-none"
            />
            <datalist id="togethr-room-url-history">
              {urlHistory.map((item) => (
                <option key={item.url} value={item.url} label={item.label} />
              ))}
            </datalist>
            <Button type="submit" size="sm" loading={updating}>
              Load Together
            </Button>
          </form>
          <RecentUrlBar
            history={urlHistory}
            onSelect={(entry) => {
              setUrlInput(entry.url);
              loadUrlIntoRoom(entry.url);
            }}
            onRemove={removeUrl}
            onClear={clearHistory}
          />
        </div>
      )}

      {/* Stage Body: Embedded Frame or Link Card */}
      {sharedWebsiteUrl && viewMode === 'embed' ? (
        <div>
          <InlineWebsiteFrame
            url={sharedWebsiteUrl}
            title="Shared Website Session"
            frameKey={`${sharedWebsiteUrl}-${frameNonce}`}
            className="h-[52vh] min-h-[320px] max-h-[640px] w-full rounded-none border-0"
          />
          <p className="border-t border-white/10 bg-[#0B0D14]/90 px-4 py-2 text-[11px] text-[#A1A1AA]">
            Embedded view works for sites that allow framing, direct video URLs (.mp4/.webm), and official YouTube/Vimeo embeds. If a link inside a page tries to open a new tab, right-click → <strong className="text-white">Copy link address</strong> and paste it into <strong className="text-white">Load Together</strong> above, or use <strong className="text-white">Open Tab</strong> when a site enforces <code className="text-[#D4D4D8]">X-Frame-Options</code> / <code className="text-[#D4D4D8]">CSP frame-ancestors</code>.
          </p>
        </div>
      ) : (
        <div className="p-8 text-center space-y-3">
          <Link2 className="h-8 w-8 text-[#A78BFA] mx-auto" />
          <h2 className="text-base font-bold text-white">Shared Website Session</h2>
          <p className="text-xs text-[#A1A1AA] max-w-md mx-auto">
            {sharedWebsiteUrl
              ? 'View this website inside the room with Embedded mode, or open it in a separate tab while keeping your LiveKit call and chat active here.'
              : 'No shared website URL is set yet. Use Switch Media or the URL bar above to share a site with everyone in the room.'}
          </p>
          {sharedWebsiteUrl && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Button size="sm" variant="secondary" onClick={() => setViewMode('embed')}>
                Open Embedded View
              </Button>
              <a
                href={sharedWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white"
              >
                <span>Open Shared Website</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      )}
    </Card>
  );
};
