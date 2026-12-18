import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { DatabaseSync as DatabaseSyncType, SQLInputValue } from 'node:sqlite';
import { env } from './env.js';
import { SQLITE_SCHEMA_SQL, SQLITE_SEED_SQL } from './sqliteSchema.js';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');

export type RowDataPacket = Record<string, unknown>;

export interface ExecResult {
  affectedRows: number;
  insertId: number;
}

export interface PoolConnection {
  execute<T = RowDataPacket[] | ExecResult>(sql: string, values?: unknown[]): Promise<[T, unknown[]]>;
  beginTransaction(): Promise<void>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
  release(): void;
}

let dbInstance: DatabaseSyncType | null = null;

function normalizeParam(value: unknown): SQLInputValue {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'bigint' ||
    ArrayBuffer.isView(value)
  ) {
    return value as SQLInputValue;
  }
  return JSON.stringify(value);
}

export function getSqliteDb(): DatabaseSyncType {
  if (dbInstance) return dbInstance;

  const targetPath =
    env.NODE_ENV === 'test' ? ':memory:' : path.resolve(process.cwd(), env.SQLITE_PATH);

  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SQLITE_SCHEMA_SQL);
  db.exec(SQLITE_SEED_SQL);

  dbInstance = db;
  return db;
}

function runSql<T>(db: DatabaseSyncType, sql: string, values: unknown[] = []): [T, unknown[]] {
  const bound = values.map(normalizeParam);
  const stmt = db.prepare(sql);
  const head = sql.trimStart().slice(0, 10).toUpperCase();

  if (head.startsWith('SELECT') || head.startsWith('WITH') || head.startsWith('PRAGMA')) {
    const rows = stmt.all(...bound) as T;
    return [rows, []];
  }

  const info = stmt.run(...bound);
  const result: ExecResult = {
    affectedRows: Number(info.changes),
    insertId: Number(info.lastInsertRowid),
  };
  return [result as T, []];
}

export const pool = {
  async execute<T = RowDataPacket[] | ExecResult>(
    sql: string,
    values: unknown[] = [],
  ): Promise<[T, unknown[]]> {
    const db = getSqliteDb();
    return runSql<T>(db, sql, values);
  },

  async getConnection(): Promise<PoolConnection> {
    const db = getSqliteDb();
    return {
      async execute<T = RowDataPacket[] | ExecResult>(
        sql: string,
        values: unknown[] = [],
      ): Promise<[T, unknown[]]> {
        return runSql<T>(db, sql, values);
      },
      async beginTransaction(): Promise<void> {
        db.exec('BEGIN IMMEDIATE');
      },
      async commit(): Promise<void> {
        db.exec('COMMIT');
      },
      async rollback(): Promise<void> {
        db.exec('ROLLBACK');
      },
      release(): void {
        // Embedded SQLite connection stays open via singleton
      },
    };
  },
};

export async function testDatabaseConnection(): Promise<boolean> {
  try {
    const db = getSqliteDb();
    db.prepare('SELECT 1').get();
    return true;
  } catch (err: unknown) {
    if (env.NODE_ENV !== 'test') {
      console.error('[TOGETHR] SQLite initialization error:', err);
    }
    return false;
  }
}
