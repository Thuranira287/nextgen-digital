(function () {
  'use strict';

  const fmtKes = (cents) => `KES ${(cents / 100).toLocaleString()}`;
  const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const formatCourseLevel = (level) => ({
    BEGINNER: 'Beginner',
    BEGINNER_INTERMEDIATE: 'Beginner–Intermediate',
    INTERMEDIATE: 'Intermediate',
    ADVANCED: 'Advanced',
    ALL_LEVELS: 'All levels',
  }[level] || level);

  function statusPill(status) {
    const map = {
      ACTIVE: 'pill-info', PENDING: 'pill-neutral', COMPLETED: 'pill-success', WITHDRAWN: 'pill-neutral',
      SUCCEEDED: 'pill-success', FAILED: 'pill-danger',
    };
    return `<span class="pill ${map[status] || 'pill-neutral'}">${escapeHtml(status)}</span>`;
  }

  let refreshLearningCourseOptions = async () => {};

  async function init() {
    const ok = await window.NGDH_API.restoreSession();
    if (!ok) {
      window.location.href = '/student';
      return;
    }

    let me;
    try {
      me = await window.NGDH_API.me();
    } catch {
      window.location.href = '/student';
      return;
    }

    const roleDashboards = {
      SUPER_ADMIN: '/admin',
      ADMINISTRATOR: '/admin',
      FINANCE: '/admin',
      TRAINER: '/trainer',
      VOLUNTEER: '/volunteer',
    };
    if (roleDashboards[me.role]) {
      window.location.href = roleDashboards[me.role];
      return;
    }

    document.getElementById('welcome-heading').textContent = `Welcome, ${me.fullName.split(' ')[0]}`;
    document.getElementById('who-line').textContent = `${me.email} · ${me.role}`;

    document.getElementById('logout-btn').addEventListener('click', async () => {
      await window.NGDH_API.logout();
      window.location.href = '/student';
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
    wireLearningPanel();
  }

  async function wireLearningPanel() {
    const select = document.getElementById('learning-course-select');
    const openButton = document.getElementById('open-learning-course');
    const content = document.getElementById('learning-content');

    refreshLearningCourseOptions = refreshLearningCourses;
    await refreshLearningCourses();

    select.addEventListener('change', async () => {
      openButton.disabled = !select.value;
      if (!select.value) {
        content.innerHTML = '';
      }
    });

    openButton.addEventListener('click', () => {
      if (select.value) loadCourseLessons(select.value);
    });

    async function refreshLearningCourses() {
      const selectedCourseId = select.value;
      try {
        const enrollments = await window.NGDH_API.myEnrollments();
        const available = enrollments.filter((e) => e.status === 'ACTIVE' || e.status === 'COMPLETED');
        select.replaceChildren(new Option("Select a course you're enrolled in…", ''));
        available.forEach((e) => {
          const option = new Option(e.course.title, e.course.id);
          select.add(option);
        });
        if (available.some((e) => e.course.id === selectedCourseId)) {
          select.value = selectedCourseId;
        } else {
          select.value = '';
          content.innerHTML = '';
        }
        openButton.disabled = !select.value;
      } catch (err) {
        content.innerHTML = `<div class="empty-state">Could not load your enrolled courses: ${escapeHtml(err.message)}</div>`;
        select.replaceChildren(new Option('Could not load enrolled courses', ''));
        openButton.disabled = true;
      }
    }

    async function loadCourseLessons(courseId) {
      content.innerHTML = '<div class="spinner-row">Loading lessons…</div>';
      try {
        const lessons = await window.NGDH_API.listLessons(courseId);
        if (!lessons.length) {
          content.innerHTML = '<div class="empty-state">No lessons published for this course yet.</div>';
          return;
        }
        content.innerHTML = lessons
          .map(
            (l) => `<div class="card reveal" style="margin-bottom:14px;">
              <h3 style="font-size:16px;">${escapeHtml(l.title)}</h3>
              <div class="lesson-body" style="font-size:14.5px;color:var(--ink-soft);margin:10px 0;">${l.contentHtml}</div>
              <div data-quizzes-for="${l.id}"></div>
            </div>`,
          )
          .join('');

        for (const lesson of lessons) {
          loadQuizzesForLesson(lesson.id);
        }
      } catch (err) {
        content.innerHTML = `<div class="empty-state">Could not load lessons: ${escapeHtml(err.message)}</div>`;
      }
    }
  }

  async function loadQuizzesForLesson(lessonId) {
    const container = document.querySelector(`[data-quizzes-for="${lessonId}"]`);
    if (!container) return;
    try {
      const quizzes = await window.NGDH_API.listQuizzes(lessonId);
      if (!quizzes.length) return;
      container.innerHTML = quizzes
        .map((q) => `<button class="btn btn-ghost btn-xs" data-take-quiz="${q.id}" style="margin-top:8px;">Take quiz: ${escapeHtml(q.title)}</button><div data-quiz-area="${q.id}"></div>`)
        .join('');
      container.querySelectorAll('[data-take-quiz]').forEach((btn) => {
        btn.addEventListener('click', () => renderQuizForm(btn.getAttribute('data-take-quiz')));
      });
    } catch {
      /* quizzes are optional per lesson; silently skip on error */
    }
  }

  async function renderQuizForm(quizId) {
    const area = document.querySelector(`[data-quiz-area="${quizId}"]`);
    area.innerHTML = '<div class="spinner-row">Loading quiz…</div>';
    try {
      const quiz = await window.NGDH_API.takeQuiz(quizId);
      area.innerHTML = `
        <div class="card" style="margin-top:10px;background:var(--bg);">
          <h4 style="font-size:14.5px;margin-bottom:12px;">${escapeHtml(quiz.title)}</h4>
          <form data-quiz-form="${quizId}">
            ${quiz.questions
              .map(
                (q, i) => `<div style="margin-bottom:14px;">
                  <p style="font-size:13.5px;font-weight:600;margin:0 0 6px;">${i + 1}. ${escapeHtml(q.prompt)}</p>
                  ${q.options
                    .map(
                      (opt, oi) =>
                        `<label style="display:block;font-size:13px;margin:4px 0;"><input type="radio" name="q_${q.id}" value="${oi}" required /> ${escapeHtml(opt)}</label>`,
                    )
                    .join('')}
                </div>`,
              )
              .join('')}
            <button class="btn btn-primary btn-xs" type="submit">Submit answers</button>
          </form>
          <div data-quiz-result="${quizId}" style="margin-top:12px;"></div>
        </div>`;

      const questionIds = quiz.questions.map((q) => q.id);
      area.querySelector(`[data-quiz-form="${quizId}"]`).addEventListener('submit', async (e) => {
        e.preventDefault();
        const answers = questionIds.map((qid) => {
          const selected = e.target.querySelector(`input[name="q_${qid}"]:checked`);
          return selected ? Number(selected.value) : -1;
        });
        const resultEl = area.querySelector(`[data-quiz-result="${quizId}"]`);
        try {
          const result = await window.NGDH_API.submitQuizAttempt(quizId, answers);
          resultEl.innerHTML = `<p style="font-size:14px;font-weight:600;color:${result.passed ? '#1a8f4e' : '#c22a2a'};margin:0;">
            Score: ${result.scorePct}% (pass mark ${result.passScorePct}%) — ${result.passed ? 'Passed ✓' : 'Not passed'}
          </p>`;
        } catch (err) {
          resultEl.innerHTML = `<p style="color:#c22a2a;font-size:13px;">${escapeHtml(err.message)}</p>`;
        }
      });
    } catch (err) {
      area.innerHTML = `<p style="color:#c22a2a;font-size:13px;">${escapeHtml(err.message)}</p>`;
    }
  }

  async function wirePasskeyPanel() {
    const list = document.getElementById('passkey-list');
    const status = document.getElementById('passkey-status');
    const addBtn = document.getElementById('add-passkey-btn');

    if (!window.NGDH_WEBAUTHN || !window.NGDH_WEBAUTHN.isSupported()) {
      addBtn.style.display = 'none';
      list.innerHTML = '<p class="muted" style="font-size:13px;">Passkeys aren\'t supported in this browser.</p>';
      return;
    }

    async function refreshList() {
      try {
        const credentials = await window.NGDH_API.webAuthnListCredentials();
        if (!credentials.length) {
          list.innerHTML = '<p class="muted" style="font-size:13px;">No passkeys added yet.</p>';
          return;
        }
        list.innerHTML = credentials
          .map(
            (c) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--line);">
              <span style="font-size:13.5px;">${escapeHtml(c.deviceName || 'Passkey')} <span class="muted" style="font-size:11.5px;">— added ${fmtDate(c.createdAt)}</span></span>
              <button class="btn btn-ghost btn-xs" data-remove-passkey="${c.id}" style="border-color:#c22a2a;color:#c22a2a;">Remove</button>
            </div>`,
          )
          .join('');
        list.querySelectorAll('[data-remove-passkey]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            if (!confirm('Remove this passkey?')) return;
            try {
              await window.NGDH_API.webAuthnRemoveCredential(btn.getAttribute('data-remove-passkey'));
              refreshList();
            } catch (err) {
              alert(err.message);
            }
          });
        });
      } catch (err) {
        list.innerHTML = `<p style="color:#c22a2a;font-size:13px;">${escapeHtml(err.message)}</p>`;
      }
    }
    refreshList();

    addBtn.addEventListener('click', async () => {
      const deviceName = prompt('Name this passkey (e.g. "My Laptop", "iPhone"):', 'My Device');
      if (!deviceName) return;
      addBtn.disabled = true;
      addBtn.textContent = 'Waiting for your device…';
      try {
        const options = await window.NGDH_API.webAuthnRegisterOptions();
        const response = await window.NGDH_WEBAUTHN.createPasskey(options);
        await window.NGDH_API.webAuthnRegisterVerify(response, deviceName);
        status.textContent = 'Passkey added.';
        status.className = 'form-status show ok';
        refreshList();
      } catch (err) {
        status.textContent = err.message || 'Could not add passkey — please try again.';
        status.className = 'form-status show err';
      } finally {
        addBtn.disabled = false;
        addBtn.textContent = 'Add a passkey';
      }
    });
  }

  function wireAccountPanel() {
    wirePasskeyPanel();
    const avatarBtn = document.getElementById('avatar-upload-btn');
    const avatarFile = document.getElementById('avatar-file');
    const avatarPreview = document.getElementById('avatar-preview');
    const avatarStatus = document.getElementById('avatar-status');

    window.NGDH_API.me().then((me) => {
      if (me.avatarUrl) {
        avatarPreview.src = me.avatarUrl;
        avatarPreview.style.display = 'block';
      }
    });

    avatarBtn.addEventListener('click', () => avatarFile.click());
    avatarFile.addEventListener('change', async () => {
      const file = avatarFile.files[0];
      if (!file) return;
      avatarBtn.disabled = true;
      avatarBtn.textContent = 'Uploading…';
      try {
        const uploaded = await window.NGDH_API.uploadImage(file, 'avatars');
        await window.NGDH_API.updateAvatar(uploaded.url);
        avatarPreview.src = uploaded.url;
        avatarPreview.style.display = 'block';
        avatarStatus.textContent = 'Profile photo updated.';
        avatarStatus.className = 'form-status show ok';
      } catch (err) {
        avatarStatus.textContent = err.message;
        avatarStatus.className = 'form-status show err';
      } finally {
        avatarBtn.disabled = false;
        avatarBtn.textContent = 'Upload photo';
      }
    });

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
    const empty = document.getElementById('enrollments-empty');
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
        table.style.display = 'none';
        empty.style.display = '';
        return;
      }
      empty.style.display = 'none';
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
            await Promise.all([loadEnrollments(), loadCourses()]);
            await refreshLearningCourseOptions();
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
      const [courses, enrollments] = await Promise.all([
        window.NGDH_API.listCourses(),
        window.NGDH_API.myEnrollments(),
      ]);
      const enrolledCourseStatuses = new Map(
        enrollments
          .filter((e) => e.status === 'ACTIVE' || e.status === 'COMPLETED')
          .map((e) => [e.course.id, e.status]),
      );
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
            <td>${escapeHtml(formatCourseLevel(c.level))}</td>
            <td>${c.durationWeeks} weeks</td>
            <td>${c.priceCents === 0 ? 'Free' : fmtKes(c.priceCents)}</td>
            <td><button class="btn btn-primary btn-xs" data-enroll="${c.id}" ${enrolledCourseStatuses.has(c.id) ? 'disabled' : ''}>${enrolledCourseStatuses.get(c.id) === 'COMPLETED' ? 'Completed' : enrolledCourseStatuses.has(c.id) ? 'Enrolled' : 'Enrol'}</button></td>
          </tr>`,
        )
        .join('');

      body.querySelectorAll('[data-enroll]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          btn.textContent = 'Enrolling…';
          try {
            await window.NGDH_API.enroll({ courseId: btn.getAttribute('data-enroll') });
            await Promise.all([loadEnrollments(), loadCourses(), refreshLearningCourseOptions()]);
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
            <td>${c.status === 'ISSUED' && !c.revokedAt ? `<a class="btn btn-primary btn-xs" href="certificate.html?code=${encodeURIComponent(c.verificationCode)}" target="_blank" rel="noopener noreferrer">Download / Print</a>` : '<span class="muted" style="font-size:12px;">Awaiting official sign-off</span>'}</td>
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
