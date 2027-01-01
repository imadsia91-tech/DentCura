import { all, first, run, tx, BusinessError, SqlHandle } from '../db/client';
import { Facture, FactureLigne, Paiement } from '../models/facture';
import { addAuto, deleteLedgerBySource, audit } from './tresorerieService';
import { getSetting } from './settingsService';

export interface BillLine {
  description: string;
  quantite: number;
  prixUnitaire: number;
  categorie: string;
}

export interface BillOptions {
  avecTva: boolean;
  encaisse: number | null; // null = the whole total
  mode: string;
}

export function standardOptions(mode: string | null): BillOptions {
  return { avecTva: false, encaisse: null, mode: mode ?? 'espèces' };
}

const lineTotal = (l: BillLine) => l.quantite * l.prixUnitaire;

interface FactureRow {
  id: number;
  numero: string;
  type: 'facture' | 'recu';
  date: string;
  patient_id: number | null;
  source_type: string | null;
  source_id: number | null;
  tva_taux: number;
  montant_base: number;
  montant_tva: number;
  montant_total: number;
  note: string | null;
  patient_nom: string;
  patient_phone: string | null;
  paye: number;
}

const PAID = '(SELECT COALESCE(SUM(x.montant),0) FROM paiements x WHERE x.facture_id = f.id)';
const SELECT = `SELECT f.*, COALESCE(p.nom || CASE WHEN p.prenom IS NULL OR p.prenom = '' THEN '' ELSE ' ' || p.prenom END, 'Patient de passage') AS patient_nom,
    p.telephone AS patient_phone, ${PAID} AS paye
  FROM factures f LEFT JOIN patients p ON p.id = f.patient_id `;

function mapRow(r: FactureRow): Omit<Facture, 'lignes' | 'paiements'> {
  return {
    id: r.id,
    numero: r.numero,
    type: r.type,
    date: r.date,
    patientId: r.patient_id,
    sourceType: r.source_type,
    sourceId: r.source_id,
    tvaTaux: r.tva_taux,
    montantBase: r.montant_base,
    montantTva: r.montant_tva,
    montantTotal: r.montant_total,
    note: r.note,
    patientNom: r.patient_nom,
    patientPhone: r.patient_phone,
    paye: r.paye,
  };
}

async function linesOf(h: SqlHandle, id: number): Promise<FactureLigne[]> {
  const rows = await h.all<{
    id: number;
    facture_id: number;
    description: string;
    quantite: number;
    prix_unitaire: number;
    total: number;
    categorie: string;
  }>('SELECT * FROM facture_lignes WHERE facture_id = ? ORDER BY id', [id]);
  return rows.map((r) => ({
    id: r.id,
    factureId: r.facture_id,
    description: r.description,
    quantite: r.quantite,
    prixUnitaire: r.prix_unitaire,
    total: r.total,
    categorie: r.categorie,
  }));
}

async function paymentsOf(h: SqlHandle, id: number): Promise<Paiement[]> {
  const rows = await h.all<{
    id: number;
    facture_id: number;
    date: string;
    montant: number;
    mode: string;
    note: string | null;
    automatique: number;
  }>('SELECT * FROM paiements WHERE facture_id = ? ORDER BY date, id', [id]);
  return rows.map((r) => ({
    id: r.id,
    factureId: r.facture_id,
    date: r.date,
    montant: r.montant,
    mode: r.mode,
    note: r.note,
    automatique: r.automatique !== 0,
  }));
}

export async function getFacture(id: number): Promise<Facture | null> {
  const row = await first<FactureRow>(SELECT + 'WHERE f.id = ?', [id]);
  if (!row) return null;
  const [lignes, paiements] = await Promise.all([
    linesOf({ all, first, run }, id),
    paymentsOf({ all, first, run }, id),
  ]);
  return { ...mapRow(row), lignes, paiements };
}

export async function billIdOfSource(sourceType: string, sourceId: number): Promise<number | null> {
  const row = await first<{ id: number }>('SELECT id FROM factures WHERE source_type = ? AND source_id = ?', [sourceType, sourceId]);
  return row?.id ?? null;
}

export interface FactureFilter {
  search?: string;
  from?: string;
  to?: string;
  patientId?: number;
  statut?: 'payée' | 'impayée' | 'partielle' | 'dette';
}

