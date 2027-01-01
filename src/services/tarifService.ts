import { all, first, run, BusinessError } from '../db/client';

export interface Tarif {
  id: number;
  nom: string;
  prix: number;
  actif: boolean;
}

export async function listTarifs(includeInactive: boolean): Promise<Tarif[]> {
  const sql = 'SELECT * FROM tarifs_actes' + (includeInactive ? '' : ' WHERE actif = 1') + ' ORDER BY nom COLLATE NOCASE';
  const rows = await all<{ id: number; nom: string; prix: number; actif: number }>(sql);
  return rows.map((r) => ({ id: r.id, nom: r.nom, prix: r.prix, actif: r.actif !== 0 }));
}

export async function priceOf(nom: string): Promise<number> {
  const row = await first<{ prix: number }>('SELECT prix FROM tarifs_actes WHERE nom = ? COLLATE NOCASE', [(nom ?? '').trim()]);
  return row?.prix ?? 0;
}

/** JS's toLowerCase() folds accented letters correctly, unlike SQLite's ASCII-only NOCASE, so the duplicate check is done here. */
export async function saveTarif(t: { id?: number; nom: string; prix: number; actif: boolean }): Promise<number> {
  const nom = (t.nom ?? '').trim();
  if (!nom) throw new BusinessError("Le nom de l'acte est obligatoire.");
  if (t.prix < 0) throw new BusinessError('Le prix ne peut pas être négatif.');
  const others = await all<{ nom: string }>('SELECT nom FROM tarifs_actes WHERE id <> ?', [t.id ?? 0]);
  if (others.some((o) => o.nom.trim().toLowerCase() === nom.toLowerCase())) {
    throw new BusinessError('Cet acte existe déjà dans la liste.');
  }
  if (!t.id) {
    const res = await run('INSERT INTO tarifs_actes(nom, prix, actif) VALUES (?,?,1)', [nom, t.prix]);
    return res.lastInsertRowId;
  }
  await run('UPDATE tarifs_actes SET nom = ?, prix = ?, actif = ? WHERE id = ?', [nom, t.prix, t.actif ? 1 : 0, t.id]);
  return t.id;
}

/** Old consultations keep the act names they were saved with, so deleting is safe. */
export async function deleteTarif(id: number): Promise<void> {
  await run('DELETE FROM tarifs_actes WHERE id = ?', [id]);
}
