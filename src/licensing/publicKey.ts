/**
 * Same Ed25519 key as the desktop app's src/main/resources/licensing/public-key.txt, so a RESET.DAT
 * produced by reset-tool/ResetKeyTool.java (DentCura free edition) works here unchanged.
 *
 * public-key.txt holds the key wrapped in an X.509 SubjectPublicKeyInfo DER structure (Java's
 * X509EncodedKeySpec format): 12 bytes of fixed ASN.1 header + the 32 raw Ed25519 key bytes.
 * This is just the last 32 bytes, re-encoded as base64, so the app can hand it straight to
 * @noble/ed25519's verify() without parsing any ASN.1 on-device.
 */
export const DENTCURA_PUBLIC_KEY_RAW_B64 = '4VUwGQmIPWTUwUYlougGOI21fV5OGscZPqJ2PXv/Gok=';

export const PRODUCT_ID = 'DENTCURA';
