import { generateKeyPairSync } from 'crypto';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');

const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

console.log('Add these to your .env (keep the private key secret — never commit it):\n');
console.log('CERT_SIGNING_PRIVATE_KEY="' + privatePem.replace(/\n/g, '\\n') + '"');
console.log('CERT_SIGNING_PUBLIC_KEY="' + publicPem.replace(/\n/g, '\\n') + '"');
