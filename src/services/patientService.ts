import { Directory, File, Paths } from 'expo-file-system';
import { all, first, run, tx, BusinessError, SqlHandle } from '../db/client';
import { NewPatient, Patient } from '../models/patient';

interface PatientRow {
  id: number;
  numero_dossier: string | null;
  nom: string;
  prenom: string | null;
  sexe: string | null;
  date_naissance: string | null;
  poids: number | null;
  telephone: string | null;
  telephone2: string | null;
  adresse: string | null;
  email: string | null;
  profession: string | null;
  groupe_sanguin: string | null;
  assurance: string | null;
  personne_contact: string | null;
  allergies: string | null;
  antecedents: string | null;
  photo_path: string | null;
  notes: string | null;
  archive: number;
  created_at: string;
}

function mapRow(r: PatientRow): Patient {
  return {
    id: r.id,
    numeroDossier: r.numero_dossier,
    nom: r.nom,
    prenom: r.prenom,
    sexe: r.sexe,
    dateNaissance: r.date_naissance,
    poids: r.poids,
    telephone: r.telephone,
    telephone2: r.telephone2,
    adresse: r.adresse,
    email: r.email,
    profession: r.profession,
    groupeSanguin: r.groupe_sanguin,
    assurance: r.assurance,
    personneContact: r.personne_contact,
    allergies: r.allergies,
    antecedents: r.antecedents,
    photoPath: r.photo_path,
    notes: r.notes,
    archive: r.archive !== 0,
    createdAt: r.created_at,
  };
}

const nowIso = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const todayIso = () => new Date().toISOString().slice(0, 10);
const nn = (s: string | null | undefined) => (s && s.trim() !== '' ? s : null);

/** Search matches name, first name, file number or phone numbers. Archived patients only when asked. */
export async function listPatients(search: string, includeArchived: boolean): Promise<Patient[]> {
  let sql = 'SELECT * FROM patients p WHERE 1=1';
  const args: (string | number)[] = [];
  if (!includeArchived) sql += ' AND p.archive = 0';
  if (search && search.trim()) {
    sql +=
      " AND (p.nom LIKE ? ESCAPE '\\' OR p.prenom LIKE ? ESCAPE '\\' OR p.numero_dossier LIKE ? ESCAPE '\\'" +
      " OR p.telephone LIKE ? ESCAPE '\\' OR p.telephone2 LIKE ? ESCAPE '\\'" +
      " OR (p.nom || ' ' || COALESCE(p.prenom,'')) LIKE ? ESCAPE '\\' OR (COALESCE(p.prenom,'') || ' ' || p.nom) LIKE ? ESCAPE '\\')";
    const like = '%' + search.trim().replace(/[%_\\]/g, '\\$&') + '%';
    for (let i = 0; i < 7; i++) args.push(like);
  }
  sql += ' ORDER BY p.nom COLLATE NOCASE, p.prenom COLLATE NOCASE';
  const rows = await all<PatientRow>(sql, args);
  return rows.map(mapRow);
}

export async function getPatient(id: number): Promise<Patient | null> {
  const row = await first<PatientRow>('SELECT * FROM patients WHERE id = ?', [id]);
  return row ? mapRow(row) : null;
}

export async function countPatients(): Promise<number> {
  const row = await first<{ n: number }>('SELECT COUNT(*) AS n FROM patients WHERE archive = 0');
  return row?.n ?? 0;
}

function validate(p: NewPatient) {
  if (!p.nom || !p.nom.trim()) throw new BusinessError('Le nom du patient est obligatoire.');
  if (p.poids != null && p.poids <= 0) throw new BusinessError('Le poids doit être positif.');
}

