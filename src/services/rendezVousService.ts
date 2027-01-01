import { all, first, run, BusinessError } from '../db/client';
import { NewRendezVous, RendezVous, effectiveStatus, rdvEnd } from '../models/rendezVous';

interface Row {
  id: number;
  patient_id: number;
  date_heure: string;
  duree_min: number;
  motif: string | null;
  statut: string;
  notes: string | null;
  patient_nom: string;
  patient_phone: string | null;
}

const SELECT = `SELECT r.*, p.nom || CASE WHEN p.prenom IS NULL OR p.prenom = '' THEN '' ELSE ' ' || p.prenom END AS patient_nom,
    p.telephone AS patient_phone
  FROM rendez_vous r JOIN patients p ON p.id = r.patient_id `;

function mapRow(r: Row): RendezVous {
  return {
    id: r.id,
    patientId: r.patient_id,
    dateHeure: r.date_heure,
    dureeMin: r.duree_min,
    motif: r.motif,
    statut: r.statut,
    notes: r.notes,
    patientNom: r.patient_nom,
    patientPhone: r.patient_phone,
  };
}

export async function getRendezVous(id: number): Promise<RendezVous | null> {
  const row = await first<Row>(SELECT + 'WHERE r.id = ?', [id]);
  return row ? mapRow(row) : null;
}

/** Appointments between two ISO dates (inclusive). */
export async function between(from: string, to: string): Promise<RendezVous[]> {
  const rows = await all<Row>(SELECT + 'WHERE substr(r.date_heure,1,10) BETWEEN ? AND ? ORDER BY r.date_heure', [from, to]);
  return rows.map(mapRow);
}

export async function forPatient(patientId: number): Promise<RendezVous[]> {
  const rows = await all<Row>(SELECT + 'WHERE r.patient_id = ? ORDER BY r.date_heure DESC', [patientId]);
  return rows.map(mapRow);
}

/** Search by patient name/phone or reason; `statut` filters by the effective (time-aware) status. */
export async function search(text: string, statut: string | null): Promise<RendezVous[]> {
  let sql = SELECT + 'WHERE 1=1';
  const args: string[] = [];
  if (text && text.trim()) {
    sql += " AND (p.nom LIKE ? ESCAPE '\\' OR p.prenom LIKE ? ESCAPE '\\' OR r.motif LIKE ? ESCAPE '\\' OR p.telephone LIKE ? ESCAPE '\\')";
    const like = '%' + text.trim().replace(/[%_\\]/g, '\\$&') + '%';
    args.push(like, like, like, like);
  }
  sql += ' ORDER BY r.date_heure DESC';
  const rows = await all<Row>(sql, args);
  const list = rows.map(mapRow);
  if (!statut) return list;
  const now = new Date();
  return list.filter((r) => effectiveStatus(r, now) === statut);
}

function validate(r: NewRendezVous) {
  if (!r.patientId || r.patientId <= 0) throw new BusinessError('Choisissez le patient.');
  if (!r.dateHeure) throw new BusinessError("La date et l'heure sont obligatoires.");
  if (r.dureeMin <= 0) throw new BusinessError('La durée doit être positive.');
}

export async function saveRendezVous(r: NewRendezVous): Promise<number> {
  validate(r);
  if (!r.id) {
    const res = await run('INSERT INTO rendez_vous(patient_id, date_heure, duree_min, motif, statut, notes) VALUES (?,?,?,?,?,?)', [
      r.patientId,
      r.dateHeure,
      r.dureeMin,
      r.motif,
      r.statut || 'planifié',
      r.notes,
    ]);
    return res.lastInsertRowId;
  }
  await run('UPDATE rendez_vous SET patient_id=?, date_heure=?, duree_min=?, motif=?, statut=?, notes=? WHERE id=?', [
    r.patientId,
    r.dateHeure,
    r.dureeMin,
    r.motif,
    r.statut,
    r.notes,
    r.id,
  ]);
  return r.id;
}

export async function setStatus(id: number, statut: string): Promise<void> {
  await run('UPDATE rendez_vous SET statut = ? WHERE id = ?', [statut, id]);
}

export async function moveRendezVous(id: number, newStartIso: string): Promise<void> {
  await run('UPDATE rendez_vous SET date_heure = ? WHERE id = ?', [newStartIso, id]);
}

export async function deleteRendezVous(id: number): Promise<void> {
  await run('DELETE FROM rendez_vous WHERE id = ?', [id]);
}

/** Other active appointments overlapping a slot — a double-booking warning, not a hard block. */
export async function overlaps(dateHeure: string, dureeMin: number, excludeId: number): Promise<RendezVous[]> {
  const day = dateHeure.slice(0, 10);
  const candidate = { dateHeure, dureeMin };
  const start = new Date(dateHeure.replace(' ', 'T'));
  const end = rdvEnd(candidate);
  const dayList = await between(day, day);
  return dayList.filter((r) => {
    if (r.id === excludeId || r.statut === 'annulé') return false;
    const rStart = new Date(r.dateHeure.replace(' ', 'T'));
    const rEnd = rdvEnd(r);
    return rStart < end && rEnd > start;
  });
}
