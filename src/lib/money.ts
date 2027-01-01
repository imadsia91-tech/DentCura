import { currency } from '../services/settingsService';

/** Parses "1500", "1 500,50" or "1500.5" into centimes. Empty text gives 0. Throws on invalid input. */
export function parseMoney(text: string | null | undefined): number {
  if (!text) return 0;
  const s = text.replace(/\u00a0/g, '').replace(/ /g, '').replace(',', '.').trim();
  if (!s) return 0;
  const n = Number(s);
  if (Number.isNaN(n)) throw new Error('Montant invalide : ' + text);
  return Math.round(n * 100);
}

/** "1 500" or "1 500,50" (no currency), same grouping as the desktop app (narrow no-break space). */
export function formatMoney(centimes: number): string {
  const neg = centimes < 0;
  const abs = Math.abs(Math.round(centimes));
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const w = whole.toLocaleString('fr-FR').replace(/[\s\u00a0\u202f]/g, '\u00a0');
  const out = frac === 0 ? w : `${w},${String(frac).padStart(2, '0')}`;
  return neg ? '-' + out : out;
}

/** Formatted with the clinic's currency, e.g. "1 500 DZD". */
export async function formatMoneyWithCurrency(centimes: number): Promise<string> {
  return `${formatMoney(centimes)} ${await currency()}`;
}

/** Text suitable for an input field: "1500" or "1500,5". */
export function editMoney(centimes: number): string {
  if (centimes === 0) return '';
  const whole = Math.trunc(centimes / 100);
  const frac = Math.abs(centimes % 100);
  if (frac === 0) return String(whole);
  return `${whole},${frac % 10 === 0 ? String(frac / 10) : String(frac).padStart(2, '0')}`;
}
