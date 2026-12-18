export interface InlineViewerTarget {
  kind: 'video' | 'iframe';
  src: string;
  originalUrl: string;
}

const DIRECT_VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogv|ogg)(?:[?#].*)?$/i;

export function normalizeWebsiteInput(raw: string, allowSearch = false): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (!allowSearch || (!trimmed.includes(' ') && trimmed.includes('.'))) {
    return `https://${trimmed}`;
  }
  return `https://duckduckgo.com/?q=${encodeURIComponent(trimmed)}`;
}

export function resolveInlineViewerTarget(rawUrl: string): InlineViewerTarget {
  const trimmed = rawUrl.trim();
  if (DIRECT_VIDEO_EXT_RE.test(trimmed)) {
    return { kind: 'video', src: trimmed, originalUrl: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    // Use official YouTube embed endpoint when pasting regular watch/shorts URLs
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const watchId = parsed.searchParams.get('v');
      if (watchId) {
        return {
          kind: 'iframe',
          src: `https://www.youtube.com/embed/${encodeURIComponent(watchId)}`,
          originalUrl: trimmed,
        };
      }
      const pathMatch = /^\/(?:shorts|live|embed)\/([a-zA-Z0-9_-]+)/.exec(parsed.pathname);
      if (pathMatch?.[1]) {
        return {
          kind: 'iframe',
          src: `https://www.youtube.com/embed/${encodeURIComponent(pathMatch[1])}`,
          originalUrl: trimmed,
        };
      }
    }

    if (host === 'youtu.be') {
      const shortId = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (shortId) {
        return {
          kind: 'iframe',
          src: `https://www.youtube.com/embed/${encodeURIComponent(shortId)}`,
          originalUrl: trimmed,
        };
      }
    }

    // Use official Vimeo player embed endpoint when pasting regular Vimeo URLs
    if (host === 'vimeo.com') {
      const vimeoMatch = /^\/(\d+)/.exec(parsed.pathname);
      if (vimeoMatch?.[1]) {
        return {
          kind: 'iframe',
          src: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
          originalUrl: trimmed,
        };
      }
    }
  } catch {
    // Keep raw URL when URL parsing fails
  }

  return { kind: 'iframe', src: trimmed, originalUrl: trimmed };
}
