import { all, first, run, tx, BusinessError, SqlHandle } from '../db/client';
import { Consultation, NewConsultation } from '../models/consultation';
import { refreshWeight } from './patientService';
import * as factureService from './factureService';
import { CAT_CONSULT } from './tresorerieService';

interface ConsultationRow {
  id: number;
  patient_id: number;
  date_heure: string;
  motif: string | null;
  symptomes: string | null;
  examen_clinique: string | null;
  temperature: number | null;
  tension: string | null;
  pouls: number | null;
  spo2: number | null;
  glycemie: number | null;
  poids: number | null;
  taille: number | null;
  diagnostic: string | null;
  actes: string | null;
  notes: string | null;
  honoraires: number;
  date_suivi: string | null;
  mode_paiement: string;
  patient_nom: string;
}

const SELECT = `SELECT k.*, p.nom || CASE WHEN p.prenom IS NULL OR p.prenom = '' THEN '' ELSE ' ' || p.prenom END AS patient_nom
  FROM consultations k JOIN patients p ON p.id = k.patient_id `;

function mapRow(r: ConsultationRow): Consultation {
  return {
    id: r.id,
    patientId: r.patient_id,
    dateHeure: r.date_heure,
    motif: r.motif,
    symptomes: r.symptomes,
    examenClinique: r.examen_clinique,
    temperature: r.temperature,
    tension: r.tension,
    pouls: r.pouls,
    spo2: r.spo2,
    glycemie: r.glycemie,
    poids: r.poids,
    taille: r.taille,
    diagnostic: r.diagnostic,
    actes: r.actes,
    notes: r.notes,
    honoraires: r.honoraires,
    dateSuivi: r.date_suivi,
    modePaiement: r.mode_paiement,
    patientNom: r.patient_nom,
  };
}

export async function getConsultation(id: number): Promise<Consultation | null> {
  const row = await first<ConsultationRow>(SELECT + 'WHERE k.id = ?', [id]);
  return row ? mapRow(row) : null;
}

/** Consultations for one patient, most recent first. */
export async function listForPatient(patientId: number): Promise<Consultation[]> {
  const rows = await all<ConsultationRow>(SELECT + 'WHERE k.patient_id = ? ORDER BY k.date_heure DESC, k.id DESC', [patientId]);
  return rows.map(mapRow);
}

/** All consultations, newest first, optionally matching a patient-name search. */
export async function listAll(search: string, limit = 100): Promise<Consultation[]> {
  let sql = SELECT + 'WHERE 1=1';
  const args: (string | number)[] = [];
  if (search && search.trim()) {
    sql += " AND (p.nom LIKE ? ESCAPE '\\' OR p.prenom LIKE ? ESCAPE '\\' OR k.motif LIKE ? ESCAPE '\\')";
    const like = '%' + search.trim().replace(/[%_\\]/g, '\\$&') + '%';
    args.push(like, like, like);
  }
  sql += ' ORDER BY k.date_heure DESC, k.id DESC LIMIT ?';
  args.push(limit);
  const rows = await all<ConsultationRow>(sql, args);
  return rows.map(mapRow);
}

function validate(k: NewConsultation) {
  if (!k.dateHeure) throw new BusinessError('La date de la consultation est obligatoire.');
  if (k.honoraires < 0) throw new BusinessError('Les honoraires ne peuvent pas être négatifs.');
  if (k.poids != null && k.poids <= 0) throw new BusinessError('Le poids doit être positif.');
}

/** Creates or updates a consultation, its weight-history point, and its bill (one transaction). */
export async function saveConsultation(k: NewConsultation): Promise<number> {
  validate(k);
  return tx(async (h) => {
    let id = k.id ?? 0;
    let oldPatientId: number | null = null;
    if (!id) {
      const res = await h.run(
        `INSERT INTO consultations(patient_id, date_heure, motif, symptomes, examen_clinique, temperature, tension, pouls, spo2,
            glycemie, poids, taille, diagnostic, actes, notes, honoraires, date_suivi, mode_paiement)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          k.patientId,
          k.dateHeure,
          k.motif,
          k.symptomes,
          k.examenClinique,
          k.temperature,
          k.tension,
          k.pouls,
          k.spo2,
          k.glycemie,
          k.poids,
          k.taille,
          k.diagnostic,
          k.actes,
          k.notes,
          k.honoraires,
          k.dateSuivi,
          k.modePaiement || 'espèces',
        ],
      );
      id = res.lastInsertRowId;
    } else {
      const prev = await h.first<{ patient_id: number }>('SELECT patient_id FROM consultations WHERE id = ?', [id]);
      oldPatientId = prev?.patient_id ?? null;
      await h.run(
        `UPDATE consultations SET patient_id=?, date_heure=?, motif=?, symptomes=?, examen_clinique=?, temperature=?, tension=?,
            pouls=?, spo2=?, glycemie=?, poids=?, taille=?, diagnostic=?, actes=?, notes=?, honoraires=?, date_suivi=?, mode_paiement=?
         WHERE id=?`,
        [
          k.patientId,
          k.dateHeure,
          k.motif,
          k.symptomes,
          k.examenClinique,
          k.temperature,
          k.tension,
          k.pouls,
          k.spo2,
          k.glycemie,
          k.poids,
          k.taille,
          k.diagnostic,
          k.actes,
          k.notes,
          k.honoraires,
          k.dateSuivi,
          k.modePaiement || 'espèces',
          id,
        ],
      );
    }

    // weight history point tied to this consultation
    await h.run('DELETE FROM poids_historique WHERE consultation_id = ?', [id]);
    if (k.poids != null) {
      await h.run('INSERT INTO poids_historique(patient_id, date, poids, consultation_id) VALUES (?,?,?,?)', [
        k.patientId,
        k.dateHeure.slice(0, 10),
        k.poids,
        id,
      ]);
    }
    await refreshWeight(h, k.patientId);
    if (oldPatientId != null && oldPatientId !== k.patientId) await refreshWeight(h, oldPatientId);

    // billing: one line, the consultation fee
    const lines: factureService.BillLine[] =
      k.honoraires > 0 ? [{ description: 'Consultation — honoraires', quantite: 1, prixUnitaire: k.honoraires, categorie: CAT_CONSULT }] : [];
    await factureService.syncSource(h, 'consultation', id, k.dateHeure, k.patientId, lines, factureService.standardOptions(k.modePaiement), null);

    return id;
  });
}

/** Removes the consultation, its bill and ledger entries, and its weight-history point. */
export async function deleteConsultation(id: number): Promise<void> {
  await tx(async (h: SqlHandle) => {
    const row = await h.first<{ patient_id: number }>('SELECT patient_id FROM consultations WHERE id = ?', [id]);
    await factureService.deleteBySourceHandle(h, 'consultation', id);
    await h.run('DELETE FROM poids_historique WHERE consultation_id = ?', [id]);
    await h.run('DELETE FROM consultations WHERE id = ?', [id]);
    if (row) await refreshWeight(h, row.patient_id);
  });
}
