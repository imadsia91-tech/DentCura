import { Linking } from 'react-native';
import { first, run } from '../db/client';
import { getSetting } from './settingsService';
import { formatMoney } from '../lib/money';
import { upcomingFollowUps } from './dashboardService';
import { between as rdvBetween } from './rendezVousService';

/** Digits with country code (e.g. 213555123456), or null when the text doesn't look like a phone number. */
export function normalizePhone(raw: string | null | undefined, countryCode: string): string | null {
  if (!raw) return null;
  let s = raw.trim().replace(/[\s.\-()/]/g, '');
  if (s.startsWith('+')) s = s.slice(1);
  else if (s.startsWith('00')) s = s.slice(2);
  else if (s.startsWith('0')) s = countryCode + s.slice(1);
  else if (s.length === 9) s = countryCode + s;
  return /^\d{8,15}$/.test(s) ? s : null;
}

function frDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function renderTemplate(template: string, values: Record<string, string>): string {
  let out = template ?? '';
  for (const [k, v] of Object.entries(values)) out = out.split(`{${k}}`).join(v ?? '');
  return out.replace(/\s+\./g, '.').trim();
}

export async function debtMessage(patientName: string, amountCentimes: number): Promise<string> {
  const template = await getSetting('msg_dette', '');
  const clinicName = await getSetting('clinic_name', '');
  const clinicPhone = await getSetting('clinic_phone', '');
  return renderTemplate(template, {
    patient: patientName,
    montant: formatMoney(amountCentimes),
    clinique: clinicName,
    telephone_clinique: clinicPhone,
  });
}

export interface Outgoing {
  key: string;
  kind: 'suivi' | 'rdv';
  due: string;
  time: string | null;
  patientId: number;
  patientNom: string;
  phone: string | null;
  message: string;
  sent: boolean;
}

export async function isSent(key: string): Promise<boolean> {
  const row = await first<{ n: number }>('SELECT COUNT(*) AS n FROM rappels_envoyes WHERE cle = ?', [key]);
  return (row?.n ?? 0) > 0;
}

export async function markSent(key: string, canal: string): Promise<void> {
  await run('INSERT OR IGNORE INTO rappels_envoyes(cle, canal, date_envoi) VALUES (?,?,?)', [
    key,
    canal,
    new Date().toISOString().slice(0, 19).replace('T', ' '),
  ]);
}

export async function unmarkSent(key: string): Promise<void> {
  await run('DELETE FROM rappels_envoyes WHERE cle = ?', [key]);
}

/** Messages to send: due follow-ups and appointments in the next `rdvDays` days, sorted by date. */
export async function outgoing(rdvDays: number): Promise<Outgoing[]> {
  const clinicName = await getSetting('clinic_name', '');
  const clinicPhone = await getSetting('clinic_phone', '');
  const countryCode = await getSetting('country_code', '213');
  const suiviTemplate = await getSetting('msg_suivi', '');
  const rdvTemplate = await getSetting('msg_rdv', '');

  const out: Outgoing[] = [];

  for (const f of await upcomingFollowUps()) {
    const key = `suivi:${f.patientId}:${f.due}`;
    out.push({
      key,
      kind: 'suivi',
      due: f.due,
      time: null,
      patientId: f.patientId,
      patientNom: f.patientNom,
      phone: normalizePhone(f.patientPhone, countryCode),
      message: renderTemplate(suiviTemplate, { patient: f.patientNom, date: frDate(f.due), heure: '', clinique: clinicName, telephone_clinique: clinicPhone }),
      sent: await isSent(key),
    });
  }

  const today = new Date().toISOString().slice(0, 10);
  const until = new Date(Date.now() + rdvDays * 86_400_000).toISOString().slice(0, 10);
  const now = new Date();
  for (const r of await rdvBetween(today, until)) {
    if (r.statut !== 'planifié') continue;
    const start = new Date(r.dateHeure.replace(' ', 'T'));
    if (start < now) continue;
    const key = `rdv:${r.id}:${r.dateHeure}`;
    out.push({
      key,
      kind: 'rdv',
      due: r.dateHeure.slice(0, 10),
      time: r.dateHeure.slice(11, 16),
      patientId: r.patientId,
      patientNom: r.patientNom,
      phone: normalizePhone(r.patientPhone, countryCode),
      message: renderTemplate(rdvTemplate, {
        patient: r.patientNom,
        date: frDate(r.dateHeure.slice(0, 10)),
        heure: r.dateHeure.slice(11, 16),
        clinique: clinicName,
        telephone_clinique: clinicPhone,
      }),
      sent: await isSent(key),
    });
  }

  out.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.patientNom.localeCompare(b.patientNom)));
  return out;
}

/**
 * Opens WhatsApp with the message pre-filled (the native app, not a browser link) so the person
 * only has to press send. Falls back to the wa.me web link if WhatsApp isn't installed.
 */
export async function openWhatsApp(phone: string, message: string): Promise<boolean> {
  const text = encodeURIComponent(message);
  const native = `whatsapp://send?phone=${phone}&text=${text}`;
  const web = `https://wa.me/${phone}?text=${text}`;
  try {
    const canOpenNative = await Linking.canOpenURL(native);
    await Linking.openURL(canOpenNative ? native : web);
    return true;
  } catch {
    return false;
  }
}
