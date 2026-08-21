// NextGen Digital Hub — API client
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
      if (data.mfaRequired) return data; 
      accessToken = data.accessToken;
      return data;
    },
    async completeMfaChallenge({ challengeToken, code }) {
      const data = await request('/auth/mfa/challenge', { method: 'POST', auth: false, body: { challengeToken, code } });
      accessToken = data.accessToken;
      return data;
    },
    setAccessTokenFromOAuthRedirect() {
      const hash = window.location.hash;
      const match = hash.match(/accessToken=([^&]+)/);
      if (match) {
        accessToken = decodeURIComponent(match[1]);
        history.replaceState(null, '', window.location.pathname);
        return true;
      }
      return false;
    },
    googleLoginUrl() {
      return `${BASE}/auth/google`;
    },
    microsoftLoginUrl() {
      return `${BASE}/auth/microsoft`;
    },
    setupMfa() {
      return request('/auth/mfa/setup', { method: 'POST' });
    },
    verifyMfaSetup(code) {
      return request('/auth/mfa/setup/verify', { method: 'POST', body: { code } });
    },
    disableMfa(password) {
      return request('/auth/mfa/disable', { method: 'POST', body: { password } });
    },
    async logout() {
      try {
        await request('/auth/logout', { method: 'POST' });
      } finally {
        accessToken = null;
      }
    },
    async restoreSession() {
      return tryRefresh();
    },
    isAuthenticated() {
      return !!accessToken;
    },

    // --- Public form submissions ---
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
    exportMyData() {
      return request('/users/me/export');
    },
    deleteMyAccount() {
      return request('/users/me', { method: 'DELETE' });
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
    // --- Blog ---
    listBlogPosts(category) {
      return request(`/blog${category ? `?category=${encodeURIComponent(category)}` : ''}`, { auth: false });
    },
    getBlogPost(slug) {
      return request(`/blog/${encodeURIComponent(slug)}`, { auth: false });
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
    listPendingCertificates() {
      return request('/certificates/pending');
    },
    approveCertificate(id, signatoryName, signatoryTitle) {
      return request(`/certificates/${id}/approve`, { method: 'PATCH', body: { signatoryName, signatoryTitle } });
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
    analyticsOverview() {
      return request('/analytics/overview');
    },
    donationTrend() {
      return request('/analytics/donations/trend');
    },
    getSettings() {
      return request('/settings', { auth: false });
    },
    setSetting(key, value) {
      return request(`/settings/${key}`, { method: 'PUT', body: { value } });
    },
    previewNewsletterDigest() {
      return request('/newsletter/digest/preview');
    },
    sendNewsletterDigest() {
      return request('/newsletter/digest/send', { method: 'POST' });
    },
    listAllBlogPosts() {
      return request('/blog/admin/all');
    },
    createBlogPost(payload) {
      return request('/blog', { method: 'POST', body: payload });
    },
    updateBlogPost(id, payload) {
      return request(`/blog/${id}`, { method: 'PATCH', body: payload });
    },
    triggerBlogSync() {
      return request('/blog/sync', { method: 'POST' });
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
