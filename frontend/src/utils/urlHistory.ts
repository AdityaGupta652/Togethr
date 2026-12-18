import { useCallback, useEffect, useState } from 'react';

export interface UrlHistoryEntry {
  url: string;
  query: string;
  label: string;
  updatedAt: number;
}

const HISTORY_KEY = 'togethr_url_history_v1';
const LAST_INPUT_KEY = 'togethr_last_browser_input_v1';
const SYNC_EVENT = 'togethr:url-history-updated';
const MAX_ENTRIES = 15;

function readHistory(): UrlHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is UrlHistoryEntry =>
        Boolean(item && typeof item.url === 'string' && typeof item.label === 'string'),
    );
  } catch {
    return [];
  }
}

function writeHistory(entries: UrlHistoryEntry[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)));
    window.dispatchEvent(new Event(SYNC_EVENT));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function buildUrlLabel(url: string, rawQuery?: string): string {
  const cleanQuery = rawQuery?.trim();
  if (cleanQuery && !cleanQuery.includes('.') && !/^https?:\/\//i.test(cleanQuery)) {
    return cleanQuery;
  }
  try {
    const parsed = new URL(url);
    const shortPath = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '';
    return `${parsed.hostname.replace(/^www\./, '')}${shortPath}`.slice(0, 48);
  } catch {
    return (cleanQuery || url).slice(0, 48);
  }
}

export function getLastBrowserInput(): string {
  try {
    return window.localStorage.getItem(LAST_INPUT_KEY) || '';
  } catch {
    return '';
  }
}

export function setLastBrowserInput(value: string): void {
  try {
    if (value.trim()) {
      window.localStorage.setItem(LAST_INPUT_KEY, value);
    } else {
      window.localStorage.removeItem(LAST_INPUT_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function useUrlHistory() {
  const [history, setHistory] = useState<UrlHistoryEntry[]>(() => readHistory());

  useEffect(() => {
    const sync = () => setHistory(readHistory());
    window.addEventListener(SYNC_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(SYNC_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const rememberUrl = useCallback((url: string, rawQuery?: string) => {
    const cleanUrl = url.trim();
    if (!cleanUrl) return;
    const entry: UrlHistoryEntry = {
      url: cleanUrl,
      query: rawQuery?.trim() || cleanUrl,
      label: buildUrlLabel(cleanUrl, rawQuery),
      updatedAt: Date.now(),
    };
    const next = [entry, ...readHistory().filter((item) => item.url !== cleanUrl)].slice(
      0,
      MAX_ENTRIES,
    );
    writeHistory(next);
    setHistory(next);
  }, []);

  const removeUrl = useCallback((url: string) => {
    const next = readHistory().filter((item) => item.url !== url);
    writeHistory(next);
    setHistory(next);
  }, []);

  const clearHistory = useCallback(() => {
    writeHistory([]);
    setHistory([]);
  }, []);

  return { history, rememberUrl, removeUrl, clearHistory };
}
