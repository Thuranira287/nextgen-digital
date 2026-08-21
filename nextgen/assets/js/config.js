//NextGen Digital Hub — API configuration
window.NGDH_CONFIG = {
  API_BASE_URL: (() => {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:4000/v1';
    }
    return 'https://api.nextgendigitalhub.org/v1'; // To be updated upon getting a domain
  })(),
};