/** Bills, newest first — without their lines/payments (use getFacture for those). */
export async function listFactures(filter: FactureFilter): Promise<Omit<Facture, 'lignes' | 'paiements'>[]> {
  let sql = SELECT + 'WHERE 1=1';
  const args: (string | number)[] = [];
  if (filter.from) {
    sql += ' AND substr(f.date,1,10) >= ?';
    args.push(filter.from);
  }
  if (filter.to) {
    sql += ' AND substr(f.date,1,10) <= ?';
    args.push(filter.to);
  }
  if (filter.patientId != null) {
    sql += ' AND f.patient_id = ?';
    args.push(filter.patientId);
  }
  if (filter.statut === 'payée') sql += ` AND ${PAID} >= f.montant_total`;
  else if (filter.statut === 'impayée') sql += ` AND ${PAID} = 0`;
  else if (filter.statut === 'partielle') sql += ` AND ${PAID} > 0 AND ${PAID} < f.montant_total`;
  else if (filter.statut === 'dette') sql += ` AND ${PAID} < f.montant_total`;
  if (filter.search && filter.search.trim()) {
    sql += " AND (f.numero LIKE ? ESCAPE '\\' OR p.nom LIKE ? ESCAPE '\\' OR p.prenom LIKE ? ESCAPE '\\')";
    const like = '%' + filter.search.trim().replace(/[%_\\]/g, '\\$&') + '%';
    args.push(like, like, like);
  }
  sql += ' ORDER BY f.date DESC, f.id DESC LIMIT 1000';
  const rows = await all<FactureRow>(sql, args);
  return rows.map(mapRow);
}

export interface DebtRow {
  patientId: number;
  patientNom: string;
  patientPhone: string | null;
  count: number;
  oldest: string;
  due: number;
}

/** Patients who owe money, biggest debt first. */
export async function debts(): Promise<DebtRow[]> {
  const rows = await all<{ id: number; name: string; telephone: string | null; n: number; oldest: string; due: number }>(
    `SELECT p.id, p.nom || CASE WHEN p.prenom IS NULL OR p.prenom = '' THEN '' ELSE ' ' || p.prenom END AS name, p.telephone,
        COUNT(*) AS n, MIN(f.date) AS oldest, SUM(f.montant_total - ${PAID}) AS due
     FROM factures f JOIN patients p ON p.id = f.patient_id
     WHERE f.montant_total > ${PAID} GROUP BY p.id ORDER BY due DESC`,
  );
  return rows.map((r) => ({ patientId: r.id, patientNom: r.name, patientPhone: r.telephone, count: r.n, oldest: r.oldest, due: r.due }));
}

export async function unpaidOf(patientId: number): Promise<Omit<Facture, 'lignes' | 'paiements'>[]> {
  return listFactures({ patientId, statut: 'dette' });
}

export async function patientDebt(patientId: number): Promise<number> {
  const row = await first<{ s: number }>(
    `SELECT COALESCE(SUM(f.montant_total - ${PAID}), 0) AS s FROM factures f WHERE f.patient_id = ? AND f.montant_total > ${PAID}`,
    [patientId],
  );
  return row?.s ?? 0;
}

/** TVA on an amount before tax, rounded to the centime (half rounds up, same as the desktop app). */
export function tvaOf(base: number, rate: number): number {
  return Math.round((base * rate) / 100);
}

async function tvaRate(h: SqlHandle): Promise<number> {
  const row = await h.first<{ valeur: string }>("SELECT valeur FROM parametres WHERE cle = 'tva_taux'");
  const n = row?.valeur ? parseInt(row.valeur, 10) : 0;
  return Number.isNaN(n) ? 0 : n;
}

async function nextNumber(h: SqlHandle, type: 'facture' | 'recu', dateTime: string): Promise<string> {
  const prefix = (type === 'facture' ? 'F-' : 'R-') + dateTime.slice(0, 4) + '-';
  const row = await h.first<{ m: number }>(
    'SELECT COALESCE(MAX(CAST(substr(numero, ?) AS INTEGER)), 0) AS m FROM factures WHERE numero LIKE ?',
    [prefix.length + 1, prefix + '%'],
  );
  const next = (row?.m ?? 0) + 1;
  return prefix + String(next).padStart(4, '0');
}

async function insertLines(h: SqlHandle, billId: number, lines: BillLine[]): Promise<void> {
  for (const l of lines) {
    await h.run('INSERT INTO facture_lignes(facture_id, description, quantite, prix_unitaire, total, categorie) VALUES (?,?,?,?,?,?)', [
      billId,
      l.description,
      l.quantite,
      l.prixUnitaire,
      lineTotal(l),
      l.categorie,
    ]);
  }
}

