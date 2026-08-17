(function () {
  'use strict';

  const fmtKes = (cents) => `KES ${(cents / 100).toLocaleString()}`;
  const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function statusPill(status) {
    const map = {
      ACTIVE: 'pill-info', PENDING: 'pill-neutral', COMPLETED: 'pill-success', WITHDRAWN: 'pill-neutral',
      SUCCEEDED: 'pill-success', FAILED: 'pill-danger',
    };
    return `<span class="pill ${map[status] || 'pill-neutral'}">${escapeHtml(status)}</span>`;
  }

  async function init() {
    const ok = await window.NGDH_API.restoreSession();
    if (!ok) {
      window.location.href = 'portal-login.html';
      return;
    }

    let me;
    try {
      me = await window.NGDH_API.me();
    } catch {
      window.location.href = 'portal-login.html';
      return;
    }

    document.getElementById('welcome-heading').textContent = `Welcome, ${me.fullName.split(' ')[0]}`;
    document.getElementById('who-line').textContent = `${me.email} · ${me.role}`;

    document.getElementById('logout-btn').addEventListener('click', async () => {
      await window.NGDH_API.logout();
      window.location.href = 'index.html';
    });

    // Tabs
    document.querySelectorAll('.portal-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.portal-tab').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.portal-panel').forEach((p) => p.classList.remove('active'));
        tab.classList.add('active');
        document.querySelector(`[data-panel="${tab.getAttribute('data-tab')}"]`).classList.add('active');
      });
    });

    loadEnrollments();
    loadCourses();
    loadCertificates();
    loadDonations();
  }

  async function loadEnrollments() {
    const loading = document.getElementById('enrollments-loading');
    const table = document.getElementById('enrollments-table');
    const body = document.getElementById('enrollments-body');
    try {
      const enrollments = await window.NGDH_API.myEnrollments();
      loading.style.display = 'none';

      const active = enrollments.filter((e) => e.status === 'ACTIVE').length;
      const completed = enrollments.filter((e) => e.status === 'COMPLETED').length;
      const avgProgress = enrollments.length
        ? Math.round(enrollments.reduce((s, e) => s + e.progressPct, 0) / enrollments.length)
        : 0;

      document.querySelectorAll('#overview-stats .stat-mini b')[0].textContent = active;
      document.querySelectorAll('#overview-stats .stat-mini b')[1].textContent = completed;
      document.querySelectorAll('#overview-stats .stat-mini b')[3].textContent = avgProgress + '%';

      if (!enrollments.length) {
        body.parentElement.insertAdjacentHTML('afterend', '<div class="empty-state">You haven\'t enrolled in a course yet — check the Browse Courses tab.</div>');
        return;
      }
      table.style.display = '';
      body.innerHTML = enrollments
        .map(
          (e) => `<tr>
            <td>${escapeHtml(e.course.title)}</td>
            <td>${statusPill(e.status)}</td>
            <td><div class="progress-track"><div class="progress-fill" style="width:${e.progressPct}%"></div></div></td>
            <td>${fmtDate(e.enrolledAt)}</td>
            <td>${e.status !== 'WITHDRAWN' && e.status !== 'COMPLETED' ? `<button class="btn btn-ghost btn-xs" data-withdraw="${e.id}">Withdraw</button>` : ''}</td>
          </tr>`,
        )
        .join('');

      body.querySelectorAll('[data-withdraw]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            await window.NGDH_API.withdrawEnrollment(btn.getAttribute('data-withdraw'));
            loadEnrollments();
          } catch (err) {
            alert(err.message);
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      loading.textContent = 'Could not load your enrollments: ' + err.message;
    }
  }

  async function loadCourses() {
    const loading = document.getElementById('courses-loading');
    const table = document.getElementById('courses-table');
    const body = document.getElementById('courses-body');
    try {
      const courses = await window.NGDH_API.listCourses();
      loading.style.display = 'none';
      if (!courses.length) {
        loading.parentElement.insertAdjacentHTML('beforeend', '<div class="empty-state">No published courses yet — check back soon.</div>');
        return;
      }
      table.style.display = '';
      body.innerHTML = courses
        .map(
          (c) => `<tr>
            <td>${escapeHtml(c.title)}</td>
            <td>${escapeHtml(c.level)}</td>
            <td>${c.durationWeeks} weeks</td>
            <td>${c.priceCents === 0 ? 'Free' : fmtKes(c.priceCents)}</td>
            <td><button class="btn btn-primary btn-xs" data-enroll="${c.id}">Enrol</button></td>
          </tr>`,
        )
        .join('');

      body.querySelectorAll('[data-enroll]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          btn.textContent = 'Enrolling…';
          try {
            await window.NGDH_API.enroll({ courseId: btn.getAttribute('data-enroll') });
            btn.textContent = 'Enrolled ✓';
            loadEnrollments();
          } catch (err) {
            alert(err.message);
            btn.disabled = false;
            btn.textContent = 'Enrol';
          }
        });
      });
    } catch (err) {
      loading.textContent = 'Could not load the course catalogue: ' + err.message;
    }
  }

  async function loadCertificates() {
    const loading = document.getElementById('certs-loading');
    const table = document.getElementById('certs-table');
    const body = document.getElementById('certs-body');
    try {
      const certs = await window.NGDH_API.myCertificates();
      loading.style.display = 'none';
      if (!certs.length) {
        loading.parentElement.insertAdjacentHTML('beforeend', '<div class="empty-state">No certificates yet — complete a course to earn one.</div>');
        return;
      }
      table.style.display = '';
      body.innerHTML = certs
        .map(
          (c) => `<tr>
            <td>${escapeHtml(c.enrollment.course.title)}</td>
            <td><code>${escapeHtml(c.verificationCode)}</code></td>
            <td>${fmtDate(c.issuedAt)}</td>
            <td>${c.revokedAt ? statusPill('FAILED') : statusPill('SUCCEEDED')}</td>
            <td><a class="btn btn-ghost btn-xs" href="verify.html?code=${encodeURIComponent(c.verificationCode)}" target="_blank">Verify</a></td>
          </tr>`,
        )
        .join('');
    } catch (err) {
      loading.textContent = 'Could not load your certificates: ' + err.message;
    }
  }

  async function loadDonations() {
    const loading = document.getElementById('donations-loading');
    const table = document.getElementById('donations-table');
    const body = document.getElementById('donations-body');
    try {
      const donations = await window.NGDH_API.myDonations();
      loading.style.display = 'none';
      if (!donations.length) {
        loading.parentElement.insertAdjacentHTML('beforeend', '<div class="empty-state">You haven\'t made a donation from this account yet.</div>');
        return;
      }
      table.style.display = '';
      body.innerHTML = donations
        .map(
          (d) => `<tr>
            <td>${fmtDate(d.createdAt)}</td>
            <td>${fmtKes(d.amountCents)}</td>
            <td>${escapeHtml(d.frequency)}</td>
            <td>${escapeHtml(d.provider)}</td>
            <td>${statusPill(d.status)}</td>
          </tr>`,
        )
        .join('');
    } catch (err) {
      loading.textContent = 'Could not load your donation history: ' + err.message;
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
