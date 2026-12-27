# NextGen Digital Hub

Production-ready monorepo for the NextGen Digital Hub CBO platform.

## Projects

- `Nextgen-API/ngdh-api` - NestJS 10 API, Prisma ORM, PostgreSQL, GraphQL, JWT authentication, LMS, certificates, donations, and admin workflows.
- `Nextgen-web/nextgen` - Static, responsive public website and portal, with Python page generators.

## Requirements

- Node.js 22+
- Docker Desktop with Compose
- Python 3.12+

## Quick Start

### 1. Start infrastructure

```powershell
cd Nextgen-API/ngdh-api
docker compose up -d postgres redis
```

### 2. Configure the API

Copy `.env.example` to `.env`, then generate and configure the required secrets:

- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `APP_ENCRYPTION_KEY`
- `CERT_SIGNING_PRIVATE_KEY`
- `CERT_SIGNING_PUBLIC_KEY`

Generate the encryption key:

```powershell
node -e 'console.log(require("node:crypto").randomBytes(32).toString("base64"))'
```

Generate the Ed25519 certificate key pair:

```powershell
node -e 'const { generateKeyPairSync } = require("node:crypto"); const { privateKey, publicKey } = generateKeyPairSync("ed25519"); console.log("CERT_SIGNING_PRIVATE_KEY=" + JSON.stringify(privateKey.export({ type: "pkcs8", format: "pem" }).replace(/\n/g, "\\n"))); console.log("CERT_SIGNING_PUBLIC_KEY=" + JSON.stringify(publicKey.export({ type: "spki", format: "pem" }).replace(/\n/g, "\\n")))'
```

Set `CORS_ORIGINS=http://localhost:5500` for local website development.
Before seeding, set `SEED_ADMIN_EMAIL` and a unique
`SEED_ADMIN_PASSWORD` of at least 10 characters in `.env`. The seed script
creates or promotes that account, verifies its email, and synchronizes its
password with the configured value.

For Resend delivery, set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, and
`EMAIL_SENDER` to an address from a verified Resend domain in `.env` or
Render's environment settings. Alternatively set `EMAIL_PROVIDER=smtp` and
configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`,
and `SMTP_FROM`. Set `EMAIL_VERIFICATION_URL` to the login page URL ending
in `?verifyEmail=`. Without configured delivery credentials, the API logs
email instead of delivering it.

### 3. Install and migrate

```powershell
npm ci
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
npm run build
```

For a new development migration:

```powershell
npx prisma migrate dev --name init
```

### 4. Start the API

```powershell
npm run start:dev
```

The API runs at `http://localhost:4000/v1` when using Docker Compose.

### 5. Start the website

```powershell
cd ../../Nextgen-web/nextgen
python -m http.server 5500
```

Open `http://localhost:5500`.

## Production Deployment

### Deployed endpoints

- Website: <https://nextgendigitalhub.netlify.app>
- API base URL: <https://nextgen-digital.onrender.com/v1>

The website's production API URL is configured in `Nextgen-web/nextgen/assets/js/config.js`.
The frontend sends browser API traffic through the same-origin `/api` Netlify
proxy, allowing the refresh cookie to work when browsers block third-party
cookies. For the API service on Render, set `CORS_ORIGINS` to
`https://nextgendigitalhub.netlify.app`, `SITE_URL` to the website URL, and
`COOKIE_SECURE=true`. Leave `COOKIE_DOMAIN` unset and set
`REFRESH_COOKIE_PATH=/` so the proxied refresh cookie is sent to `/api` paths.
Set the OAuth callback URLs to the Render API origin
and the OAuth success redirect to
`https://nextgendigitalhub.netlify.app/portal-login.html`.

The API can be deployed with Docker:

```powershell
docker compose up --build -d
```

For the existing Render web service, set the Root Directory to
`Nextgen-API/ngdh-api`, Build Command to `npm run render:build`, and Start
Command to `npm run start:prod`. The build command explicitly installs
development dependencies, including the Nest CLI needed to compile the API.
The API project pins Node.js 22.

Before production deployment:

1. Replace every placeholder external credential.
2. Configure real CORS origins and HTTPS cookie settings.
3. Set secure, unique JWT, encryption, and certificate-signing keys.
4. Apply database migrations with `npm run prisma:deploy`.
5. Set the intended `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env`
   before seeding; the seed command synchronizes that account as a verified
   Super Admin.
6. Configure payment webhooks, SMTP, Cloudinary, OAuth, and WebAuthn values.
7. Deploy `Nextgen-web/nextgen` as a static site behind HTTPS.

Never commit `.env`, private signing keys, refresh secrets, or third-party credentials.

