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
    wireAccountPanel();
  }

  function wireAccountPanel() {
    const startBtn = document.getElementById('mfa-start-btn');
    const setupFlow = document.getElementById('mfa-setup-flow');
    const statusOff = document.getElementById('mfa-status-off');
    const statusOn = document.getElementById('mfa-status-on');
    const recoveryBox = document.getElementById('mfa-recovery-codes');
    const statusMsg = document.getElementById('mfa-status-msg');

    window.NGDH_API.me().then((me) => {
      if (me.mfaEnabled) {
        statusOff.style.display = 'none';
        statusOn.style.display = 'block';
      }
    });

    startBtn.addEventListener('click', async () => {
      startBtn.disabled = true;
      try {
        const { otpauthUrl, qrCodeDataUrl } = await window.NGDH_API.setupMfa();
        document.getElementById('mfa-qr').src = qrCodeDataUrl;
        document.getElementById('mfa-qr').alt = otpauthUrl;
        statusOff.style.display = 'none';
        setupFlow.style.display = 'block';
      } catch (err) {
        statusMsg.textContent = err.message;
        statusMsg.className = 'form-status show err';
        startBtn.disabled = false;
      }
    });

    document.getElementById('mfa-verify-btn').addEventListener('click', async () => {
      const code = document.getElementById('mfa-verify-code').value.trim();
      try {
        const result = await window.NGDH_API.verifyMfaSetup(code);
        setupFlow.style.display = 'none';
        recoveryBox.style.display = 'block';
        document.getElementById('mfa-recovery-list').textContent = result.recoveryCodes.join('\n');
        statusMsg.textContent = 'Two-factor authentication is now enabled.';
        statusMsg.className = 'form-status show ok';
      } catch (err) {
        statusMsg.textContent = err.message;
        statusMsg.className = 'form-status show err';
      }
    });

    document.getElementById('mfa-disable-btn').addEventListener('click', async () => {
      const password = document.getElementById('mfa-disable-password').value;
      if (!password) return;
      if (!confirm('Disable two-factor authentication on your account?')) return;
      try {
        await window.NGDH_API.disableMfa(password);
        statusOn.style.display = 'none';
        statusOff.style.display = 'block';
        statusMsg.textContent = 'Two-factor authentication disabled.';
        statusMsg.className = 'form-status show ok';
      } catch (err) {
        statusMsg.textContent = err.message;
        statusMsg.className = 'form-status show err';
      }
    });

    document.getElementById('export-data-btn').addEventListener('click', async () => {
      const msg = document.getElementById('account-status-msg');
      try {
        const data = await window.NGDH_API.exportMyData();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'my-nextgen-digital-hub-data.json';
        a.click();
        URL.revokeObjectURL(url);
      } catch (err) {
        msg.textContent = err.message;
        msg.className = 'form-status show err';
      }
    });

    document.getElementById('delete-account-btn').addEventListener('click', async () => {
      if (!confirm('Delete your account permanently? This cannot be undone.')) return;
      if (!confirm('Are you absolutely sure? You will be logged out immediately.')) return;
      const msg = document.getElementById('account-status-msg');
      try {
        await window.NGDH_API.deleteMyAccount();
        await window.NGDH_API.logout();
        window.location.href = 'index.html';
      } catch (err) {
        msg.textContent = err.message;
        msg.className = 'form-status show err';
      }
    });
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
            <td>${c.revokedAt ? statusPill('FAILED') : c.status === 'ISSUED' ? statusPill('SUCCEEDED') : statusPill('PENDING')}</td>
            <td>${c.status === 'ISSUED' ? `<a class="btn btn-ghost btn-xs" href="verify.html?code=${encodeURIComponent(c.verificationCode)}" target="_blank">Verify</a>` : '<span class="muted" style="font-size:12px;">Awaiting official sign-off</span>'}</td>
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
