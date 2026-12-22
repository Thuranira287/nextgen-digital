import { createPrivateKey, createPublicKey, sign as cryptoSign, verify as cryptoVerify } from 'crypto';

/**
 * Certificates are signed with Ed25519 — fast, small signatures, and the
 * modern recommended choice over RSA for this kind of use case. The keypair
 * lives in environment variables (see .env.example), never in the database,
 * so a database compromise alone can't be used to forge new "validly
 * signed" certificates.
 *
 * Canonical payload: joining the fields that matter with a separator that
 * can't appear inside any of them (a pipe after JSON-stringifying each
 * field individually would be even stricter, but this is simple, readable,
 * and sufficient given every field is either a UUID, an ISO date, or a
 * short human name/title with no control characters permitted by the DTOs).
 */
export function buildCertificateSigningPayload(input: {
  verificationCode: string;
  userId: string;
  courseTitle: string;
  issuedAt: Date;
  signatoryName: string;
  signatoryTitle: string;
}): string {
  return [
    input.verificationCode,
    input.userId,
    input.courseTitle,
    input.issuedAt.toISOString(),
    input.signatoryName,
    input.signatoryTitle,
  ].join('|');
}

export function signCertificate(payload: string, privateKeyPem: string): string {
  const key = createPrivateKey(privateKeyPem);
  // For Ed25519, Node's sign() takes a null digest algorithm — the curve
  // handles hashing internally (Ed25519 is a "pure" EdDSA scheme).
  const signature = cryptoSign(null, Buffer.from(payload, 'utf8'), key);
  return signature.toString('base64');
}

export function verifyCertificateSignature(payload: string, signatureBase64: string, publicKeyPem: string): boolean {
  try {
    const key = createPublicKey(publicKeyPem);
    return cryptoVerify(null, Buffer.from(payload, 'utf8'), key, Buffer.from(signatureBase64, 'base64'));
  } catch {
    return false;
  }
}