/** Rewrites the ledger entries of a bill: one per payment and category, in proportion to what each category weighs. */
async function rebuildLedger(h: SqlHandle, billId: number): Promise<void> {
  await h.run('DELETE FROM transactions WHERE source_type = \'paiement\' AND source_id IN (SELECT id FROM paiements WHERE facture_id = ?)', [billId]);
  const row = await h.first<FactureRow>(SELECT + 'WHERE f.id = ?', [billId]);
  if (!row) return;
  const f = mapRow(row);
  const weightRows = await h.all<{ categorie: string; w: number }>(
    'SELECT categorie, SUM(total) AS w FROM facture_lignes WHERE facture_id = ? GROUP BY categorie ORDER BY MIN(id)',
    [billId],
  );
  const weightSum = weightRows.reduce((s, r) => s + r.w, 0);
  if (weightSum <= 0) return;
  const payments = await paymentsOf(h, billId);
  for (const p of payments) {
    let left = p.montant;
    for (let i = 0; i < weightRows.length; i++) {
      const w = weightRows[i];
      const last = i === weightRows.length - 1;
      let share = last ? left : Math.round((p.montant * w.w) / weightSum);
      share = Math.min(share, left);
      left -= share;
      if (share > 0) {
        await addAuto(
          h,
          'revenu',
          'paiement',
          p.id,
          w.categorie,
          share,
          p.mode,
          f.patientId,
          f.numero + (f.patientId == null ? '' : ' — ' + f.patientNom),
          p.date,
        );
      }
    }
  }
}

