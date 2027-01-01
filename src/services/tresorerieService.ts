import { all, first, run, BusinessError, SqlHandle } from '../db/client';
import { Category, Closure, NewTransaction, Transaction } from '../models/transaction';
import { getSetting } from './settingsService';

export const CAT_CONSULT = 'Consultations';
export const CAT_SOINS = 'Soins dentaires';
export const CAT_PROTHESES = 'Prothèses';
export const PAYMENT_MODES = ['espèces', 'carte', 'chèque'] as const;

const nowIso = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

export async function categoryId(h: SqlHandle, nom: string, type: 'revenu' | 'depense'): Promise<number> {
  const row = await h.first<{ id: number }>('SELECT id FROM categories_tresorerie WHERE nom = ? AND type = ?', [nom, type]);
  if (row) return row.id;
  const res = await h.run('INSERT INTO categories_tresorerie(nom, type, systeme) VALUES (?,?,1)', [nom, type]);
  return res.lastInsertRowId;
}

export async function audit(h: SqlHandle, action: string, entite: string, details: string): Promise<void> {
  await h.run('INSERT INTO audit_log(date, action, entite, details) VALUES (?,?,?,?)', [nowIso(), action, entite, details]);
}

/** One ledger entry for an automatic record (a payment's share of one billing category). */
export async function addAuto(
  h: SqlHandle,
  type: 'revenu' | 'depense',
  sourceType: string,
  sourceId: number,
  categorie: string,
  montant: number,
  mode: string,
  patientId: number | null,
  note: string | null,
  dateTime: string,
): Promise<number> {
  const catId = await categoryId(h, categorie, type);
  const res = await h.run(
    'INSERT INTO transactions(type, montant, date, categorie_id, mode_paiement, source_type, source_id, patient_id, note, automatique) VALUES (?,?,?,?,?,?,?,?,?,1)',
    [type, montant, dateTime, catId, mode, sourceType, sourceId, patientId, note],
  );
  return res.lastInsertRowId;
}

export async function deleteLedgerBySource(h: SqlHandle, sourceType: string, sourceId: number): Promise<void> {
  await h.run('DELETE FROM transactions WHERE source_type = ? AND source_id = ?', [sourceType, sourceId]);
}

// ----------------------------------------------------------------------- categories

export async function categories(type: 'revenu' | 'depense' | null): Promise<Category[]> {
  let sql = 'SELECT * FROM categories_tresorerie';
  const args: string[] = [];
  if (type) {
    sql += ' WHERE type = ?';
    args.push(type);
  }
  sql += ' ORDER BY systeme DESC, nom COLLATE NOCASE';
  const rows = await all<{ id: number; nom: string; type: 'revenu' | 'depense'; systeme: number }>(sql, args);
  return rows.map((r) => ({ id: r.id, nom: r.nom, type: r.type, systeme: r.systeme !== 0 }));
}

export async function addCategory(nom: string, type: 'revenu' | 'depense'): Promise<number> {
  if (!nom || !nom.trim()) throw new BusinessError('Le nom de la catégorie est obligatoire.');
  const dup = await first<{ n: number }>('SELECT COUNT(*) AS n FROM categories_tresorerie WHERE nom = ? COLLATE NOCASE AND type = ?', [nom.trim(), type]);
  if ((dup?.n ?? 0) > 0) throw new BusinessError('Cette catégorie existe déjà.');
  const res = await run('INSERT INTO categories_tresorerie(nom, type, systeme) VALUES (?,?,0)', [nom.trim(), type]);
  return res.lastInsertRowId;
}

export async function deleteCategory(id: number): Promise<void> {
  const cat = await first<{ systeme: number }>('SELECT systeme FROM categories_tresorerie WHERE id = ?', [id]);
  if (!cat) return;
  if (cat.systeme) throw new BusinessError("Cette catégorie est utilisée par l'application et ne peut pas être supprimée.");
  const used = await first<{ n: number }>('SELECT COUNT(*) AS n FROM transactions WHERE categorie_id = ?', [id]);
  if ((used?.n ?? 0) > 0) throw new BusinessError('Cette catégorie est utilisée par des écritures.');
  await run('DELETE FROM categories_tresorerie WHERE id = ?', [id]);
}

