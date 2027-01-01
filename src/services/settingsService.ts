import { all, first, run } from '../db/client';

export async function getSetting(key: string, fallback = ''): Promise<string> {
  const row = await first<{ valeur: string | null }>('SELECT valeur FROM parametres WHERE cle = ?', [key]);
  return row?.valeur ?? fallback;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await run('INSERT INTO parametres(cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur', [
    key,
    value,
  ]);
}

export async function currency(): Promise<string> {
  return getSetting('currency', 'DZD');
}
