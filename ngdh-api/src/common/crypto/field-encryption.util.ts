import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

/**
 * Generic AES-256-GCM encryption for individual sensitive fields (TOTP
 * secrets today; usable for anything else that needs encryption at rest
 * beyond what disk/volume encryption already provides — defense in depth
 * against a database-only compromise).
 *
 * Output format: `<iv-base64>:<authTag-base64>:<ciphertext-base64>` — a
 * single string that's easy to store in one TEXT column.
 */
export function encryptField(plaintext: string, keyBase64: string): string {
  const key = Buffer.from(keyBase64, 'base64');
  if (key.length !== 32) throw new Error('APP_ENCRYPTION_KEY must decode to exactly 32 bytes (AES-256)');

  const iv = randomBytes(12); // 96-bit nonce, standard for GCM
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [iv.toString('base64'), authTag.toString('base64'), ciphertext.toString('base64')].join(':');
}

export function decryptField(payload: string, keyBase64: string): string {
  const key = Buffer.from(keyBase64, 'base64');
  const [ivB64, authTagB64, ciphertextB64] = payload.split(':');
  if (!ivB64 || !authTagB64 || !ciphertextB64) throw new Error('Malformed encrypted field payload');

  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(authTagB64, 'base64'));
  const plaintext = Buffer.concat([decipher.update(Buffer.from(ciphertextB64, 'base64')), decipher.final()]);
  return plaintext.toString('utf8');
}