/** Creates or updates a patient. Records a weight-history point when the weight actually changed. */
export async function savePatient(p: NewPatient): Promise<number> {
  validate(p);
  return tx(async (h) => {
    const dossier = nn(p.numeroDossier);
    if (dossier) {
      const dup = await h.first<{ n: number }>('SELECT COUNT(*) AS n FROM patients WHERE numero_dossier = ? AND id <> ?', [
        dossier,
        p.id ?? 0,
      ]);
      if ((dup?.n ?? 0) > 0) throw new BusinessError('Ce numéro de dossier est déjà utilisé par un autre patient.');
    }
    let id = p.id ?? 0;
    let oldWeight: number | null = null;
    if (!id) {
      const res = await h.run(
        `INSERT INTO patients(numero_dossier, nom, prenom, sexe, date_naissance, poids, telephone, telephone2, adresse, email,
            profession, groupe_sanguin, assurance, personne_contact, allergies, antecedents, photo_path, notes, archive, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?)`,
        [
          dossier,
          p.nom.trim(),
          nn(p.prenom),
          nn(p.sexe),
          nn(p.dateNaissance),
          p.poids ?? null,
          nn(p.telephone),
          nn(p.telephone2),
          nn(p.adresse),
          nn(p.email),
          nn(p.profession),
          nn(p.groupeSanguin),
          nn(p.assurance),
          nn(p.personneContact),
          nn(p.allergies),
          nn(p.antecedents),
          nn(p.photoPath),
          nn(p.notes),
          nowIso(),
        ],
      );
      id = res.lastInsertRowId;
    } else {
      const prev = await h.first<{ poids: number | null }>('SELECT poids FROM patients WHERE id = ?', [id]);
      oldWeight = prev?.poids ?? null;
      await h.run(
        `UPDATE patients SET numero_dossier=?, nom=?, prenom=?, sexe=?, date_naissance=?, poids=?, telephone=?, telephone2=?,
            adresse=?, email=?, profession=?, groupe_sanguin=?, assurance=?, personne_contact=?, allergies=?, antecedents=?,
            photo_path=?, notes=? WHERE id=?`,
        [
          dossier,
          p.nom.trim(),
          nn(p.prenom),
          nn(p.sexe),
          nn(p.dateNaissance),
          p.poids ?? null,
          nn(p.telephone),
          nn(p.telephone2),
          nn(p.adresse),
          nn(p.email),
          nn(p.profession),
          nn(p.groupeSanguin),
          nn(p.assurance),
          nn(p.personneContact),
          nn(p.allergies),
          nn(p.antecedents),
          nn(p.photoPath),
          nn(p.notes),
          id,
        ],
      );
    }
    if (p.poids != null && (oldWeight == null || Math.abs(oldWeight - p.poids) > 1e-9)) {
      await h.run('INSERT INTO poids_historique(patient_id, date, poids, consultation_id) VALUES (?,?,?,NULL)', [
        id,
        todayIso(),
        p.poids,
      ]);
    }
    // The patient's "current weight" always reflects the latest history point (today's edit, or a
    // past consultation — whichever is more recent), the same way consultations maintain it, so
    // the two never fight over which value is authoritative.
    await refreshWeight(h, id);
    return id;
  });
}

/** Sets patients.poids to the most recent poids_historique point (or null if there isn't one). */
export async function refreshWeight(h: SqlHandle, patientId: number): Promise<void> {
  const row = await h.first<{ poids: number | null }>(
    'SELECT poids FROM poids_historique WHERE patient_id = ? ORDER BY date DESC, id DESC LIMIT 1',
    [patientId],
  );
  await h.run('UPDATE patients SET poids = ? WHERE id = ?', [row?.poids ?? null, patientId]);
}

async function hasHistoryWith(h: SqlHandle, patientId: number): Promise<boolean> {
  const row = await h.first<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM consultations WHERE patient_id=?) + (SELECT COUNT(*) FROM rendez_vous WHERE patient_id=?)
       + (SELECT COUNT(*) FROM plan_traitement WHERE patient_id=?) + (SELECT COUNT(*) FROM commandes_labo WHERE patient_id=?) AS n`,
    [patientId, patientId, patientId, patientId],
  );
  return (row?.n ?? 0) > 0;
}

/** True when the patient has at least one consultation, appointment, planned treatment or lab order. */
export async function hasHistory(patientId: number): Promise<boolean> {
  const row = await first<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM consultations WHERE patient_id=?) + (SELECT COUNT(*) FROM rendez_vous WHERE patient_id=?)
       + (SELECT COUNT(*) FROM plan_traitement WHERE patient_id=?) + (SELECT COUNT(*) FROM commandes_labo WHERE patient_id=?) AS n`,
    [patientId, patientId, patientId, patientId],
  );
  return (row?.n ?? 0) > 0;
}

/** Blocked when the patient has history: archive instead. */
export async function deletePatient(id: number): Promise<void> {
  await tx(async (h) => {
    if (await hasHistoryWith(h, id)) {
      throw new BusinessError('Impossible de supprimer un patient qui a un historique. Archivez-le au lieu de le supprimer.');
    }
    await h.run('DELETE FROM patients WHERE id = ?', [id]);
  });
}

export async function setArchived(id: number, archived: boolean): Promise<void> {
  await run('UPDATE patients SET archive = ? WHERE id = ?', [archived ? 1 : 0, id]);
}

export interface WeightPoint {
  date: string;
  poids: number;
}

export async function weightHistory(patientId: number): Promise<WeightPoint[]> {
  return all<WeightPoint>('SELECT date, poids FROM poids_historique WHERE patient_id = ? ORDER BY date, id', [patientId]);
}

// ----------------------------------------------------------------------- photo

function photosDir(): Directory {
  const dir = new Directory(Paths.document, 'photos');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

/** Copies a picked photo (its local `file://` uri) into app storage. Returns the stored relative path. */
export async function importPhoto(sourceUri: string): Promise<string> {
  try {
    const source = new File(sourceUri);
    const ext = source.extension || '.jpg';
    const dest = new File(photosDir(), `patient-${Date.now()}${ext}`);
    await source.copy(dest);
    return `photos/${dest.name}`;
  } catch (e: any) {
    throw new BusinessError('Impossible de copier la photo : ' + (e?.message ?? String(e)));
  }
}

/** Absolute `file://` uri for a patient's stored photo, or null if there isn't one / it's missing. */
export function photoUri(p: Pick<Patient, 'photoPath'> | null | undefined): string | null {
  if (!p?.photoPath) return null;
  const f = new File(Paths.document, p.photoPath);
  return f.exists ? f.uri : null;
}
