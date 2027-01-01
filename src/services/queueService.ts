import { all, first, run, BusinessError } from '../db/client';
import { QueueEntry, QUEUE_IN_PROGRESS } from '../models/queue';
import { between as rdvBetween } from './rendezVousService';
import { RendezVous } from '../models/rendezVous';

interface Row {
  id: number;
  patient_id: number;
  arrivee: string;
  motif: string | null;
  urgent: number;
  statut: string;
  rendez_vous_id: number | null;
  patient_nom: string;
  patient_phone: string | null;
}

const SELECT = `SELECT q.*, p.nom || CASE WHEN p.prenom IS NULL OR p.prenom = '' THEN '' ELSE ' ' || p.prenom END AS patient_nom,
    p.telephone AS patient_phone
  FROM file_attente q JOIN patients p ON p.id = q.patient_id `;

const today = () => new Date().toISOString().slice(0, 10);
const nowIso = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

function mapRow(r: Row): QueueEntry {
  return {
    id: r.id,
    patientId: r.patient_id,
    patientNom: r.patient_nom,
    patientPhone: r.patient_phone,
    arrivee: r.arrivee,
    motif: r.motif,
    urgent: r.urgent !== 0,
    statut: r.statut,
    rendezVousId: r.rendez_vous_id,
  };
}

/** Today's entries: in consultation first, then waiting (urgent first, then by arrival), then finished. */
export async function todayQueue(): Promise<QueueEntry[]> {
  const rows = await all<Row>(
    SELECT +
      `WHERE substr(q.arrivee,1,10) = ?
       ORDER BY CASE q.statut WHEN 'en consultation' THEN 0 WHEN 'en attente' THEN 1 ELSE 2 END, q.urgent DESC, q.arrivee, q.id`,
    [today()],
  );
  return rows.map(mapRow);
}

export async function waitingCount(): Promise<number> {
  const row = await first<{ n: number }>("SELECT COUNT(*) AS n FROM file_attente WHERE substr(arrivee,1,10) = ? AND statut = 'en attente'", [today()]);
  return row?.n ?? 0;
}

/** Checks a patient in — walk-in or arriving for an appointment. One open entry per patient per day. */
export async function checkIn(patientId: number, motif: string | null, urgent: boolean, rendezVousId: number | null): Promise<number> {
  if (!patientId || patientId <= 0) throw new BusinessError('Choisissez le patient.');
  const existing = await first<{ n: number }>(
    "SELECT COUNT(*) AS n FROM file_attente WHERE patient_id = ? AND substr(arrivee,1,10) = ? AND statut IN ('en attente','en consultation')",
    [patientId, today()],
  );
  if ((existing?.n ?? 0) > 0) throw new BusinessError("Ce patient est déjà dans la salle d'attente.");
  if (rendezVousId != null) {
    await run("UPDATE rendez_vous SET statut = 'planifié' WHERE id = ? AND statut = 'manqué'", [rendezVousId]);
  }
  const res = await run("INSERT INTO file_attente(patient_id, arrivee, motif, urgent, statut, rendez_vous_id) VALUES (?,?,?,?,'en attente',?)", [
    patientId,
    nowIso(),
    motif,
    urgent ? 1 : 0,
    rendezVousId,
  ]);
  return res.lastInsertRowId;
}

/** Only one patient is "in consultation" at a time — setting one finishes any other that was. */
export async function setQueueStatus(id: number, statut: string): Promise<void> {
  if (statut === QUEUE_IN_PROGRESS) {
    const others = await first<{ n: number }>(
      "SELECT COUNT(*) AS n FROM file_attente WHERE statut = 'en consultation' AND substr(arrivee,1,10) = ? AND id <> ?",
      [today(), id],
    );
    if ((others?.n ?? 0) > 0) {
      await run("UPDATE file_attente SET statut = 'terminé' WHERE statut = 'en consultation' AND substr(arrivee,1,10) = ? AND id <> ?", [today(), id]);
    }
  }
  await run('UPDATE file_attente SET statut = ? WHERE id = ?', [statut, id]);
}

export async function setUrgent(id: number, urgent: boolean): Promise<void> {
  await run('UPDATE file_attente SET urgent = ? WHERE id = ?', [urgent ? 1 : 0, id]);
}

export async function removeFromQueue(id: number): Promise<void> {
  await run('DELETE FROM file_attente WHERE id = ?', [id]);
}

/** Once a consultation is saved for a patient, they leave the queue. */
export async function finishForPatient(patientId: number): Promise<void> {
  await run(
    "UPDATE file_attente SET statut = 'terminé' WHERE patient_id = ? AND substr(arrivee,1,10) = ? AND statut IN ('en attente','en consultation')",
    [patientId, today()],
  );
}

/** Today's planned appointments whose patient hasn't been checked in yet. */
export async function appointmentsToCheckIn(): Promise<RendezVous[]> {
  const t = today();
  const day = await rdvBetween(t, t);
  const out: RendezVous[] = [];
  for (const r of day) {
    if (r.statut !== 'planifié') continue;
    const row = await first<{ n: number }>(
      'SELECT COUNT(*) AS n FROM file_attente WHERE rendez_vous_id = ? OR (patient_id = ? AND substr(arrivee,1,10) = ?)',
      [r.id, r.patientId, t],
    );
    if ((row?.n ?? 0) === 0) out.push(r);
  }
  return out;
}
