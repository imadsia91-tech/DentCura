import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { all, first, run, BusinessError } from '../db/client';
import { Attachment, ATTACHMENT_TYPES } from '../models/attachment';
import { PickedFile } from '../lib/attachmentPicker';

const MAX_BYTES = 80 * 1024 * 1024; // 80 MB, same ceiling as the desktop app

interface AttachmentRow {
  id: number;
  patient_id: number;
  consultation_id: number | null;
  nom: string;
  fichier: string;
  type: string;
  date: string;
  note: string | null;
}

function mapRow(r: AttachmentRow): Attachment {
  return {
    id: r.id,
    patientId: r.patient_id,
    consultationId: r.consultation_id,
    nom: r.nom,
    fichier: r.fichier,
    type: r.type,
    date: r.date,
    note: r.note,
  };
}

function folder(patientId: number): Directory {
  const dir = new Directory(Paths.document, 'attachments', String(patientId));
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

const nowIso = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const safeName = (name: string) => name.replace(/[^\p{L}\p{N}._-]+/gu, '_');

/** Copies the picked file into the patient's attachment folder and records it. */
export async function addAttachment(
  patientId: number,
  consultationId: number | null,
  picked: PickedFile,
  type: string,
  note: string | null,
): Promise<number> {
  const resolvedType = (ATTACHMENT_TYPES as readonly string[]).includes(type) ? type : 'autre';
  let source: File;
  try {
    source = new File(picked.uri);
  } catch {
    throw new BusinessError('Fichier introuvable.');
  }
  if (!source.exists) throw new BusinessError('Fichier introuvable : ' + picked.uri);
  const size = source.size ?? 0;
  if (size > MAX_BYTES) throw new BusinessError('Fichier trop volumineux (80 Mo maximum).');

  const original = safeName(picked.name || source.name || 'fichier');
  const dest = new File(folder(patientId), `${Date.now()}-${original}`);
  try {
    await source.copy(dest);
  } catch (e: any) {
    throw new BusinessError("Impossible d'ajouter le fichier : " + (e?.message ?? String(e)));
  }
  const relative = `attachments/${patientId}/${dest.name}`;
  const res = await run(
    'INSERT INTO pieces_jointes(patient_id, consultation_id, nom, fichier, type, date, note) VALUES (?,?,?,?,?,?,?)',
    [patientId, consultationId, picked.name || original, relative, resolvedType, nowIso(), note?.trim() || null],
  );
  return res.lastInsertRowId;
}

export async function listAttachments(patientId: number): Promise<Attachment[]> {
  const rows = await all<AttachmentRow>(
    'SELECT * FROM pieces_jointes WHERE patient_id = ? ORDER BY date DESC, id DESC',
    [patientId],
  );
  return rows.map(mapRow);
}

/** Absolute `file://` uri for a stored attachment, or null if the file is missing. */
export function attachmentUri(a: Pick<Attachment, 'fichier'>): string | null {
  const f = new File(Paths.document, a.fichier);
  return f.exists ? f.uri : null;
}

/** Opens the file in whatever app the phone has for it (its own viewer, a PDF reader, ...). */
export async function openAttachment(a: Attachment): Promise<void> {
  const uri = attachmentUri(a);
  if (!uri) throw new BusinessError('Ce fichier est introuvable (peut-être supprimé en dehors de l\'application).');
  if (!(await Sharing.isAvailableAsync())) throw new BusinessError("L'ouverture de fichiers n'est pas disponible sur cet appareil.");
  await Sharing.shareAsync(uri);
}

export async function setAttachmentNote(id: number, type: string, note: string | null): Promise<void> {
  await run('UPDATE pieces_jointes SET type = ?, note = ? WHERE id = ?', [type, note?.trim() || null, id]);
}

export async function deleteAttachment(a: Attachment): Promise<void> {
  await run('DELETE FROM pieces_jointes WHERE id = ?', [a.id]);
  try {
    const f = new File(Paths.document, a.fichier);
    if (f.exists) f.delete();
  } catch {
    // the record is gone; a leftover file is harmless, same as the desktop app's own comment
  }
}
