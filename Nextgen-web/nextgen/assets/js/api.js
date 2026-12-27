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
      return data;
    },
    async verifyEmail(token) {
      return request('/auth/verify-email', { method: 'POST', auth: false, body: { token } });
    },
    async resendEmailVerification(email) {
      return request('/auth/resend-verification', { method: 'POST', auth: false, body: { email } });
    },
    acceptStaffInvitation({ token, password }) {
      return request('/auth/accept-staff-invitation', { method: 'POST', auth: false, body: { token, password } });
    },
    async login({ email, password }) {
      const data = await request('/auth/login', { method: 'POST', auth: false, body: { email, password } });
      if (data.mfaRequired) return data; // { mfaRequired: true, challengeToken } — caller must prompt for a code
      accessToken = data.accessToken;
      return data;
    },
    async completeMfaChallenge({ challengeToken, code }) {
      const data = await request('/auth/mfa/challenge', { method: 'POST', auth: false, body: { challengeToken, code } });
      accessToken = data.accessToken;
      return data;
    },
    setAccessTokenFromOAuthRedirect() {
      // After a Google/Microsoft redirect back to the portal, the API hands
      // the access token in the URL fragment (never a query string, which
      // servers/proxies commonly log). Read it once, store it in memory
      // exactly like a normal login, then scrub it from the address bar.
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
    listEvents() {
      return request('/events', { auth: false });
    },
    getCourse(slug) {
      return request(`/courses/${encodeURIComponent(slug)}`, { auth: false });
    },
    verifyCertificate(code) {
      return request(`/certificates/verify/${encodeURIComponent(code)}`, { auth: false });
    },
    certificateQrCode(code) {
      return request(`/certificates/verify/${encodeURIComponent(code)}/qr`, { auth: false });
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
    myVolunteerApplication() {
      return request('/volunteers/me');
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
    inviteStaff(payload) {
      return request('/users/staff-invitations', { method: 'POST', body: payload });
    },
    updateUserRole(id, role) {
      return request(`/users/${id}/role`, { method: 'PATCH', body: { role } });
    },
    deactivateUser(id) {
      return request(`/users/${id}/deactivate`, { method: 'PATCH' });
    },
    archiveUser(id) {
      return request(`/users/${id}/archive`, { method: 'DELETE' });
    },
    listAllCourses() {
      return request('/courses/admin/all');
    },
    listMyTrainerCourses() {
      return request('/courses/trainer/mine');
    },
    listTrainers() {
      return request('/courses/admin/trainers');
    },
    setCourseTrainers(id, trainerIds) {
      return request(`/courses/${encodeURIComponent(id)}/trainers`, { method: 'PATCH', body: { trainerIds } });
    },
    createCourse(payload) {
      return request('/courses', { method: 'POST', body: payload });
    },
    listAllEvents() {
      return request('/events/admin/all');
    },
    createEvent(payload) {
      return request('/events', { method: 'POST', body: payload });
    },
    updateEvent(id, payload) {
      return request(`/events/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload });
    },
    updateCourse(id, payload) {
      return request(`/courses/${id}`, { method: 'PATCH', body: payload });
    },
    updateEnrollmentProgress(id, progressPct) {
      return request(`/enrollments/${id}/progress`, { method: 'PATCH', body: { progressPct } });
    },
    requestEnrollmentCertificate(id) {
      return request(`/enrollments/${id}/certificate-request`, { method: 'POST' });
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
    refundDonation(id, amountCents) {
      return request(`/donations/${id}/refund`, { method: 'PATCH', body: { amountCents } });
    },
    listDonations(page = 1) {
      return request(`/donations?page=${page}`);
    },
    uploadImage(file, folder) {
      const formData = new FormData();
      formData.append('file', file);
      return fetch(`${BASE}/storage/upload?folder=${encodeURIComponent(folder)}`, {
        method: 'POST',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        credentials: 'include',
        body: formData,
      }).then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Upload failed');
        return data;
      });
    },
    updateAvatar(avatarUrl) {
      return request('/users/me/avatar', { method: 'PATCH', body: { avatarUrl } });
    },
    search(query) {
      return request(`/search?q=${encodeURIComponent(query)}`, { auth: false });
    },
    // --- LMS: lessons, assignments, quizzes, attendance ---
    listLessons(courseId) {
      return request(`/courses/${courseId}/lessons`, { auth: false });
    },
    listAllLessons(courseId) {
      return request(`/courses/${courseId}/lessons/admin`);
    },
    getLesson(id) {
      return request(`/lessons/${id}`);
    },
    createLesson(payload) {
      return request('/lessons', { method: 'POST', body: payload });
    },
    updateLesson(id, payload) {
      return request(`/lessons/${id}`, { method: 'PATCH', body: payload });
    },
    listAssignments(lessonId) {
      return request(`/lessons/${lessonId}/assignments`);
    },
    createAssignment(payload) {
      return request('/assignments', { method: 'POST', body: payload });
    },
    mySubmission(assignmentId) {
      return request(`/assignments/${assignmentId}/my-submission`);
    },
    submitAssignment(assignmentId, payload) {
      return request(`/assignments/${assignmentId}/submit`, { method: 'POST', body: payload });
    },
    listSubmissions(assignmentId) {
      return request(`/assignments/${assignmentId}/submissions`);
    },
    gradeSubmission(submissionId, payload) {
      return request(`/submissions/${submissionId}/grade`, { method: 'PATCH', body: payload });
    },
    listQuizzes(lessonId) {
      return request(`/lessons/${lessonId}/quizzes`);
    },
    takeQuiz(quizId) {
      return request(`/quizzes/${quizId}/take`);
    },
    createQuiz(payload) {
      return request('/quizzes', { method: 'POST', body: payload });
    },
    submitQuizAttempt(quizId, answers) {
      return request(`/quizzes/${quizId}/attempts`, { method: 'POST', body: { answers } });
    },
    myQuizAttempts(quizId) {
      return request(`/quizzes/${quizId}/my-attempts`);
    },
    createAttendanceSession(payload) {
      return request('/attendance/sessions', { method: 'POST', body: payload });
    },
    listAttendanceSessions(cohortId) {
      return request(`/cohorts/${cohortId}/attendance/sessions`);
    },
    recordAttendance(sessionId, records) {
      return request(`/attendance/sessions/${sessionId}/record`, { method: 'PATCH', body: { records } });
    },
    myAttendance(cohortId) {
      return request(`/cohorts/${cohortId}/attendance/me`);
    },
    attendanceSummary(cohortId) {
      return request(`/cohorts/${cohortId}/attendance/summary`);
    },
    // --- Email campaigns (admin) ---
    listCampaigns() {
      return request('/campaigns');
    },
    createCampaign(payload) {
      return request('/campaigns', { method: 'POST', body: payload });
    },
    previewCampaign(id) {
      return request(`/campaigns/${id}/preview`);
    },
    sendCampaignTest(id, email) {
      return request(`/campaigns/${id}/test`, { method: 'POST', body: { email } });
    },
    sendCampaign(id) {
      return request(`/campaigns/${id}/send`, { method: 'POST' });
    },
    // --- WebAuthn / Passkeys ---
    webAuthnRegisterOptions() {
      return request('/auth/webauthn/register/options', { method: 'POST' });
    },
    webAuthnRegisterVerify(response, deviceName) {
      return request('/auth/webauthn/register/verify', { method: 'POST', body: { response, deviceName } });
    },
    webAuthnListCredentials() {
      return request('/auth/webauthn/credentials');
    },
    webAuthnRemoveCredential(id) {
      return request(`/auth/webauthn/credentials/${id}`, { method: 'DELETE' });
    },
    webAuthnLoginOptions(email) {
      return request('/auth/webauthn/login/options', { method: 'POST', auth: false, body: { email } });
    },
    async webAuthnLoginVerify(email, response) {
      const data = await request('/auth/webauthn/login/verify', { method: 'POST', auth: false, body: { email, response } });
      accessToken = data.accessToken;
      return data;
    },
  };

  window.NGDH_API = NGDH_API;
})();