// ----------------------------------------------------------------------- journal

interface Row {
  id: number;
  type: 'revenu' | 'depense';
  montant: number;
  date: string;
  categorie_id: number;
  categorie: string;
  mode_paiement: string;
  source_type: string | null;
  source_id: number | null;
  patient_id: number | null;
  patient_nom: string | null;
  note: string | null;
  automatique: number;
}

const SELECT = `SELECT t.*, c.nom AS categorie, p.nom || CASE WHEN p.prenom IS NULL OR p.prenom = '' THEN '' ELSE ' ' || p.prenom END AS patient_nom
  FROM transactions t JOIN categories_tresorerie c ON c.id = t.categorie_id LEFT JOIN patients p ON p.id = t.patient_id `;

function mapRow(r: Row): Transaction {
  return {
    id: r.id,
    type: r.type,
    montant: r.montant,
    date: r.date,
    categorieId: r.categorie_id,
    categorie: r.categorie,
    modePaiement: r.mode_paiement,
    sourceType: r.source_type,
    sourceId: r.source_id,
    patientId: r.patient_id,
    patientNom: r.patient_nom,
    note: r.note,
    automatique: r.automatique !== 0,
  };
}

export async function getTransaction(id: number): Promise<Transaction | null> {
  const row = await first<Row>(SELECT + 'WHERE t.id = ?', [id]);
  return row ? mapRow(row) : null;
}

export interface JournalFilter {
  from?: string;
  to?: string;
  type?: 'revenu' | 'depense';
  categorieId?: number;
  mode?: string;
  search?: string;
}

export async function journal(filter: JournalFilter): Promise<Transaction[]> {
  let sql = SELECT + 'WHERE 1=1';
  const args: (string | number)[] = [];
  if (filter.from) {
    sql += ' AND substr(t.date,1,10) >= ?';
    args.push(filter.from);
  }
  if (filter.to) {
    sql += ' AND substr(t.date,1,10) <= ?';
    args.push(filter.to);
  }
  if (filter.type) {
    sql += ' AND t.type = ?';
    args.push(filter.type);
  }
  if (filter.categorieId) {
    sql += ' AND t.categorie_id = ?';
    args.push(filter.categorieId);
  }
  if (filter.mode) {
    sql += ' AND t.mode_paiement = ?';
    args.push(filter.mode);
  }
  if (filter.search && filter.search.trim()) {
    sql += " AND (t.note LIKE ? ESCAPE '\\' OR c.nom LIKE ? ESCAPE '\\' OR p.nom LIKE ? ESCAPE '\\' OR p.prenom LIKE ? ESCAPE '\\')";
    const like = '%' + filter.search.trim().replace(/[%_\\]/g, '\\$&') + '%';
    args.push(like, like, like, like);
  }
  sql += ' ORDER BY t.date DESC, t.id DESC';
  const rows = await all<Row>(sql, args);
  return rows.map(mapRow);
}

// ----------------------------------------------------------------------- manual entries

export async function saveManual(t: NewTransaction): Promise<number> {
  if (t.montant <= 0) throw new BusinessError('Le montant doit être supérieur à zéro.');
  if (!t.categorieId || t.categorieId <= 0) throw new BusinessError('Choisissez une catégorie.');
  if (!t.date) throw new BusinessError('La date est obligatoire.');
  if (!t.id) {
    const res = await run(
      'INSERT INTO transactions(type, montant, date, categorie_id, mode_paiement, source_type, source_id, patient_id, note, automatique) VALUES (?,?,?,?,?,NULL,NULL,?,?,0)',
      [t.type, t.montant, t.date, t.categorieId, t.modePaiement, t.patientId, t.note],
    );
    return res.lastInsertRowId;
  }
  const existing = await first<{ automatique: number }>('SELECT automatique FROM transactions WHERE id = ?', [t.id]);
  if (existing?.automatique) throw new BusinessError('Cette écriture est automatique : modifiez-la depuis sa source (consultation ou paiement).');
  await run('UPDATE transactions SET type=?, montant=?, date=?, categorie_id=?, mode_paiement=?, patient_id=?, note=? WHERE id=?', [
    t.type,
    t.montant,
    t.date,
    t.categorieId,
    t.modePaiement,
    t.patientId,
    t.note,
    t.id,
  ]);
  return t.id;
}

