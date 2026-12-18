import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Compass,
  ExternalLink,
  Globe,
  LayoutPanelTop,
  RefreshCw,
  Search,
  ShieldCheck,
  Tv,
  X,
} from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { InlineWebsiteFrame } from '@/components/player/InlineWebsiteFrame';
import { RecentUrlBar } from '@/components/player/RecentUrlBar';
import { useAuth } from '@/context/AuthContext';
import { STARTER_WEBSITES } from '@/data/phase1Showcase';
import { ApiError } from '@/services/apiClient';
import { exploreService } from '@/services/exploreService';
import type { WebsiteItem } from '@/types';
import { normalizeWebsiteInput } from '@/utils/embedUrl';
import {
  getLastBrowserInput,
  setLastBrowserInput,
  useUrlHistory,
} from '@/utils/urlHistory';

const CATEGORIES = [
  'All',
  'Movies & Entertainment',
  'Music',
  'Gaming',
  'Educational',
  'Video Platforms',
  'Interactive',
  'Other',
] as const;

export const ExplorePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialEmbedUrl = searchParams.get('embedUrl')?.trim() || '';
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [browserInput, setBrowserInput] = useState(
    () => initialEmbedUrl || getLastBrowserInput(),
  );
  const [activeBrowserUrl, setActiveBrowserUrl] = useState<string | null>(
    initialEmbedUrl ? normalizeWebsiteInput(initialEmbedUrl, true) : null,
  );
  const { history: urlHistory, rememberUrl, removeUrl, clearHistory } = useUrlHistory();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [onlyFavourites, setOnlyFavourites] = useState(false);

  const [websites, setWebsites] = useState<WebsiteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [embedSite, setEmbedSite] = useState<WebsiteItem | null>(null);

  const loadWebsites = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const res = await exploreService.listWebsites({
        q: query.trim() || undefined,
        category: selectedCategory,
        favourites: onlyFavourites && Boolean(user),
      });
      setWebsites(res.websites);
      setOfflineFallback(false);
    } catch {
      const fallback = STARTER_WEBSITES.filter((site) => {
        const matchesCat = selectedCategory === 'All' || site.category === selectedCategory;
        const matchesQuery = `${site.name} ${site.description} ${site.category}`
          .toLowerCase()
          .includes(query.toLowerCase());
        return matchesCat && matchesQuery;
      }).map((s) => ({
        id: s.id,
        name: s.name,
        url: s.url,
        category: s.category,
        description: s.description,
        logoUrl: null,
        embedAllowed: s.embedAllowed,
        isRecommended: true,
        isFavourite: Boolean(s.isFavourite),
      }));
      setWebsites(fallback);
      setOfflineFallback(true);
    } finally {
      setLoading(false);
    }
  }, [query, selectedCategory, onlyFavourites, user]);

  useEffect(() => {
    const timer = setTimeout(loadWebsites, 180);
    return () => clearTimeout(timer);
  }, [loadWebsites]);

  const handleToggleFavourite = async (site: WebsiteItem) => {
    if (!user) {
      setNotice('Sign in to save website bookmarks to your account.');
      return;
    }
    if (offlineFallback) {
      setNotice('Start the backend to persist bookmarks.');
      return;
    }
    try {
      const next = !site.isFavourite;
      await exploreService.setFavourite(site.id, next);
      setWebsites((prev) =>
        prev.map((w) => (w.id === site.id ? { ...w, isFavourite: next } : w)),
      );
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Unable to update bookmark');
    }
  };

  const handleBrowserEmbed = (e: React.FormEvent) => {
    e.preventDefault();
    const url = normalizeWebsiteInput(browserInput, true);
    if (!url) return;
    setLastBrowserInput(browserInput);
    rememberUrl(url, browserInput);
    setActiveBrowserUrl(url);
  };

  const handleBrowserOpenNewTab = () => {
    const url = normalizeWebsiteInput(browserInput, true);
    if (!url) return;
    setLastBrowserInput(browserInput);
    rememberUrl(url, browserInput);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge tone="accent" className="mb-2">
            Explore &amp; Web Browser
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Discover &amp; Browse Websites</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Open any website or search query while keeping TOGETHR and your active video/voice call running.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#A1A1AA] rounded-xl border border-white/[0.06] bg-[#131725] px-3 py-2">
          <ShieldCheck className="h-4 w-4 text-[#22C55E] shrink-0" />
          <span>Respects CSP &amp; X-Frame-Options</span>
        </div>
      </div>

      {/* Browser Address Bar (Open Any URL / Web Search) */}
      <Card className="border-[#8B5CF6]/30 bg-gradient-to-br from-[#191F30] to-[#131725] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#A78BFA]" />
            <h2 className="text-sm font-bold text-white">Quick Web Browser</h2>
          </div>
          <span className="text-[11px] text-[#A1A1AA]">
            Enter a website URL or search term
          </span>
        </div>

        <form onSubmit={handleBrowserEmbed} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            list="togethr-explore-url-history"
            value={browserInput}
            onChange={(e) => {
              setBrowserInput(e.target.value);
              setLastBrowserInput(e.target.value);
            }}
            placeholder="Type any URL (e.g. wikipedia.org) or search anything..."
            className="flex-1 rounded-xl border border-white/10 bg-[#0B0D14] px-3.5 py-2.5 text-sm text-white placeholder-[#71717A] focus:border-[#8B5CF6] focus:outline-none"
          />
          <datalist id="togethr-explore-url-history">
            {urlHistory.map((item) => (
              <option key={item.url} value={item.url} label={item.label} />
            ))}
          </datalist>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" leftIcon={<LayoutPanelTop className="h-4 w-4" />}>
              Open Inside
            </Button>
            <Button
              type="button"
              variant="secondary"
              leftIcon={<ExternalLink className="h-4 w-4" />}
              onClick={handleBrowserOpenNewTab}
            >
              New Tab
            </Button>
          </div>
        </form>

        <RecentUrlBar
          history={urlHistory}
          onSelect={(entry) => {
            setBrowserInput(entry.query || entry.url);
            setLastBrowserInput(entry.query || entry.url);
            rememberUrl(entry.url, entry.query);
            setActiveBrowserUrl(entry.url);
          }}
          onRemove={removeUrl}
          onClear={clearHistory}
        />

        {activeBrowserUrl && (
          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#C4B5FD] font-mono truncate max-w-md">{activeBrowserUrl}</span>
              <div className="flex items-center gap-2">
                <a
                  href={activeBrowserUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-white/[0.08] px-2.5 py-1 text-white hover:bg-white/15"
                >
                  <ExternalLink className="h-3 w-3" /> Open Tab
                </a>
                <button
                  type="button"
                  onClick={() => setActiveBrowserUrl(null)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/[0.08] px-2 py-1 text-[#A1A1AA] hover:text-white"
                >
                  <X className="h-3 w-3" /> Close
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[#A1A1AA]">
              Supports embed-friendly pages, direct video URLs (.mp4/.webm), and YouTube/Vimeo links. Use <strong>Open Tab</strong> above whenever a site blocks embedding via <code>X-Frame-Options</code> or <code>CSP frame-ancestors</code>.
            </p>
            <InlineWebsiteFrame
              url={activeBrowserUrl}
              title="Integrated Web Browser"
              className="h-[60vh]"
            />
          </div>
        )}
      </Card>

      {offlineFallback && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-3 text-xs text-[#FDE68A]">
          <span>
            Backend unreachable—showing offline preview directory. Start backend to persist bookmarks.
          </span>
          <Button size="sm" variant="secondary" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={loadWebsites}>
            Retry
          </Button>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-4 py-2.5 text-xs text-[#C4B5FD]">
          {notice}
        </div>
      )}

      {/* Directory Search, Favourites toggle & Category Pills */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex flex-1 items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-[#131725] px-4 py-3">
            <Search className="h-4 w-4 text-[#71717A]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter curated website directory..."
              className="w-full bg-transparent text-sm text-white placeholder-[#71717A] focus:outline-none"
            />
          </div>
          {user && (
            <Button
              variant={onlyFavourites ? 'primary' : 'secondary'}
              leftIcon={<Bookmark className="h-4 w-4" />}
              onClick={() => setOnlyFavourites((v) => !v)}
            >
              Favourites
            </Button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                selectedCategory === category
                  ? 'bg-[#8B5CF6] text-white'
                  : 'bg-[#191F30] text-[#A1A1AA] hover:text-white border border-white/[0.06]'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((idx) => (
            <Card key={idx} className="h-44 animate-pulse bg-[#191F30]/60" />
          ))}
        </div>
      ) : websites.length === 0 ? (
        <EmptyState
          icon={<Compass className="h-6 w-6" />}
          title="No websites match that filter"
          description="Try clearing your search or use the Quick Web Browser bar above to open any URL."
          actionLabel="Reset filters"
          onAction={() => {
            setQuery('');
            setSelectedCategory('All');
            setOnlyFavourites(false);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {websites.map((site) => (
            <Card key={site.id} className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Badge tone="indigo">{site.category}</Badge>
                  <button
                    type="button"
                    onClick={() => handleToggleFavourite(site)}
                    aria-label={site.isFavourite ? 'Remove bookmark' : 'Bookmark website'}
                    className={`flex h-8 w-8 items-center justify-center rounded-xl border transition ${
                      site.isFavourite
                        ? 'border-[#8B5CF6]/50 bg-[#8B5CF6]/20 text-[#C4B5FD]'
                        : 'border-white/[0.06] bg-white/[0.04] text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    <Bookmark className="h-4 w-4" fill={site.isFavourite ? 'currentColor' : 'none'} />
                  </button>
                </div>
                <h2 className="mt-3 text-base font-bold text-white">{site.name}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">{site.description}</p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => navigate(`/watch?websiteUrl=${encodeURIComponent(site.url)}`)}
                  className="inline-flex items-center gap-1 text-[11px] text-[#A78BFA] hover:text-white"
                >
                  <Tv className="h-3 w-3" /> Share in Room
                </button>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    leftIcon={<LayoutPanelTop className="h-3.5 w-3.5" />}
                    onClick={() => {
                      rememberUrl(site.url, site.name);
                      setEmbedSite(site);
                    }}
                  >
                    Open Inside
                  </Button>
                  <a
                    href={site.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open in new browser tab"
                    aria-label={`Open ${site.name} in new tab`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-[#A1A1AA] hover:text-white transition"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Safe Sandboxed Embed Viewer */}
      <Modal
        open={Boolean(embedSite)}
        onClose={() => setEmbedSite(null)}
        title={embedSite?.name ?? ''}
        subtitle="Integrated view (respects site X-Frame-Options & CSP policies)"
        maxWidthClass="max-w-4xl"
      >
        {embedSite && (
          <div className="space-y-3">
            <InlineWebsiteFrame
              url={embedSite.url}
              title={embedSite.name}
              className="h-[60vh]"
            />
            <p className="text-[11px] text-[#A1A1AA]">
              Sites enforcing <code>X-Frame-Options</code> or <code>CSP frame-ancestors</code> block inline frames by browser policy—use <strong>Open in full browser tab</strong> on the right if blank.
            </p>
            <div className="flex justify-end">
              <a
                href={embedSite.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C4B5FD] hover:text-white"
              >
                <span>Open in full browser tab</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
