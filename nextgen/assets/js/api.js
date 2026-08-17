/* NextGen Digital Hub — API client
   Access tokens are kept in memory only (a module-scoped variable), never in
   localStorage/sessionStorage — this mirrors the backend's security design:
   the refresh token lives in an httpOnly cookie the browser handles
   automatically, so a page reload calls /auth/refresh silently rather than
   reading a token back out of storage an XSS bug could also read. */
(function () {
  'use strict';

  const BASE = window.NGDH_CONFIG.API_BASE_URL;
  let accessToken = null;

  async function request(path, { method = 'GET', body, auth = true, retry = true } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;

    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      credentials: 'include', // sends/receives the httpOnly refresh cookie
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (res.status === 401 && auth && retry) {
      // Access token likely expired — try one silent refresh, then retry once.
      const refreshed = await tryRefresh();
      if (refreshed) return request(path, { method, body, auth, retry: false });
    }

    let data = null;
    try {
      data = await res.json();
    } catch {
      /* no body */
    }

    if (!res.ok) {
      const message = (data && (data.message || data.error)) || `Request failed (${res.status})`;
      const err = new Error(Array.isArray(message) ? message.join(', ') : message);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function tryRefresh() {
    try {
      const res = await fetch(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'include' });
      if (!res.ok) return false;
      const data = await res.json();
      accessToken = data.accessToken;
      return true;
    } catch {
      return false;
    }
  }

  const NGDH_API = {
    // --- Auth ---
    async register({ fullName, email, password, phone }) {
      const data = await request('/auth/register', { method: 'POST', auth: false, body: { fullName, email, password, phone } });
      accessToken = data.accessToken;
      return data;
    },
    async login({ email, password }) {
      const data = await request('/auth/login', { method: 'POST', auth: false, body: { email, password } });
      accessToken = data.accessToken;
      return data;
    },
    async logout() {
      try {
        await request('/auth/logout', { method: 'POST' });
      } finally {
        accessToken = null;
      }
    },
    /** Called once on every portal page load to silently restore a session from the refresh cookie. */
    async restoreSession() {
      return tryRefresh();
    },
    isAuthenticated() {
      return !!accessToken;
    },

    // --- Public form submissions (no auth required) ---
    submitContact(payload) {
      return request('/contact', { method: 'POST', auth: false, body: payload });
    },
    submitVolunteerApplication(payload) {
      return request('/volunteers', { method: 'POST', auth: false, body: payload });
    },
    subscribeNewsletter(email) {
      return request('/newsletter/subscribe', { method: 'POST', auth: false, body: { email } });
    },
    createDonation(payload) {
      return request('/donations', { method: 'POST', auth: false, body: payload });
    },

    // --- Public catalogue / verification ---
    listCourses() {
      return request('/courses', { auth: false });
    },
    getCourse(slug) {
      return request(`/courses/${encodeURIComponent(slug)}`, { auth: false });
    },
    verifyCertificate(code) {
      return request(`/certificates/verify/${encodeURIComponent(code)}`, { auth: false });
    },

    // --- Authenticated: student ---
    me() {
      return request('/users/me');
    },
    myEnrollments() {
      return request('/enrollments/me');
    },
    enroll({ courseId, cohortId }) {
      return request('/enrollments', { method: 'POST', body: { courseId, cohortId } });
    },
    withdrawEnrollment(id) {
      return request(`/enrollments/${id}`, { method: 'DELETE' });
    },
    myCertificates() {
      return request('/certificates/me');
    },
    myDonations() {
      return request('/donations/me');
    },

    // --- Authenticated: admin / staff ---
    listUsers(page = 1) {
      return request(`/users?page=${page}`);
    },
    updateUserRole(id, role) {
      return request(`/users/${id}/role`, { method: 'PATCH', body: { role } });
    },
    deactivateUser(id) {
      return request(`/users/${id}/deactivate`, { method: 'PATCH' });
    },
    listAllCourses() {
      return request('/courses/admin/all');
    },
    createCourse(payload) {
      return request('/courses', { method: 'POST', body: payload });
    },
    updateCourse(id, payload) {
      return request(`/courses/${id}`, { method: 'PATCH', body: payload });
    },
    updateEnrollmentProgress(id, progressPct) {
      return request(`/enrollments/${id}/progress`, { method: 'PATCH', body: { progressPct } });
    },
    revokeCertificate(id, reason) {
      return request(`/certificates/${id}/revoke`, { method: 'PATCH', body: { reason } });
    },
    listContactMessages(status) {
      return request(`/contact${status ? `?status=${status}` : ''}`);
    },
    updateContactStatus(id, status) {
      return request(`/contact/${id}/status`, { method: 'PATCH', body: { status } });
    },
    listVolunteerApplications(status) {
      return request(`/volunteers${status ? `?status=${status}` : ''}`);
    },
    updateVolunteerStatus(id, status) {
      return request(`/volunteers/${id}/status`, { method: 'PATCH', body: { status } });
    },
    listNewsletterSubscribers() {
      return request('/newsletter');
    },
    reconcileDonation(id) {
      return request(`/donations/${id}/reconcile`, { method: 'PATCH' });
    },
    listDonations(page = 1) {
      return request(`/donations?page=${page}`);
    },
  };

  window.NGDH_API = NGDH_API;
})();
