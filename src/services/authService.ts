import { all, first, run, BusinessError } from '../db/client';
import { getSetting, setSetting } from './settingsService';
import { newSaltB64, pbkdf2, randomBytes, secureEquals, toHex, verifyEd25519 } from '../lib/crypto';
import { DENTCURA_PUBLIC_KEY_RAW_B64, PRODUCT_ID } from '../licensing/publicKey';

export type LoginResult = 'INVALID' | 'SUCCESS' | 'MUST_SET_CREDENTIALS' | 'LOCKED';

const DEFAULT_USER = 'admin';
const DEFAULT_PASSWORD = 'admin123';
const MIN_PASSWORD = 6;

let currentUser: string | null = null;
let failures = 0;
let lockedUntil = 0;

export function getCurrentUser(): string | null {
  return currentUser;
}

export function logout(): void {
  currentUser = null;
}

export async function isFirstRun(): Promise<boolean> {
  const row = await first<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE password_hash IS NOT NULL AND password_hash <> ''");
  return (row?.n ?? 0) === 0;
}

/** Seconds left before another attempt is allowed, 0 when free. */
export function lockSeconds(): number {
  const ms = lockedUntil - Date.now();
  return ms <= 0 ? 0 : Math.ceil(ms / 1000);
}

export function resetThrottle(): void {
  failures = 0;
  lockedUntil = 0;
}

function fail(): LoginResult {
  failures++;
  if (failures >= 3) lockedUntil = Date.now() + Math.min(30, (failures - 2) * 3) * 1000;
  return 'INVALID';
}

export async function login(username: string, password: string): Promise<LoginResult> {
  if (lockSeconds() > 0) return 'LOCKED';
  if (!username || !password || !username.trim()) return fail();

  if (await isFirstRun()) {
    if (username.trim() === DEFAULT_USER && password === DEFAULT_PASSWORD) {
      resetThrottle();
      currentUser = DEFAULT_USER;
      return 'MUST_SET_CREDENTIALS';
    }
    return fail();
  }

  const row = await first<{ password_hash: string | null; salt: string | null; must_change: number }>(
    'SELECT password_hash, salt, must_change FROM users WHERE username = ?',
    [username.trim()],
  );
  if (!row || !row.password_hash || !row.salt || !(await verify(password, row.salt, row.password_hash))) return fail();
  resetThrottle();
  currentUser = username.trim();
  return row.must_change === 1 ? 'MUST_SET_CREDENTIALS' : 'SUCCESS';
}

export function validateNew(username: string, password: string): void {
  if (!username || username.trim().length < 3) throw new BusinessError("Le nom d'utilisateur doit avoir au moins 3 caractères.");
  if (!password || password.length < MIN_PASSWORD) throw new BusinessError(`Le mot de passe doit avoir au moins ${MIN_PASSWORD} caractères.`);
  if (password === DEFAULT_PASSWORD) throw new BusinessError('Choisissez un autre mot de passe que celui par défaut.');
}

/** Sets the one administrator account (replaces the default one). */
export async function setCredentials(username: string, password: string): Promise<void> {
  validateNew(username, password);
  const salt = await newSaltB64();
  const hash = await pbkdf2(password, salt);
  await run('DELETE FROM users');
  await run('INSERT INTO users(username, password_hash, salt, must_change) VALUES (?, ?, ?, 0)', [username.trim(), hash, salt]);
  currentUser = username.trim();
  resetThrottle();
}

export async function verifyCurrentPassword(candidate: string): Promise<boolean> {
  if (!currentUser || !candidate) return false;
  const row = await first<{ password_hash: string | null; salt: string | null }>(
    'SELECT password_hash, salt FROM users WHERE username = ?',
    [currentUser],
  );
  if (!row?.password_hash || !row.salt) return false;
  return verify(candidate, row.salt, row.password_hash);
}

