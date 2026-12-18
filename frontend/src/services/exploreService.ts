import { apiRequest } from './apiClient';
import type { WebsiteItem } from '@/types';

export const exploreService = {
  listWebsites(params: { q?: string; category?: string; favourites?: boolean } = {}) {
    const search = new URLSearchParams();
    if (params.q) search.set('q', params.q);
    if (params.category && params.category !== 'All') search.set('category', params.category);
    if (params.favourites) search.set('favourites', 'true');
    const qs = search.toString();
    return apiRequest<{ websites: WebsiteItem[] }>(`/websites${qs ? `?${qs}` : ''}`);
  },

  setFavourite(websiteId: string, favourite: boolean) {
    return apiRequest<{ websiteId: string; favourite: boolean }>(
      `/websites/${encodeURIComponent(websiteId)}/favourite`,
      {
        method: favourite ? 'POST' : 'DELETE',
      },
    );
  },
};
