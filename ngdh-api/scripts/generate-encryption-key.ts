import { randomBytes } from 'crypto';

console.log('Add this to your .env:\n');
console.log('APP_ENCRYPTION_KEY="' + randomBytes(32).toString('base64') + '"');