export async function deleteManual(id: number): Promise<void> {
  const row = await first<Row>(SELECT + 'WHERE t.id = ?', [id]);
  if (!row) return;
  if (row.automatique) throw new BusinessError('Cette écriture est automatique : supprimez-la depuis sa source.');
  await run('DELETE FROM transactions WHERE id = ?', [id]);
  const t = mapRow(row);
  await run('INSERT INTO audit_log(date, action, entite, details) VALUES (?,?,?,?)', [
    new Date().toISOString().slice(0, 19).replace('T', ' '),
    'suppression',
    'transaction',
    `${t.type} ${t.montant} | ${t.categorie} | ${t.date} | ${t.note ?? ''}`,
  ]);
}

// ----------------------------------------------------------------------- summaries & cash

export interface Summary {
  revenus: number;
  depenses: number;
}

export async function summary(from: string, to: string): Promise<Summary> {
  const rev = await first<{ s: number }>("SELECT COALESCE(SUM(montant),0) AS s FROM transactions WHERE type='revenu' AND substr(date,1,10) BETWEEN ? AND ?", [from, to]);
  const dep = await first<{ s: number }>("SELECT COALESCE(SUM(montant),0) AS s FROM transactions WHERE type='depense' AND substr(date,1,10) BETWEEN ? AND ?", [from, to]);
  return { revenus: rev?.s ?? 0, depenses: dep?.s ?? 0 };
}

/** Cash in hand: the opening balance, plus cash income, minus cash expenses, all time. */
export async function cashBalance(): Promise<number> {
  const opening = Number(await getSetting('opening_cash', '0')) || 0;
  const rev = await first<{ s: number }>("SELECT COALESCE(SUM(montant),0) AS s FROM transactions WHERE type='revenu' AND mode_paiement='espèces'");
  const dep = await first<{ s: number }>("SELECT COALESCE(SUM(montant),0) AS s FROM transactions WHERE type='depense' AND mode_paiement='espèces'");
  return opening + (rev?.s ?? 0) - (dep?.s ?? 0);
}

/** Cash income/expenses for one ISO day. */
export async function dayCash(day: string): Promise<Summary> {
  const rev = await first<{ s: number }>("SELECT COALESCE(SUM(montant),0) AS s FROM transactions WHERE type='revenu' AND mode_paiement='espèces' AND substr(date,1,10)=?", [day]);
  const dep = await first<{ s: number }>("SELECT COALESCE(SUM(montant),0) AS s FROM transactions WHERE type='depense' AND mode_paiement='espèces' AND substr(date,1,10)=?", [day]);
  return { revenus: rev?.s ?? 0, depenses: dep?.s ?? 0 };
}

function mapClosure(r: { id: number; date: string; montant_attendu: number; montant_compte: number; ecart: number; note: string | null }): Closure {
  return { id: r.id, date: r.date, attendu: r.montant_attendu, compte: r.montant_compte, ecart: r.ecart, note: r.note };
}

export async function closureOf(day: string): Promise<Closure | null> {
  const row = await first<any>('SELECT * FROM cloture_caisse WHERE date = ?', [day]);
  return row ? mapClosure(row) : null;
}

/** Day-end closing: expected = cash income minus cash expenses of the day; the difference is recorded. */
export async function closeDay(day: string, counted: number, note: string | null): Promise<Closure> {
  if (counted < 0) throw new BusinessError('Le montant compté ne peut pas être négatif.');
  const cash = await dayCash(day);
  const expected = cash.revenus - cash.depenses;
  const diff = counted - expected;
  await run(
    `INSERT INTO cloture_caisse(date, montant_attendu, montant_compte, ecart, note) VALUES (?,?,?,?,?)
     ON CONFLICT(date) DO UPDATE SET montant_attendu=excluded.montant_attendu, montant_compte=excluded.montant_compte, ecart=excluded.ecart, note=excluded.note`,
    [day, expected, counted, diff, note],
  );
  return (await closureOf(day))!;
}

export async function closures(limit: number): Promise<Closure[]> {
  const rows = await all<any>('SELECT * FROM cloture_caisse ORDER BY date DESC LIMIT ?', [limit]);
  return rows.map(mapClosure);
}