async function createBill(
  h: SqlHandle,
  sourceType: string,
  sourceId: number,
  dateTime: string,
  patientId: number | null,
  lines: BillLine[],
  base: number,
  opt: BillOptions,
  note: string | null,
): Promise<number> {
  const rate = opt.avecTva ? await tvaRate(h) : 0;
  const tvaAmount = opt.avecTva ? tvaOf(base, rate) : 0;
  const total = base + tvaAmount;
  if (opt.encaisse != null && (opt.encaisse < 0 || opt.encaisse > total)) {
    throw new BusinessError(`Le montant encaissé doit être compris entre 0 et le total (${Math.floor(total / 100)}).`);
  }
  const pay = opt.encaisse ?? total;
  if (patientId == null && pay < total) {
    throw new BusinessError('Sans fiche patient, la totalité doit être encaissée : on ne peut pas enregistrer de dette.');
  }
  const type: 'facture' | 'recu' = opt.avecTva ? 'facture' : 'recu';
  const numero = await nextNumber(h, type, dateTime);
  const res = await h.run(
    `INSERT INTO factures(numero, type, date, patient_id, source_type, source_id, tva_taux, montant_base, montant_tva, montant_total, note)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [numero, type, dateTime, patientId, sourceType, sourceId, rate, base, tvaAmount, total, note],
  );
  const id = res.lastInsertRowId;
  await insertLines(h, id, lines);
  if (pay > 0) {
    await h.run('INSERT INTO paiements(facture_id, date, montant, mode, automatique) VALUES (?,?,?,?,?)', [
      id,
      dateTime,
      pay,
      opt.mode || 'espèces',
      opt.encaisse == null ? 1 : 0,
    ]);
  }
  await rebuildLedger(h, id);
  return id;
}

async function updateBill(h: SqlHandle, id: number, dateTime: string, patientId: number | null, lines: BillLine[], base: number, note: string | null): Promise<void> {
  const row = await h.first<{ tva_taux: number; montant_total: number }>('SELECT tva_taux, montant_total FROM factures WHERE id = ?', [id]);
  const rate = row?.tva_taux ?? 0;
  const oldTotal = row?.montant_total ?? 0;
  const tvaAmount = rate > 0 ? tvaOf(base, rate) : 0;
  const total = base + tvaAmount;
  await h.run('UPDATE factures SET date=?, patient_id=?, montant_base=?, montant_tva=?, montant_total=?, note=? WHERE id=?', [
    dateTime,
    patientId,
    base,
    tvaAmount,
    total,
    note,
    id,
  ]);
  await h.run('DELETE FROM facture_lignes WHERE facture_id = ?', [id]);
  await insertLines(h, id, lines);
  const pays = await paymentsOf(h, id);
  if (pays.length === 1 && pays[0].automatique && pays[0].montant === oldTotal) {
    await h.run('UPDATE paiements SET montant = ?, date = ? WHERE id = ?', [total, dateTime, pays[0].id]);
  }
  await rebuildLedger(h, id);
}

export async function deleteBillHandle(h: SqlHandle, billId: number): Promise<void> {
  const row = await h.first<FactureRow>(SELECT + 'WHERE f.id = ?', [billId]);
  if (!row) return;
  const f = mapRow(row);
  await h.run("DELETE FROM transactions WHERE source_type = 'paiement' AND source_id IN (SELECT id FROM paiements WHERE facture_id = ?)", [billId]);
  await h.run('DELETE FROM factures WHERE id = ?', [billId]);
  await audit(h, 'suppression', 'facture', `${f.numero} | total ${f.montantTotal} | payé ${f.paye} | ${f.date}`);
}

export async function deleteBySourceHandle(h: SqlHandle, sourceType: string, sourceId: number): Promise<void> {
  const row = await h.first<{ id: number }>('SELECT id FROM factures WHERE source_type = ? AND source_id = ?', [sourceType, sourceId]);
  if (row) await deleteBillHandle(h, row.id);
}

/**
 * Makes the bill of a source (a consultation, a treatment...) match its current content. An empty
 * total removes the bill. A new bill takes the payment described by `opt`; an existing one keeps
 * its payments (a single "paid in full" automatic payment follows the new total). Returns the
 * bill id, or 0 when there is nothing to bill. Must run inside the same transaction as the source.
 */
export async function syncSource(
  h: SqlHandle,
  sourceType: string,
  sourceId: number,
  dateTime: string,
  patientId: number | null,
  lines: BillLine[],
  opt: BillOptions,
  note: string | null,
): Promise<number> {
  const kept = lines.filter((l) => lineTotal(l) > 0);
  const base = kept.reduce((s, l) => s + lineTotal(l), 0);
  const existing = await h.first<{ id: number }>('SELECT id FROM factures WHERE source_type = ? AND source_id = ?', [sourceType, sourceId]);
  if (base <= 0) {
    if (existing) await deleteBillHandle(h, existing.id);
    return 0;
  }
  if (!existing) return createBill(h, sourceType, sourceId, dateTime, patientId, kept, base, opt, note);
  await updateBill(h, existing.id, dateTime, patientId, kept, base, note);
  return existing.id;
}

async function insertPayment(h: SqlHandle, billId: number, amount: number, mode: string, dateTime: string | null, note: string | null): Promise<number> {
  if (amount <= 0) throw new BusinessError('Le montant du paiement doit être supérieur à zéro.');
  const row = await h.first<FactureRow>(SELECT + 'WHERE f.id = ?', [billId]);
  if (!row) throw new BusinessError('Facture introuvable.');
  const f = mapRow(row);
  const left = f.montantTotal - f.paye;
  if (amount > left) throw new BusinessError(`Ce paiement dépasse ce qui reste à payer sur ${f.numero} (${Math.floor(left / 100)}).`);
  const when = dateTime ?? new Date().toISOString().slice(0, 19).replace('T', ' ');
  const res = await h.run('INSERT INTO paiements(facture_id, date, montant, mode, note, automatique) VALUES (?,?,?,?,?,0)', [
    billId,
    when,
    amount,
    mode || 'espèces',
    note,
  ]);
  await rebuildLedger(h, billId);
  return res.lastInsertRowId;
}

export async function addPayment(billId: number, amount: number, mode: string, dateTime: string | null, note: string | null): Promise<number> {
  return tx((h) => insertPayment(h, billId, amount, mode, dateTime, note));
}

export async function deletePayment(paymentId: number): Promise<void> {
  await tx(async (h) => {
    const p = await h.first<{ id: number; facture_id: number; montant: number; date: string; mode: string }>(
      'SELECT * FROM paiements WHERE id = ?',
      [paymentId],
    );
    if (!p) return;
    const num = await h.first<{ numero: string }>('SELECT numero FROM factures WHERE id = ?', [p.facture_id]);
    await h.run("DELETE FROM transactions WHERE source_type = 'paiement' AND source_id = ?", [paymentId]);
    await h.run('DELETE FROM paiements WHERE id = ?', [paymentId]);
    await audit(h, 'suppression', 'paiement', `${num?.numero ?? '?'} | ${p.montant} | ${p.date} | ${p.mode}`);
    await rebuildLedger(h, p.facture_id);
  });
}

/** The patient pays part of their debt: the money goes to their oldest bills first. Returns the number of bills touched. */
export async function payPatient(patientId: number, amount: number, mode: string, note: string | null): Promise<number> {
  if (amount <= 0) throw new BusinessError('Le montant doit être supérieur à zéro.');
  return tx(async (h) => {
    const rows = await h.all<FactureRow>(SELECT + `WHERE f.patient_id = ? AND f.montant_total > ${PAID} ORDER BY f.date, f.id`, [patientId]);
    const bills = rows.map(mapRow);
    const debt = bills.reduce((s, f) => s + (f.montantTotal - f.paye), 0);
    if (amount > debt) throw new BusinessError(`Ce patient ne doit que ${Math.floor(debt / 100)} : le paiement est trop élevé.`);
    let left = amount;
    let touched = 0;
    for (const f of bills) {
      if (left === 0) break;
      const part = Math.min(left, f.montantTotal - f.paye);
      await insertPayment(h, f.id, part, mode, null, note);
      left -= part;
      touched++;
    }
    return touched;
  });
}
