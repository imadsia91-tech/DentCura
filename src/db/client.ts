import * as SQLite from 'expo-sqlite';
import { DDL, DEFAULT_SETTINGS, REVENUE_CATEGORIES, EXPENSE_CATEGORIES } from './schema';

const DB_NAME = 'dentcura.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function openDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync(DB_NAME).then(async (db) => {
      await db.execAsync('PRAGMA foreign_keys = ON;');
      await db.execAsync('PRAGMA busy_timeout = 5000;');
      return db;
    });
  }
  return dbPromise;
}

/** Creates every table (if missing) and seeds default settings/categories/price list. Call once at app start. */
export async function initDatabase(): Promise<void> {
  const db = await openDb();
  for (const statement of DDL) {
    await db.execAsync(statement);
  }
  await seed(db);
}

async function seed(db: SQLite.SQLiteDatabase): Promise<void> {
  const catCount = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM categories_tresorerie');
  if ((catCount?.n ?? 0) === 0) {
    for (const nom of REVENUE_CATEGORIES) {
      await db.runAsync("INSERT INTO categories_tresorerie(nom, type, systeme) VALUES (?, 'revenu', 1)", nom);
    }
    for (const nom of EXPENSE_CATEGORIES) {
      await db.runAsync("INSERT INTO categories_tresorerie(nom, type, systeme) VALUES (?, 'depense', 0)", nom);
    }
  }
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.runAsync('INSERT OR IGNORE INTO parametres(cle, valeur) VALUES (?, ?)', key, value);
  }
  const tarifCount = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM tarifs_actes');
  if ((tarifCount?.n ?? 0) === 0) {
    const list = await db.getFirstAsync<{ valeur: string }>("SELECT valeur FROM parametres WHERE cle = 'acts_list'");
    if (list?.valeur) {
      for (const line of list.valeur.split(/\r?\n/)) {
        const name = line.trim();
        if (name) await db.runAsync('INSERT OR IGNORE INTO tarifs_actes(nom, prix) VALUES (?, 0)', name);
      }
    }
  }
}

export type SqlParam = string | number | null;

/** A connection-like handle: either the shared database, or the current transaction. */
export interface SqlHandle {
  all<T = any>(sql: string, params?: SqlParam[]): Promise<T[]>;
  first<T = any>(sql: string, params?: SqlParam[]): Promise<T | null>;
  run(sql: string, params?: SqlParam[]): Promise<{ lastInsertRowId: number; changes: number }>;
}

function handleFor(conn: SQLite.SQLiteDatabase): SqlHandle {
  return {
    all: (sql, params = []) => conn.getAllAsync(sql, params as any),
    first: (sql, params = []) => conn.getFirstAsync(sql, params as any),
    run: (sql, params = []) => conn.runAsync(sql, params as any),
  };
}

/** All rows matching the query, outside any particular transaction. */
export async function all<T = any>(sql: string, params: SqlParam[] = []): Promise<T[]> {
  const db = await openDb();
  return db.getAllAsync<T>(sql, params as any);
}

/** First row, or null when there isn't one. */
export async function first<T = any>(sql: string, params: SqlParam[] = []): Promise<T | null> {
  const db = await openDb();
  return db.getFirstAsync<T>(sql, params as any);
}

/** INSERT/UPDATE/DELETE outside any particular transaction. */
export async function run(sql: string, params: SqlParam[] = []): Promise<{ lastInsertRowId: number; changes: number }> {
  const db = await openDb();
  return db.runAsync(sql, params as any);
}

/**
 * Runs `work` inside one exclusive transaction: everything it writes is saved, or (if it throws)
 * nothing is. `work` receives a handle bound to that transaction — services must use it for every
 * query made inside, instead of the module-level `all`/`first`/`run`, the same way the desktop
 * app's services take an explicit `Connection` inside `Db.tx(...)`.
 */
export async function tx<T>(work: (h: SqlHandle) => Promise<T>): Promise<T> {
  const db = await openDb();
  let result: T;
  await db.withExclusiveTransactionAsync(async (txn) => {
    result = await work(handleFor(txn));
  });
  return result!;
}

/** Thrown for user-facing business rule violations (mirrors BusinessException on the desktop app). */
export class BusinessError extends Error {}
