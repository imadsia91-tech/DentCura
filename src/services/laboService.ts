import { all, first, run, BusinessError } from '../db/client';
import { Labo, NewLabo, STATUTS_LABO } from '../models/labo';

interface Row {
  id: number;
  patient_id: number;
  patient_nom: string;
  dent: string | null;
  travail: string;
  laboratoire: string | null;
  statut: string;
  date_envoi: string | null;
  date_prevue: string | null;
  date_reception: string | null;
  date_pose: string | null;
  prix_labo: number;
  note: string | null;
}

const SELECT = `SELECT l.*, p.nom || CASE WHEN p.prenom IS NULL OR p.prenom = '' THEN '' ELSE ' ' || p.prenom END AS patient_nom
  FROM commandes_labo l JOIN patients p ON p.id = l.patient_id `;

const today = () => new Date().toISOString().slice(0, 10);

function mapRow(r: Row): Labo {
  return {
    id: r.id,
    patientId: r.patient_id,
    patientNom: r.patient_nom,
    dent: r.dent,
    travail: r.travail,
    laboratoire: r.laboratoire,
    statut: r.statut,
    dateEnvoi: r.date_envoi,
    datePrevue: r.date_prevue,
    dateReception: r.date_reception,
    datePose: r.date_pose,
    prixLabo: r.prix_labo,
    note: r.note,
  };
}

/** All lab orders, or only those with the given status, newest-sent-first; a patient id restricts to that patient. */
export async function listLabo(statut: string | null, patientId: number | null): Promise<Labo[]> {
  let sql = SELECT + 'WHERE 1=1 ';
  const args: (string | number)[] = [];
  if (statut) {
    sql += 'AND l.statut = ? ';
    args.push(statut);
  }
  if (patientId != null) {
    sql += 'AND l.patient_id = ? ';
    args.push(patientId);
  }
  sql += "ORDER BY CASE l.statut WHEN 'envoyé' THEN 0 WHEN 'à envoyer' THEN 1 WHEN 'reçu' THEN 2 ELSE 3 END, COALESCE(l.date_prevue, ''), l.id DESC";
  const rows = await all<Row>(sql, args);
  return rows.map(mapRow);
}

export async function getLabo(id: number): Promise<Labo | null> {
  const row = await first<Row>(SELECT + 'WHERE l.id = ?', [id]);
  return row ? mapRow(row) : null;
}

/** Saves a lab order. Dates follow the status when left empty, same as the desktop app. */
export async function saveLabo(l: NewLabo): Promise<number> {
  if (!l.travail || !l.travail.trim()) throw new BusinessError('Le type de travail est obligatoire.');
  if (l.prixLabo < 0) throw new BusinessError('Le prix du laboratoire ne peut pas être négatif.');
  if (!(STATUTS_LABO as readonly string[]).includes(l.statut)) throw new BusinessError('Statut inconnu : ' + l.statut);

  const t = today();
  const sent = l.statut !== 'à envoyer';
  const received = l.statut === 'reçu' || l.statut === 'posé';
  const envoi = sent && !l.dateEnvoi ? t : l.dateEnvoi;
  const reception = received && !l.dateReception ? t : l.dateReception;
  const pose = l.statut === 'posé' && !l.datePose ? t : l.datePose;

  if (!l.id) {
    const res = await run(
      `INSERT INTO commandes_labo(patient_id, dent, travail, laboratoire, statut, date_envoi, date_prevue, date_reception, date_pose, prix_labo, note)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [l.patientId, l.dent, l.travail.trim(), l.laboratoire, l.statut, envoi, l.datePrevue, reception, pose, l.prixLabo, l.note],
    );
    return res.lastInsertRowId;
  }
  await run(
    `UPDATE commandes_labo SET dent=?, travail=?, laboratoire=?, statut=?, date_envoi=?, date_prevue=?, date_reception=?, date_pose=?, prix_labo=?, note=?
     WHERE id=?`,
    [l.dent, l.travail.trim(), l.laboratoire, l.statut, envoi, l.datePrevue, reception, pose, l.prixLabo, l.note, l.id],
  );
  return l.id;
}

export async function setLaboStatus(id: number, statut: string): Promise<void> {
  const l = await getLabo(id);
  if (!l) throw new BusinessError('Commande introuvable.');
  await saveLabo({ ...l, statut });
}

export async function deleteLabo(id: number): Promise<void> {
  await run('DELETE FROM commandes_labo WHERE id = ?', [id]);
}
