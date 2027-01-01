import { all, first } from '../db/client';
import { getSetting } from './settingsService';

const iso = (d: Date) => d.toISOString().slice(0, 10);
const today = () => iso(new Date());

function monthRange(d: Date): [string, string] {
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return [iso(first), iso(last)];
}

export async function patientCount(): Promise<number> {
  const row = await first<{ n: number }>('SELECT COUNT(*) AS n FROM patients WHERE archive = 0');
  return row?.n ?? 0;
}

export async function consultationsToday(): Promise<number> {
  const row = await first<{ n: number }>('SELECT COUNT(*) AS n FROM consultations WHERE substr(date_heure,1,10) = ?', [today()]);
  return row?.n ?? 0;
}

export async function waitingCount(): Promise<number> {
  const row = await first<{ n: number }>(
    "SELECT COUNT(*) AS n FROM file_attente WHERE substr(arrivee,1,10) = ? AND statut = 'en attente'",
    [today()],
  );
  return row?.n ?? 0;
}

export interface MoneySummary {
  revenus: number;
  depenses: number;
  net: number;
}

/** Sum of transactions between two ISO dates (inclusive), in centimes. */
export async function moneySummary(from: string, to: string): Promise<MoneySummary> {
  const rev = await first<{ s: number }>("SELECT COALESCE(SUM(montant),0) AS s FROM transactions WHERE type='revenu' AND substr(date,1,10) BETWEEN ? AND ?", [from, to]);
  const dep = await first<{ s: number }>("SELECT COALESCE(SUM(montant),0) AS s FROM transactions WHERE type='depense' AND substr(date,1,10) BETWEEN ? AND ?", [from, to]);
  const revenus = rev?.s ?? 0;
  const depenses = dep?.s ?? 0;
  return { revenus, depenses, net: revenus - depenses };
}

export async function todaySummary(): Promise<MoneySummary> {
  return moneySummary(today(), today());
}

export async function monthSummary(): Promise<MoneySummary> {
  const [from, to] = monthRange(new Date());
  return moneySummary(from, to);
}

/** Total unpaid amount across all invoices/receipts, in centimes — same definition as the desktop app. */
export async function totalDebt(): Promise<number> {
  const row = await first<{ s: number }>(
    `SELECT COALESCE(SUM(f.montant_total - (SELECT COALESCE(SUM(p.montant),0) FROM paiements p WHERE p.facture_id = f.id)), 0) AS s
     FROM factures f
     WHERE f.montant_total > (SELECT COALESCE(SUM(p.montant),0) FROM paiements p WHERE p.facture_id = f.id)`,
  );
  return row?.s ?? 0;
}

export async function pendingSoinsCount(): Promise<number> {
  const row = await first<{ n: number }>("SELECT COUNT(*) AS n FROM plan_traitement WHERE statut IN ('prévu','en cours')");
  return row?.n ?? 0;
}

export async function pendingSoinsTotal(): Promise<number> {
  const row = await first<{ s: number }>("SELECT COALESCE(SUM(prix),0) AS s FROM plan_traitement WHERE statut IN ('prévu','en cours')");
  return row?.s ?? 0;
}

export async function openLaboCount(): Promise<number> {
  const row = await first<{ n: number }>("SELECT COUNT(*) AS n FROM commandes_labo WHERE statut IN ('envoyé','reçu')");
  return row?.n ?? 0;
}

export async function lateLaboCount(): Promise<number> {
  const row = await first<{ n: number }>(
    "SELECT COUNT(*) AS n FROM commandes_labo WHERE statut = 'envoyé' AND date_prevue IS NOT NULL AND date_prevue < ?",
    [today()],
  );
  return row?.n ?? 0;
}

export interface AgendaAppointment {
  id: number;
  dateHeure: string;
  patientId: number;
  patientNom: string;
  motif: string | null;
  statut: string;
}

/** Appointments whose date falls between two ISO dates (inclusive). */
export async function appointmentsBetween(from: string, to: string): Promise<AgendaAppointment[]> {
  return all<AgendaAppointment>(
    `SELECT r.id, r.date_heure AS dateHeure, r.patient_id AS patientId,
            p.nom || CASE WHEN p.prenom IS NULL OR p.prenom = '' THEN '' ELSE ' ' || p.prenom END AS patientNom,
            r.motif, r.statut
     FROM rendez_vous r JOIN patients p ON p.id = r.patient_id
     WHERE substr(r.date_heure,1,10) BETWEEN ? AND ?
     ORDER BY r.date_heure`,
    [from, to],
  );
}

export interface FollowUp {
  consultationId: number;
  due: string;
  patientId: number;
  patientNom: string;
  patientPhone: string | null;
  label: string;
  overdue: boolean;
}

/**
 * Follow-up visits that are due: a consultation's `date_suivi` with no later consultation for the
 * same patient yet. Same definition as the desktop app's RappelService.
 */
async function followUps(from: string | null, to: string | null): Promise<FollowUp[]> {
  let sql = `SELECT k.id AS consultationId, k.patient_id AS patientId, k.date_suivi AS due, k.motif,
                    p.nom || CASE WHEN p.prenom IS NULL OR p.prenom = '' THEN '' ELSE ' ' || p.prenom END AS patientNom,
                    p.telephone AS patientPhone
             FROM consultations k JOIN patients p ON p.id = k.patient_id
             WHERE p.archive = 0 AND k.date_suivi IS NOT NULL
               AND NOT EXISTS (
                 SELECT 1 FROM consultations k2 WHERE k2.patient_id = k.patient_id
                   AND (k2.date_heure > k.date_heure OR (k2.date_heure = k.date_heure AND k2.id > k.id))
               )`;
  const args: string[] = [];
  if (from) {
    sql += ' AND k.date_suivi >= ?';
    args.push(from);
  }
  if (to) {
    sql += ' AND k.date_suivi <= ?';
    args.push(to);
  }
  const rows = await all<{
    consultationId: number;
    patientId: number;
    due: string;
    motif: string | null;
    patientNom: string;
    patientPhone: string | null;
  }>(sql, args);
  const t = today();
  return rows
    .map((r) => ({
      consultationId: r.consultationId,
      due: r.due,
      patientId: r.patientId,
      patientNom: r.patientNom,
      patientPhone: r.patientPhone,
      label: 'Suivi' + (r.motif && r.motif.trim() ? ' : ' + r.motif : ''),
      overdue: r.due < t,
    }))
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.patientNom.localeCompare(b.patientNom)));
}

/** Overdue follow-ups, plus those due inside the reminder window set in Paramètres. */
export async function upcomingFollowUps(): Promise<FollowUp[]> {
  const days = Number(await getSetting('rappel_suivi_jours', '7')) || 7;
  const to = iso(new Date(Date.now() + days * 86_400_000));
  return followUps(null, to);
}

/** Follow-ups due inside a date range, for the week agenda (overdue ones aren't repeated there). */
export async function followUpsInRange(from: string, to: string): Promise<FollowUp[]> {
  return followUps(from, to);
}
