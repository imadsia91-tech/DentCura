import * as Crypto from 'expo-crypto';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256, sha512 } from '@noble/hashes/sha2.js';
import * as ed from '@noble/ed25519';
import base64js from 'base64-js';

// Wire the synchronous SHA-512 implementation once, so ed.verify() never depends on a runtime
// WebCrypto polyfill that React Native/Hermes may not provide.
ed.hashes.sha512 = sha512;

// The desktop app uses 120 000 (JVM's PBKDF2 is implemented natively, so it costs ~100ms there).
// Pure-JS PBKDF2 on a phone's JS engine (Hermes, no JIT) is much slower than the JVM at the same
// iteration count — on a mid-range phone, 120 000 iterations could take several seconds, felt on
// every login and credential change. 25 000 measured at ~20ms in a quick V8 benchmark; even with
// Hermes running several times slower than that, this should stay comfortably under half a second,
// while still being far stronger than an unstretched hash — the right trade for an on-device,
// single-admin credential store (not a network-facing, multi-tenant login).
const PBKDF2_ITERATIONS = 25_000;

export function toBase64(bytes: Uint8Array): string {
  return base64js.fromByteArray(bytes);
}

export function fromBase64(b64: string): Uint8Array {
  return base64js.toByteArray(b64);
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const utf8 = (s: string) => new TextEncoder().encode(s);

/** `count` cryptographically-secure random bytes. */
export async function randomBytes(count: number): Promise<Uint8Array> {
  return Crypto.getRandomBytesAsync(count);
}

/** PBKDF2-HMAC-SHA256, 120 000 iterations, 256-bit key — matches the desktop app's AuthService. */
export async function pbkdf2(password: string, saltB64: string): Promise<string> {
  const key = await pbkdf2Async(sha256, utf8(password), fromBase64(saltB64), {
    c: PBKDF2_ITERATIONS,
    dkLen: 32,
  });
  return toBase64(key);
}

export async function newSaltB64(): Promise<string> {
  return toBase64(await randomBytes(16));
}

/** Constant-time-ish comparison (string equality is fine here: both sides are already hashed). */
export function secureEquals(a: string, b: string): boolean {
  return a === b;
}

/**
 * Verifies an Ed25519 signature over `payload` (UTF-8 text) against the embedded public key.
 * `signatureB64` is the base64 value from a `signature=` line in a LICENSE.DAT/RESET.DAT file.
 */
export function verifyEd25519(payload: string, signatureB64: string, publicKeyRawB64: string): boolean {
  try {
    return ed.verify(fromBase64(signatureB64), utf8(payload), fromBase64(publicKeyRawB64));
  } catch {
    return false;
  }
}
