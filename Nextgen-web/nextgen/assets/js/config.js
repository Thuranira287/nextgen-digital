/* NextGen Digital Hub — API configuration
   Change API_BASE_URL to match your deployment:
   - Local dev (backend running via `npm run start:dev` or docker compose): http://localhost:4000/v1
   - Production: https://api.nextgendigitalhub.org/v1 (placeholder — update once your API has a real domain)
*/
window.NGDH_CONFIG = {
  API_BASE_URL: (() => {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:4000/v1'; // Local development
    }
    return 'https://api.nextgendigitalhub.org/v1'; // placeholder — set to your real API domain
  })(),
};