export async function changeUsername(newName: string): Promise<void> {
  if (!newName || newName.trim().length < 3) throw new BusinessError("Le nom d'utilisateur doit avoir au moins 3 caractères.");
  const old = currentUser;
  await run('UPDATE users SET username = ? WHERE username = ?', [newName.trim(), old]);
  currentUser = newName.trim();
}

export async function changePassword(current: string, next: string): Promise<void> {
  if (!(await verifyCurrentPassword(current))) throw new BusinessError('Le mot de passe actuel est incorrect.');
  validateNew(currentUser ?? '', next);
  const salt = await newSaltB64();
  const hash = await pbkdf2(next, salt);
  const user = currentUser;
  await run('UPDATE users SET password_hash = ?, salt = ?, must_change = 0 WHERE username = ?', [hash, salt, user]);
}

// ---------------------------------------------------------------- developer-assisted reset (no USB)

/** Random id of this installation, created once. The code the client gives to the developer. */
export async function installId(): Promise<string> {
  let id = await getSetting('install_id', '');
  if (!id) {
    id = toHex(await randomBytes(6)).toUpperCase();
    await setSetting('install_id', id);
  }
  return id;
}

/** The client sends this code to the developer, who answers with a signed RESET.DAT file. No USB key involved. */
export async function resetRequestCode(): Promise<string> {
  return installId();
}

/** Checks the developer's RESET.DAT text (signed, this installation, not expired, single use) and sets new credentials. */
export async function resetWithFile(resetFileText: string, newUsername: string, newPassword: string): Promise<void> {
  validateNew(newUsername, newPassword);
  const resetId = verifyResetFile(resetFileText, await installId());
  const used = await getSetting('used_resets', '');
  const usedList = used ? used.split(',') : [];
  if (usedList.includes(resetId)) throw new BusinessError('Ce fichier de réinitialisation a déjà été utilisé.');
  await setSetting('used_resets', usedList.length ? used + ',' + resetId : resetId);
  await setCredentials(newUsername, newPassword);
  logout();
}

function verifyResetFile(text: string, expectedInstallId: string): string {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l, i, arr) => !(l.trim() === '' && i >= arr.length - 2)); // drop trailing blank line(s)
  if (lines.length !== 5) throw new BusinessError('Fichier de réinitialisation invalide, expiré ou destiné à un autre ordinateur.');
  const keys = ['productId=', 'installId=', 'expires=', 'resetId=', 'signature='];
  for (let i = 0; i < 5; i++) {
    if (!lines[i].startsWith(keys[i])) throw new BusinessError('Fichier de réinitialisation invalide, expiré ou destiné à un autre ordinateur.');
  }
  const val = (l: string) => l.slice(l.indexOf('=') + 1).trim();
  const productId = val(lines[0]);
  const installIdInFile = val(lines[1]);
  const expires = val(lines[2]);
  const resetId = val(lines[3]);
  const signature = val(lines[4]);

  if (productId !== PRODUCT_ID) throw new BusinessError('Fichier de réinitialisation invalide, expiré ou destiné à un autre ordinateur.');
  if (installIdInFile.toUpperCase() !== expectedInstallId.toUpperCase())
    throw new BusinessError('Fichier de réinitialisation invalide, expiré ou destiné à un autre ordinateur.');
  if (new Date(expires + 'T23:59:59') < new Date()) throw new BusinessError('Fichier de réinitialisation invalide, expiré ou destiné à un autre ordinateur.');

  const payload = lines.slice(0, 4).join('\n') + '\n';
  if (!verifyEd25519(payload, signature, DENTCURA_PUBLIC_KEY_RAW_B64)) {
    throw new BusinessError('Fichier de réinitialisation invalide, expiré ou destiné à un autre ordinateur.');
  }
  return resetId;
}

// ---------------------------------------------------------------- hashing

async function verify(password: string, saltB64: string, expected: string): Promise<boolean> {
  const hash = await pbkdf2(password, saltB64);
  return secureEquals(hash, expected);
}
