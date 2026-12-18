import { websiteModel, type WebsiteDto } from '../models/website.model.js';
import { notFound } from '../utils/errors.js';

export const websiteService = {
  async listWebsites(filters: {
    query?: string;
    category?: string;
    onlyFavourites?: boolean;
    userId?: string;
  }): Promise<WebsiteDto[]> {
    return websiteModel.list(filters);
  },

  async toggleFavourite(
    userId: string,
    websiteId: string,
    favourite: boolean,
  ): Promise<{ websiteId: string; favourite: boolean }> {
    const site = await websiteModel.findById(websiteId);
    if (!site) throw notFound('Website not found');
    await websiteModel.setFavourite(userId, websiteId, favourite);
    return { websiteId, favourite };
  },
};
