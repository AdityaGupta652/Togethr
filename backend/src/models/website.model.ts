import { pool, type RowDataPacket } from '../config/database.js';
import { newUuid } from '../utils/crypto.js';

export type WebsiteCategory =
  | 'Movies & Entertainment'
  | 'Music'
  | 'Gaming'
  | 'Educational'
  | 'Video Platforms'
  | 'Interactive'
  | 'Other';

export interface WebsiteRow {
  id: string;
  name: string;
  url: string;
  category: WebsiteCategory;
  description: string;
  logo_url: string | null;
  embed_allowed: number;
  is_recommended: number;
  created_at: Date;
  is_favourite?: number;
}

export interface WebsiteDto {
  id: string;
  name: string;
  url: string;
  category: WebsiteCategory;
  description: string;
  logoUrl: string | null;
  embedAllowed: boolean;
  isRecommended: boolean;
  isFavourite: boolean;
}

function toWebsiteDto(row: WebsiteRow): WebsiteDto {
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    category: row.category,
    description: row.description,
    logoUrl: row.logo_url,
    embedAllowed: Boolean(row.embed_allowed),
    isRecommended: Boolean(row.is_recommended),
    isFavourite: Boolean(row.is_favourite),
  };
}

export const websiteModel = {
  async list(filters: {
    query?: string;
    category?: string;
    onlyFavourites?: boolean;
    userId?: string;
  }): Promise<WebsiteDto[]> {
    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (filters.category && filters.category !== 'All') {
      conditions.push('w.category = ?');
      params.push(filters.category);
    }

    if (filters.query && filters.query.trim()) {
      const like = `%${filters.query.trim()}%`;
      conditions.push('(w.name LIKE ? OR w.description LIKE ? OR w.category LIKE ?)');
      params.push(like, like, like);
    }

    const joinSql = filters.userId
      ? `LEFT JOIN user_favourites uf ON uf.target_type = 'website' AND uf.target_id = w.id AND uf.user_id = ?`
      : '';
    const selectFav = filters.userId
      ? 'CASE WHEN uf.id IS NOT NULL THEN 1 ELSE 0 END AS is_favourite'
      : '0 AS is_favourite';
    const execParams: (string | number)[] = filters.userId ? [filters.userId, ...params] : params;

    if (filters.onlyFavourites && filters.userId) {
      conditions.push('uf.id IS NOT NULL');
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.execute<(WebsiteRow & RowDataPacket)[]>(
      `SELECT w.id, w.name, w.url, w.category, w.description, w.logo_url,
              w.embed_allowed, w.is_recommended, w.created_at, ${selectFav}
       FROM website_directory w
       ${joinSql}
       ${whereSql}
       ORDER BY w.is_recommended DESC, w.name ASC`,
      execParams,
    );

    return rows.map(toWebsiteDto);
  },

  async findById(websiteId: string): Promise<WebsiteDto | null> {
    const [rows] = await pool.execute<(WebsiteRow & RowDataPacket)[]>(
      `SELECT * FROM website_directory WHERE id = ? LIMIT 1`,
      [websiteId],
    );
    return rows[0] ? toWebsiteDto(rows[0]) : null;
  },

  async setFavourite(userId: string, websiteId: string, favourite: boolean): Promise<void> {
    if (favourite) {
      await pool.execute(
        `INSERT OR IGNORE INTO user_favourites (id, user_id, target_type, target_id) VALUES (?, ?, 'website', ?)`,
        [newUuid(), userId, websiteId],
      );
    } else {
      await pool.execute(
        `DELETE FROM user_favourites WHERE user_id = ? AND target_type = 'website' AND target_id = ?`,
        [userId, websiteId],
      );
    }
  },
};
