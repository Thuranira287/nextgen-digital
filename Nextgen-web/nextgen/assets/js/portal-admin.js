(function () {
  'use strict';

  const STAFF_ROLES = ['SUPER_ADMIN', 'ADMINISTRATOR', 'FINANCE'];
  const ALL_ROLES = ['SUPER_ADMIN', 'ADMINISTRATOR', 'FINANCE', 'TRAINER', 'VOLUNTEER', 'STUDENT', 'PARENT', 'CORPORATE_PARTNER', 'GUEST'];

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
      NEW: 'pill-info', IN_PROGRESS: 'pill-warn', RESOLVED: 'pill-success', REVIEWING: 'pill-warn',
      ACCEPTED: 'pill-success', DECLINED: 'pill-danger', SUCCEEDED: 'pill-success', FAILED: 'pill-danger',
      PENDING: 'pill-neutral',
    };
    return `<span class="pill ${map[status] || 'pill-neutral'}">${escapeHtml(status)}</span>`;
  }

  let currentRole = null;
  let currentUserId = null;

  async function init() {
    const ok = await window.NGDH_API.restoreSession();
    if (!ok) {
      window.location.href = '/admin';
      return;
    }
    let me;
    try {
      me = await window.NGDH_API.me();
    } catch {
      window.location.href = '/admin';
      return;
    }
    if (!STAFF_ROLES.includes(me.role)) {
      window.location.href =
        me.role === 'TRAINER' ? '/trainer' : me.role === 'VOLUNTEER' ? '/volunteer' : '/student/dashboard';
      return;
    }
    currentRole = me.role;
    currentUserId = me.id;
    const isAdmin = ['ADMINISTRATOR', 'SUPER_ADMIN'].includes(me.role);

    document.getElementById('welcome-heading').textContent = `Admin Console — ${me.fullName.split(' ')[0]}`;
    document.getElementById('who-line').textContent = `${me.email} · ${me.role}`;
    document.getElementById('logout-btn').addEventListener('click', async () => {
      await window.NGDH_API.logout();
      window.location.href = '/admin';
    });

    document.querySelectorAll('.portal-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.portal-tab').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.portal-panel').forEach((p) => p.classList.remove('active'));
        tab.classList.add('active');
        document.querySelector(`[data-panel="${tab.getAttribute('data-tab')}"]`).classList.add('active');
      });
    });

    // Hide role management entirely for non-super-admins — the API would
    // reject it anyway, but there's no reason to show a control that will fail.
    if (me.role !== 'SUPER_ADMIN') {
      document.querySelector('[data-tab="users"]')?.remove();
    }
    if (isAdmin) {
      wireCourseForm();
      wireTrainerAssignmentForm();
      wireEventForm();
      wireStaffInviteForm();
      loadEvents();
      wireProgressForm();
      wireRevokeForm();
      wireBlogForm();
      wireDigestButtons();
      wireSettingsForm();
      wireLmsForms();
      wireCampaigns();
      loadCourses();
      loadPendingCertificates();
      loadContact();
      loadVolunteers();
      loadNewsletter();
      loadBlogPosts();
    } else {
      for (const tabName of ['courses', 'events', 'lms', 'enrollments', 'certificates', 'blog', 'contact', 'volunteers', 'newsletter', 'campaigns', 'users', 'team', 'settings']) {
        document.querySelector(`[data-tab="${tabName}"]`)?.remove();
        document.querySelector(`[data-panel="${tabName}"]`)?.remove();
      }
    }
    loadAnalytics();
    loadDonations();
    if (me.role === 'SUPER_ADMIN') loadUsers();
  }

  // ---------- Analytics ----------
  async function loadAnalytics() {
    try {
      const overview = await window.NGDH_API.analyticsOverview();
      document.getElementById('analytics-total-users').textContent = overview.users.total;
      document.getElementById('analytics-new-users').textContent = overview.users.newLast30Days;
      document.getElementById('analytics-active-enrollments').textContent = overview.enrollments.byStatus.ACTIVE || 0;
      document.getElementById('analytics-issued-certificates').textContent = overview.certificates.totalIssued;
      document.querySelector('#analytics-stats + .stat-mini-row .stat-mini:nth-child(1) b').textContent = overview.donations.totalSucceeded;
      document.querySelector('#analytics-stats + .stat-mini-row .stat-mini:nth-child(2) b').textContent = fmtKes(overview.donations.totalAmountCents);
      document.getElementById('analytics-roles').textContent = Object.entries(overview.users.byRole)
        .map(([role, count]) => `${role}: ${count}`)
        .join(' · ') || '—';
      document.getElementById('analytics-courses').textContent = `${overview.courses.published} / ${overview.courses.total}`;
      document.getElementById('analytics-upcoming-events').textContent = overview.events.upcoming;
      document.getElementById('analytics-pending-certificates').textContent = overview.certificates.pendingApproval;
      document.getElementById('analytics-volunteers').textContent = `${overview.volunteers.activeAccounts} / ${overview.volunteers.applications}`;
    } catch (err) {
      console.error('Failed to load analytics overview', err);
    }

    const loading = document.getElementById('trend-loading');
    const table = document.getElementById('trend-table');
    const body = document.getElementById('trend-body');
    try {
      const trend = await window.NGDH_API.donationTrend();
      loading.style.display = 'none';
      if (!trend.length) {
        loading.insertAdjacentHTML('afterend', '<div class="empty-state">No donation activity in the last 12 months yet.</div>');
        return;
      }
      table.style.display = '';
      body.innerHTML = trend.map((t) => `<tr><td>${t.month}</td><td>${fmtKes(t.amountCents)}</td></tr>`).join('');
    } catch (err) {
      loading.textContent = 'Could not load donation trend: ' + err.message;
    }
  }

  // ---------- Settings ----------
  function wireSettingsForm() {
    window.NGDH_API.getSettings().then((settings) => {
      document.getElementById('setting-maintenance').checked = !!settings.maintenanceMode;
      document.getElementById('setting-registrations').checked = !!settings.registrationsOpen;
      document.getElementById('setting-donations').checked = !!settings.donationsEnabled;
    });

    document.getElementById('settings-save-btn').addEventListener('click', async () => {
      const statusEl = document.getElementById('settings-status');
      try {
        await Promise.all([
          window.NGDH_API.setSetting('maintenanceMode', document.getElementById('setting-maintenance').checked),
          window.NGDH_API.setSetting('registrationsOpen', document.getElementById('setting-registrations').checked),
          window.NGDH_API.setSetting('donationsEnabled', document.getElementById('setting-donations').checked),
        ]);
        statusEl.textContent = 'Settings saved.';
        statusEl.className = 'form-status show ok';
      } catch (err) {
        statusEl.textContent = err.message;
        statusEl.className = 'form-status show err';
      }
    });
  }

  // ---------- Courses ----------
  function wireCourseForm() {
    const form = document.getElementById('course-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(form).entries());
      const statusEl = form.querySelector('.form-status');
      try {
        await window.NGDH_API.createCourse({
          title: fd.title,
          slug: fd.slug,
          description: fd.description,
          level: fd.level,
          durationWeeks: Number(fd.durationWeeks),
          priceCents: Math.round(Number(fd.priceKes || 0)) * 100,
        });
        statusEl.textContent = 'Course created — publish it below to make it visible on the site.';
        statusEl.className = 'form-status show ok';
        form.reset();
        loadCourses();
      } catch (err) {
        statusEl.textContent = err.message;
        statusEl.className = 'form-status show err';
      }
    });
  }

  async function loadCourses() {
    const loading = document.getElementById('courses-loading');
    const empty = document.getElementById('courses-empty');
    const table = document.getElementById('courses-table');
    const body = document.getElementById('courses-body');
    try {
      const courses = await window.NGDH_API.listAllCourses();
      loading.style.display = 'none';
      if (!courses.length) {
        table.style.display = 'none';
        empty.style.display = '';
        return;
      }
      empty.style.display = 'none';
      table.style.display = '';
      body.innerHTML = courses
        .map(
          (c) => `<tr>
            <td>${escapeHtml(c.title)}</td>
            <td><code>${escapeHtml(c.slug)}</code></td>
            <td>${escapeHtml(formatCourseLevel(c.level))}</td>
            <td>${c.durationWeeks}</td>
            <td>${c.isPublished ? statusPill('SUCCEEDED') : statusPill('PENDING')}</td>
            <td><button class="btn btn-xs ${c.isPublished ? 'btn-ghost' : 'btn-primary'}" data-toggle-publish="${c.id}" data-published="${c.isPublished}">${c.isPublished ? 'Unpublish' : 'Publish'}</button></td>
          </tr>`,
        )
        .join('');
      body.querySelectorAll('[data-toggle-publish]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-toggle-publish');
          const isPublished = btn.getAttribute('data-published') === 'true';
          btn.disabled = true;
          try {
            await window.NGDH_API.updateCourse(id, { isPublished: !isPublished });
            loadCourses();
          } catch (err) {
            alert(err.message);
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      loading.textContent = 'Could not load courses: ' + err.message;
    }
  }

  function wireTrainerAssignmentForm() {
    const form = document.getElementById('trainer-assignment-form');
    const courseSelect = form.elements.courseId;
    const trainerSelect = form.elements.trainerIds;
    const status = form.querySelector('.form-status');
    let courses = [];

    Promise.all([window.NGDH_API.listAllCourses(), window.NGDH_API.listTrainers()])
      .then(([loadedCourses, trainers]) => {
        courses = loadedCourses;
        courseSelect.replaceChildren(...courses.map((course) => new Option(course.title, course.id)));
        trainerSelect.replaceChildren(
          ...trainers.map((trainer) => new Option(`${trainer.fullName} · ${trainer.email}`, trainer.id)),
        );
        if (!trainers.length) {
          status.textContent = 'Invite trainers from Team invitations before assigning courses.';
          status.className = 'form-status show';
        }
        syncAssignedTrainers();
      })
      .catch((err) => {
        status.textContent = `Could not load courses or trainers: ${err.message}`;
        status.className = 'form-status show err';
      });

    courseSelect.addEventListener('change', syncAssignedTrainers);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        const selectedTrainerIds = Array.from(trainerSelect.selectedOptions, (option) => option.value);
        await window.NGDH_API.setCourseTrainers(courseSelect.value, selectedTrainerIds);
        status.textContent = 'Trainer assignments saved.';
        status.className = 'form-status show ok';
        courses = await window.NGDH_API.listAllCourses();
        syncAssignedTrainers();
      } catch (err) {
        status.textContent = `Could not save trainer assignments: ${err.message}`;
        status.className = 'form-status show err';
      } finally {
        button.disabled = false;
      }
    });

    function syncAssignedTrainers() {
      const course = courses.find((item) => item.id === courseSelect.value);
      if (!course) return;
      const assigned = new Set((course.trainers || []).map((trainer) => trainer.id));
      for (const option of trainerSelect.options) option.selected = assigned.has(option.value);
    }
  }

  function wireEventForm() {
    const form = document.getElementById('event-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const values = Object.fromEntries(new FormData(form).entries());
      const status = form.querySelector('.form-status');
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        await window.NGDH_API.createEvent({
          title: values.title.trim(),
          category: values.category.trim(),
          description: values.description.trim(),
          startsAt: new Date(values.startsAt).toISOString(),
          endsAt: values.endsAt ? new Date(values.endsAt).toISOString() : undefined,
          location: values.location.trim() || undefined,
          imageUrl: values.imageUrl.trim() || undefined,
          registrationUrl: values.registrationUrl.trim() || undefined,
          isPublished: form.elements.isPublished.checked,
        });
        form.reset();
        status.textContent = 'Event created.';
        status.className = 'form-status show ok';
        await loadEvents();
      } catch (err) {
        status.textContent = err.message || 'Could not create event';
        status.className = 'form-status show err';
      } finally {
        button.disabled = false;
      }
    });
  }

  async function loadEvents() {
    const loading = document.getElementById('events-loading');
    const empty = document.getElementById('events-empty');
    const table = document.getElementById('events-table');
    const body = document.getElementById('events-body');
    try {
      const events = await window.NGDH_API.listAllEvents();
      loading.style.display = 'none';
      if (!events.length) {
        table.style.display = 'none';
        empty.style.display = '';
        return;
      }
      empty.style.display = 'none';
      table.style.display = '';
      body.innerHTML = events.map((event) => `
        <tr>
          <td>${escapeHtml(event.title)} <span class="muted">${escapeHtml(event.category)}</span></td>
          <td>${fmtDate(event.startsAt)}</td>
          <td>${escapeHtml(event.location || '—')}</td>
          <td>${event.isPublished ? statusPill('SUCCEEDED') : statusPill('PENDING')}</td>
          <td><button class="btn btn-xs ${event.isPublished ? 'btn-ghost' : 'btn-primary'}" data-toggle-event="${event.id}" data-published="${event.isPublished}">${event.isPublished ? 'Unpublish' : 'Publish'}</button></td>
        </tr>
      `).join('');
      body.querySelectorAll('[data-toggle-event]').forEach((button) => {
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            await window.NGDH_API.updateEvent(button.dataset.toggleEvent, {
              isPublished: button.dataset.published !== 'true',
            });
            await loadEvents();
          } catch (err) {
            alert(err.message);
            button.disabled = false;
          }
        });
      });
    } catch (err) {
      loading.textContent = `Could not load events: ${err.message}`;
    }
  }

  function wireStaffInviteForm() {
    const form = document.getElementById('staff-invite-form');
    if (currentRole !== 'SUPER_ADMIN') form.querySelector('[data-super-admin-only]').remove();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const values = Object.fromEntries(new FormData(form).entries());
      const status = form.querySelector('.form-status');
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      button.textContent = 'Sending invitation…';
      try {
        const result = await window.NGDH_API.inviteStaff({
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          phone: values.phone.trim() || undefined,
          role: values.role,
        });
        form.reset();
        status.textContent = `Invitation sent to ${result.email}. The link expires in 48 hours.`;
        status.className = 'form-status show ok';
      } catch (err) {
        status.textContent = err.message || 'Could not send staff invitation';
        status.className = 'form-status show err';
      } finally {
        button.disabled = false;
        button.textContent = 'Send invitation';
      }
    });
  }

  // ---------- Enrollments (progress update) ----------
  function wireProgressForm() {
    const form = document.getElementById('progress-form');
    const statusEl = document.getElementById('progress-status');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(form).entries());
      try {
        const updated = await window.NGDH_API.updateEnrollmentProgress(fd.enrollmentId, Number(fd.progressPct));
        statusEl.textContent = `Updated — status is now ${updated.status}${updated.status === 'COMPLETED' ? ' (certificate issued)' : ''}.`;
        statusEl.className = 'form-status show ok';
        form.reset();
      } catch (err) {
        statusEl.textContent = err.message;
        statusEl.className = 'form-status show err';
      }
    });
  }

  // ---------- Certificates (revoke) ----------
  function wireRevokeForm() {
    const form = document.getElementById('revoke-form');
    const statusEl = document.getElementById('revoke-status');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(form).entries());
      try {
        await window.NGDH_API.revokeCertificate(fd.certId, fd.reason);
        statusEl.textContent = 'Certificate revoked.';
        statusEl.className = 'form-status show ok';
        form.reset();
      } catch (err) {
        statusEl.textContent = err.message;
        statusEl.className = 'form-status show err';
      }
    });
  }

  // ---------- Donations ----------
  async function loadDonations() {
    const loading = document.getElementById('donations-loading');
    const table = document.getElementById('donations-table');
    const body = document.getElementById('donations-body');
    try {
      const result = await window.NGDH_API.listDonations();
      loading.style.display = 'none';

      table.insertAdjacentHTML(
        'beforebegin',
        `<div class="card" style="margin-bottom:16px;max-width:480px;">
          <h4 style="font-size:14px;margin-bottom:10px;">Reconcile a manual donation</h4>
          <form id="reconcile-form" class="field-row" style="align-items:flex-end;">
            <div class="field"><label>Donation ID</label><input name="donationId" required /></div>
            <button class="btn btn-primary" type="submit" style="height:44px;">Mark as received</button>
          </form>
          <div class="form-status" id="reconcile-status" role="status" aria-live="polite"></div>
        </div>`,
      );
      document.getElementById('reconcile-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        const statusEl = document.getElementById('reconcile-status');
        try {
          const r = await window.NGDH_API.reconcileDonation(fd.donationId);
          statusEl.textContent = `Marked as received. Receipt: ${r.receiptNumber}`;
          statusEl.className = 'form-status show ok';
          e.target.reset();
          loadDonationsTable(result.items);
        } catch (err) {
          statusEl.textContent = err.message;
          statusEl.className = 'form-status show err';
        }
      });

      loadDonationsTable(result.items);
    } catch (err) {
      loading.textContent = 'Could not load donations: ' + err.message;
    }

    function loadDonationsTable(items) {
      if (!items.length) {
        if (!table.parentElement.querySelector('.empty-state')) {
          table.insertAdjacentHTML('beforebegin', '<div class="empty-state">No donations recorded yet.</div>');
        }
        return;
      }
      table.style.display = '';
      body.innerHTML = items
        .map(
          (d) => `<tr>
            <td>${fmtDate(d.createdAt)}</td>
            <td>${d.isAnonymousPublic ? 'Anonymous' : escapeHtml(d.donorName || d.donorEmail)}</td>
            <td>${fmtKes(d.amountCents)}</td>
            <td>${escapeHtml(d.frequency)}</td>
            <td>${escapeHtml(d.provider)}</td>
            <td>${statusPill(d.status)}</td>
            <td>
              ${d.status === 'PENDING' && d.provider === 'MANUAL' ? `<button class="btn btn-primary btn-xs" data-quick-reconcile="${d.id}">Mark received</button>` : ''}
              ${d.status === 'SUCCEEDED' ? `<button class="btn btn-ghost btn-xs" data-refund="${d.id}" data-amount="${d.amountCents}" style="border-color:#c22a2a;color:#c22a2a;">Refund</button>` : ''}
            </td>
          </tr>`,
        )
        .join('');
      body.querySelectorAll('[data-refund]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const full = fmtKes(Number(btn.getAttribute('data-amount')));
          if (!confirm(`Refund this donation in full (${full})? This cannot be undone.`)) return;
          btn.disabled = true;
          try {
            await window.NGDH_API.refundDonation(btn.getAttribute('data-refund'));
            loadDonations();
          } catch (err) {
            alert(err.message);
            btn.disabled = false;
          }
        });
      });
      body.querySelectorAll('[data-quick-reconcile]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            await window.NGDH_API.reconcileDonation(btn.getAttribute('data-quick-reconcile'));
            loadDonations();
          } catch (err) {
            alert(err.message);
            btn.disabled = false;
          }
        });
      });
    }
  }

  // ---------- Contact messages ----------
  async function loadContact() {
    const loading = document.getElementById('contact-loading');
    const table = document.getElementById('contact-table');
    const body = document.getElementById('contact-body');
    try {
      const messages = await window.NGDH_API.listContactMessages();
      loading.style.display = 'none';
      if (!messages.length) {
        loading.insertAdjacentHTML('afterend', '<div class="empty-state">No messages yet.</div>');
        return;
      }
      table.style.display = '';
      body.innerHTML = messages
        .map(
          (m) => `<tr>
            <td>${escapeHtml(m.name)}</td>
            <td>${escapeHtml(m.email)}</td>
            <td>${escapeHtml(m.subject)}</td>
            <td class="wrap-cell">${escapeHtml(m.message)}</td>
            <td>${statusPill(m.status)}</td>
            <td>
              <select data-contact-status="${m.id}">
                <option value="NEW" ${m.status === 'NEW' ? 'selected' : ''}>New</option>
                <option value="IN_PROGRESS" ${m.status === 'IN_PROGRESS' ? 'selected' : ''}>In progress</option>
                <option value="RESOLVED" ${m.status === 'RESOLVED' ? 'selected' : ''}>Resolved</option>
              </select>
            </td>
          </tr>`,
        )
        .join('');
      body.querySelectorAll('[data-contact-status]').forEach((sel) => {
        sel.addEventListener('change', async () => {
          try {
            await window.NGDH_API.updateContactStatus(sel.getAttribute('data-contact-status'), sel.value);
          } catch (err) {
            alert(err.message);
          }
        });
      });
    } catch (err) {
      loading.textContent = 'Could not load contact messages: ' + err.message;
    }
  }

  // ---------- Volunteer applications ----------
  async function loadVolunteers() {
    const loading = document.getElementById('volunteers-loading');
    const table = document.getElementById('volunteers-table');
    const body = document.getElementById('volunteers-body');
    try {
      const apps = await window.NGDH_API.listVolunteerApplications();
      loading.style.display = 'none';
      if (!apps.length) {
        loading.insertAdjacentHTML('afterend', '<div class="empty-state">No applications yet.</div>');
        return;
      }
      table.style.display = '';
      body.innerHTML = apps
        .map(
          (a) => `<tr>
            <td>${escapeHtml(a.fullName)}</td>
            <td>${escapeHtml(a.email)}</td>
            <td>${escapeHtml(a.phone)}</td>
            <td>${escapeHtml(a.role)}</td>
            <td class="wrap-cell">${escapeHtml(a.skills)}</td>
            <td>${statusPill(a.status)}</td>
            <td>
              <select data-volunteer-status="${a.id}">
                <option value="NEW" ${a.status === 'NEW' ? 'selected' : ''}>New</option>
                <option value="REVIEWING" ${a.status === 'REVIEWING' ? 'selected' : ''}>Reviewing</option>
                <option value="ACCEPTED" ${a.status === 'ACCEPTED' ? 'selected' : ''}>Accepted</option>
                <option value="DECLINED" ${a.status === 'DECLINED' ? 'selected' : ''}>Declined</option>
              </select>
            </td>
          </tr>`,
        )
        .join('');
      body.querySelectorAll('[data-volunteer-status]').forEach((sel) => {
        sel.addEventListener('change', async () => {
          try {
            await window.NGDH_API.updateVolunteerStatus(sel.getAttribute('data-volunteer-status'), sel.value);
          } catch (err) {
            alert(err.message);
          }
        });
      });
    } catch (err) {
      loading.textContent = 'Could not load volunteer applications: ' + err.message;
    }
  }

  // ---------- Newsletter ----------
  async function loadNewsletter() {
    const loading = document.getElementById('newsletter-loading');
    const table = document.getElementById('newsletter-table');
    const body = document.getElementById('newsletter-body');
    try {
      const subs = await window.NGDH_API.listNewsletterSubscribers();
      loading.style.display = 'none';
      if (!subs.length) {
        loading.insertAdjacentHTML('afterend', '<div class="empty-state">No subscribers yet.</div>');
        return;
      }
      table.style.display = '';
      body.innerHTML = subs.map((s) => `<tr><td>${escapeHtml(s.email)}</td><td>${fmtDate(s.subscribedAt)}</td></tr>`).join('');
    } catch (err) {
      loading.textContent = 'Could not load subscribers: ' + err.message;
    }
  }

  // ---------- Certificates (pending approval / sign-off) ----------
  async function loadPendingCertificates() {
    const loading = document.getElementById('pending-certs-loading');
    const table = document.getElementById('pending-certs-table');
    const body = document.getElementById('pending-certs-body');
    try {
      const pending = await window.NGDH_API.listPendingCertificates();
      loading.style.display = 'none';
      if (!pending.length) {
        if (!table.parentElement.querySelector('.empty-state')) {
          table.insertAdjacentHTML('beforebegin', '<div class="empty-state">Nothing awaiting sign-off right now.</div>');
        }
        return;
      }
      table.style.display = '';
      body.innerHTML = pending
        .map(
          (c) => `<tr>
            <td>${escapeHtml(c.user.fullName)}<br><span class="muted" style="font-size:11.5px;">${escapeHtml(c.user.email)}</span></td>
            <td>${escapeHtml(c.enrollment.course.title)}</td>
            <td>${c.enrollment.progressPct}%</td>
            <td><code>${escapeHtml(c.verificationCode)}</code></td>
            <td>${fmtDate(c.issuedAt)}</td>
            <td><button class="btn btn-primary btn-xs" data-approve="${c.id}">Verify &amp; Sign</button></td>
          </tr>`,
        )
        .join('');
      body.querySelectorAll('[data-approve]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const signatoryName = prompt("Your name (as it should appear on the certificate)?");
          if (!signatoryName) return;
          const signatoryTitle = prompt('Your title (e.g. "Programme Director")?');
          if (!signatoryTitle) return;
          btn.disabled = true;
          btn.textContent = 'Verifying & signing…';
          try {
            await window.NGDH_API.approveCertificate(btn.getAttribute('data-approve'), signatoryName, signatoryTitle);
            loadPendingCertificates();
          } catch (err) {
            alert(err.message);
            btn.disabled = false;
            btn.textContent = 'Verify & Sign';
          }
        });
      });
    } catch (err) {
      loading.textContent = 'Could not load pending certificates: ' + err.message;
    }
  }

  // ---------- Blog ----------
  function wireBlogForm() {
    const form = document.getElementById('blog-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(form).entries());
      const statusEl = form.querySelector('.form-status');
      try {
        await window.NGDH_API.createBlogPost({
          title: fd.title,
          slug: fd.slug,
          excerpt: fd.excerpt,
          contentHtml: fd.contentHtml,
          category: fd.category || undefined,
          coverImageUrl: fd.coverImageUrl || undefined,
        });
        statusEl.textContent = 'Saved as a draft — publish it in the table below.';
        statusEl.className = 'form-status show ok';
        form.reset();
        loadBlogPosts();
      } catch (err) {
        statusEl.textContent = err.message;
        statusEl.className = 'form-status show err';
      }
    });

    document.getElementById('sync-blog-btn').addEventListener('click', async () => {
      const statusEl = document.getElementById('sync-status');
      statusEl.innerHTML = '<div class="spinner-row" style="padding:0;">Syncing from TechBlog AI…</div>';
      try {
        const result = await window.NGDH_API.triggerBlogSync();
        statusEl.innerHTML = `<p style="margin:0;font-size:13px;color:#1a8f4e;">Done — ${result.created} new, ${result.updated} updated, ${result.skipped} unchanged.</p>`;
        loadBlogPosts();
      } catch (err) {
        statusEl.innerHTML = `<p style="margin:0;font-size:13px;color:#c22a2a;">${escapeHtml(err.message)}</p>`;
      }
    });
  }

  async function loadBlogPosts() {
    const loading = document.getElementById('blog-loading');
    const table = document.getElementById('blog-table');
    const body = document.getElementById('blog-body');
    try {
      const posts = await window.NGDH_API.listAllBlogPosts();
      loading.style.display = 'none';
      if (!posts.length) {
        if (!table.parentElement.querySelector('.empty-state')) {
          table.insertAdjacentHTML('beforebegin', '<div class="empty-state">No posts yet.</div>');
        }
        return;
      }
      table.style.display = '';
      body.innerHTML = posts
        .map(
          (p) => `<tr>
            <td>${escapeHtml(p.title)}</td>
            <td>${p.source === 'EXTERNAL' ? statusPill('NEW') : statusPill('SUCCEEDED')} <span class="muted" style="font-size:11px;">${escapeHtml(p.source)}</span></td>
            <td>${escapeHtml(p.category || '—')}</td>
            <td>${p.isPublished ? statusPill('SUCCEEDED') : statusPill('PENDING')}</td>
            <td>${p.source === 'NGDH' ? `<button class="btn btn-xs ${p.isPublished ? 'btn-ghost' : 'btn-primary'}" data-toggle-post="${p.id}" data-published="${p.isPublished}">${p.isPublished ? 'Unpublish' : 'Publish'}</button>` : ''}</td>
          </tr>`,
        )
        .join('');
      body.querySelectorAll('[data-toggle-post]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const isPublished = btn.getAttribute('data-published') === 'true';
          btn.disabled = true;
          try {
            await window.NGDH_API.updateBlogPost(btn.getAttribute('data-toggle-post'), { isPublished: !isPublished });
            loadBlogPosts();
          } catch (err) {
            alert(err.message);
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      loading.textContent = 'Could not load posts: ' + err.message;
    }
  }

  // ---------- Newsletter digest ----------
  function wireDigestButtons() {
    document.getElementById('preview-digest-btn').addEventListener('click', async () => {
      const statusEl = document.getElementById('digest-status');
      const previewEl = document.getElementById('digest-preview');
      try {
        const result = await window.NGDH_API.previewNewsletterDigest();
        if (!result) {
          statusEl.innerHTML = '<p style="margin:0;font-size:13px;">No new posts since the last digest — nothing to preview.</p>';
          previewEl.style.display = 'none';
          return;
        }
        previewEl.innerHTML = result.html;
        previewEl.style.display = 'block';
        statusEl.textContent = '';
      } catch (err) {
        statusEl.innerHTML = `<p style="margin:0;font-size:13px;color:#c22a2a;">${escapeHtml(err.message)}</p>`;
      }
    });

    document.getElementById('send-digest-btn').addEventListener('click', async () => {
      if (!confirm('Send the newsletter digest to every active subscriber now?')) return;
      const statusEl = document.getElementById('digest-status');
      statusEl.innerHTML = '<div class="spinner-row" style="padding:0;">Sending…</div>';
      try {
        const result = await window.NGDH_API.sendNewsletterDigest();
        if (!result.sent) {
          statusEl.innerHTML = `<p style="margin:0;font-size:13px;">${escapeHtml(result.reason)}</p>`;
        } else {
          statusEl.innerHTML = `<p style="margin:0;font-size:13px;color:#1a8f4e;">Sent to ${result.recipientCount} subscriber(s) with ${result.postCount} post(s).</p>`;
        }
      } catch (err) {
        statusEl.innerHTML = `<p style="margin:0;font-size:13px;color:#c22a2a;">${escapeHtml(err.message)}</p>`;
      }
    });
  }

  // ---------- LMS: lessons, quizzes, grading ----------
  function wireLmsForms() {
    const lessonForm = document.getElementById('lesson-form');
    lessonForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(lessonForm).entries());
      const statusEl = document.getElementById('lesson-status');
      try {
        const lesson = await window.NGDH_API.createLesson({
          courseId: fd.courseId,
          title: fd.title,
          contentHtml: fd.contentHtml,
          order: Number(fd.order || 0),
        });
        statusEl.textContent = `Created — Lesson ID: ${lesson.id} (publish it via PATCH /lessons/${lesson.id} with isPublished: true, or through the API once a publish toggle is added here).`;
        statusEl.className = 'form-status show ok';
        lessonForm.reset();
      } catch (err) {
        statusEl.textContent = err.message;
        statusEl.className = 'form-status show err';
      }
    });

    const quizForm = document.getElementById('quiz-form');
    quizForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(quizForm).entries());
      const statusEl = document.getElementById('quiz-status');
      let questions;
      try {
        questions = JSON.parse(fd.questions);
      } catch {
        statusEl.textContent = 'Questions must be valid JSON — see the format hint above.';
        statusEl.className = 'form-status show err';
        return;
      }
      try {
        const quiz = await window.NGDH_API.createQuiz({
          lessonId: fd.lessonId,
          title: fd.title,
          passScorePct: Number(fd.passScorePct || 70),
          questions,
        });
        statusEl.textContent = `Quiz created with ${quiz.questions.length} question(s).`;
        statusEl.className = 'form-status show ok';
        quizForm.reset();
      } catch (err) {
        statusEl.textContent = err.message;
        statusEl.className = 'form-status show err';
      }
    });

    document.getElementById('load-submissions-btn').addEventListener('click', async () => {
      const assignmentId = document.getElementById('grade-assignment-id').value.trim();
      const list = document.getElementById('submissions-list');
      if (!assignmentId) return;
      list.innerHTML = '<div class="spinner-row">Loading…</div>';
      try {
        const submissions = await window.NGDH_API.listSubmissions(assignmentId);
        if (!submissions.length) {
          list.innerHTML = '<div class="empty-state">No submissions yet.</div>';
          return;
        }
        list.innerHTML = submissions
          .map(
            (s) => `<div class="card" style="margin-bottom:10px;padding:16px;">
              <p style="font-size:13.5px;margin:0 0 6px;"><strong>${escapeHtml(s.user.fullName)}</strong> (${escapeHtml(s.user.email)}) — ${statusPill(s.status)}</p>
              ${s.contentText ? `<p style="font-size:13px;margin:0 0 10px;">${escapeHtml(s.contentText)}</p>` : ''}
              ${s.fileUrl ? `<p style="font-size:13px;"><a href="${escapeHtml(s.fileUrl)}" target="_blank" rel="noopener">View submitted file</a></p>` : ''}
              <div class="field-row" style="align-items:flex-end;">
                <div class="field"><label>Score</label><input type="number" min="0" data-grade-score="${s.id}" value="${s.score ?? ''}" /></div>
                <button class="btn btn-primary btn-xs" data-grade-submit="${s.id}" style="height:38px;">Save grade</button>
              </div>
            </div>`,
          )
          .join('');
        list.querySelectorAll('[data-grade-submit]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-grade-submit');
            const score = Number(document.querySelector(`[data-grade-score="${id}"]`).value);
            btn.disabled = true;
            try {
              await window.NGDH_API.gradeSubmission(id, { score, status: 'GRADED' });
              btn.textContent = 'Saved ✓';
            } catch (err) {
              alert(err.message);
              btn.disabled = false;
            }
          });
        });
      } catch (err) {
        list.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
      }
    });
  }

  // ---------- Email campaigns ----------
  function wireCampaigns() {
    const form = document.getElementById('campaign-form');
    const audience = document.getElementById('campaign-audience');
    const roleField = document.getElementById('campaign-role-field');
    const courseField = document.getElementById('campaign-course-field');
    const roleSelect = document.getElementById('campaign-role');
    const courseSelect = document.getElementById('campaign-course');

    roleSelect.innerHTML = ALL_ROLES.map((r) => `<option value="${r}">${r}</option>`).join('');
    window.NGDH_API.listAllCourses()
      .then((courses) => {
        courseSelect.innerHTML = courses.map((c) => `<option value="${c.id}">${escapeHtml(c.title)}</option>`).join('');
      })
      .catch(() => {});

    audience.addEventListener('change', () => {
      roleField.style.display = audience.value === 'ROLE' ? '' : 'none';
      courseField.style.display = audience.value === 'COURSE_ENROLLEES' ? '' : 'none';
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(form).entries());
      const statusEl = document.getElementById('campaign-status');
      const payload = { name: fd.name, subject: fd.subject, bodyHtml: fd.bodyHtml, audience: fd.audience };
      if (fd.audience === 'ROLE') payload.audienceRole = fd.audienceRole;
      if (fd.audience === 'COURSE_ENROLLEES') payload.audienceCourseId = fd.audienceCourseId;
      try {
        await window.NGDH_API.createCampaign(payload);
        statusEl.textContent = 'Draft saved. Preview it and send yourself a test before sending.';
        statusEl.className = 'form-status show ok';
        form.reset();
        roleField.style.display = 'none';
        courseField.style.display = 'none';
        loadCampaigns();
      } catch (err) {
        statusEl.textContent = err.message;
        statusEl.className = 'form-status show err';
      }
    });

    loadCampaigns();
  }

  async function loadCampaigns() {
    const loading = document.getElementById('campaigns-loading');
    const table = document.getElementById('campaigns-table');
    const body = document.getElementById('campaigns-body');
    try {
      const campaigns = await window.NGDH_API.listCampaigns();
      loading.style.display = 'none';
      if (!campaigns.length) {
        if (!table.parentElement.querySelector('.empty-state')) {
          table.insertAdjacentHTML('beforebegin', '<div class="empty-state">No campaigns yet.</div>');
        }
        return;
      }
      table.parentElement.querySelector('.empty-state')?.remove();
      table.style.display = '';
      body.innerHTML = campaigns
        .map((c) => {
          const delivered = c.status === 'DRAFT' ? '—' : `${c.sentCount} of ${c.recipientCount}${c.failedCount ? ` (${c.failedCount} failed)` : ''}`;
          const actions =
            c.status === 'DRAFT'
              ? `<div class="table-actions">
                   <button class="btn btn-ghost btn-xs" data-campaign-preview="${c.id}">Preview</button>
                   <button class="btn btn-ghost btn-xs" data-campaign-test="${c.id}">Send test</button>
                   <button class="btn btn-primary btn-xs" data-campaign-send="${c.id}">Send</button>
                 </div>`
              : '';
          return `<tr><td>${escapeHtml(c.name)}<br><span class="muted" style="font-size:11.5px;">${escapeHtml(c.subject)}</span></td>
            <td>${escapeHtml(c.audience.replace(/_/g, ' '))}</td>
            <td>${statusPill(c.status === 'SENT' ? 'SUCCEEDED' : c.status === 'FAILED' ? 'FAILED' : 'PENDING')} <span class="muted" style="font-size:11px;">${escapeHtml(c.status)}</span></td>
            <td>${delivered}</td><td>${actions}</td></tr>`;
        })
        .join('');

      body.querySelectorAll('[data-campaign-preview]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          try {
            const p = await window.NGDH_API.previewCampaign(btn.getAttribute('data-campaign-preview'));
            document.getElementById('campaign-preview-title').textContent = `Preview — ${p.subject} (would go to ${p.recipientCount} recipient${p.recipientCount === 1 ? '' : 's'})`;
            document.getElementById('campaign-preview-frame').srcdoc = p.html;
            document.getElementById('campaign-preview').style.display = 'block';
          } catch (err) {
            alert(err.message);
          }
        }),
      );
      body.querySelectorAll('[data-campaign-test]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          const to = prompt('Send a test copy to which email address?');
          if (!to) return;
          try {
            await window.NGDH_API.sendCampaignTest(btn.getAttribute('data-campaign-test'), to.trim());
            alert('Test email sent.');
          } catch (err) {
            alert(err.message);
          }
        }),
      );
      body.querySelectorAll('[data-campaign-send]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          if (!confirm('Send this campaign to its whole audience now? This cannot be undone.')) return;
          btn.disabled = true;
          btn.textContent = 'Sending…';
          try {
            const result = await window.NGDH_API.sendCampaign(btn.getAttribute('data-campaign-send'));
            alert(`Done — delivered ${result.sentCount} of ${result.recipientCount}${result.failedCount ? `, ${result.failedCount} failed` : ''}.`);
          } catch (err) {
            alert(err.message);
          }
          loadCampaigns();
        }),
      );
    } catch (err) {
      loading.textContent = 'Could not load campaigns: ' + err.message;
    }
  }

  // ---------- Users (super admin only) ----------
  async function loadUsers() {
    const loading = document.getElementById('users-loading');
    const table = document.getElementById('users-table');
    const body = document.getElementById('users-body');
    try {
      const result = await window.NGDH_API.listUsers();
      loading.style.display = 'none';
      if (!result.items.length) {
        loading.insertAdjacentHTML('afterend', '<div class="empty-state">No users found.</div>');
        return;
      }
      table.style.display = '';
      body.innerHTML = result.items
        .map(
          (u) => `<tr>
            <td>${escapeHtml(u.fullName)}</td>
            <td>${escapeHtml(u.email)}</td>
            <td>
              <select data-role-select="${u.id}">
                ${ALL_ROLES.map((r) => `<option value="${r}" ${r === u.role ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
            </td>
            <td>${u.archivedAt ? statusPill('ARCHIVED') : u.isActive ? statusPill('SUCCEEDED') : statusPill('FAILED')}</td>
            <td>${fmtDate(u.createdAt)}</td>
            <td>${u.isActive && u.id !== currentUserId ? `<button class="btn btn-ghost btn-xs" data-deactivate="${u.id}" style="border-color:#c22a2a;color:#c22a2a;">Deactivate</button>` : ''}
              ${!u.archivedAt && u.id !== currentUserId ? `<button class="btn btn-ghost btn-xs" data-archive="${u.id}" style="border-color:#7c2d12;color:#7c2d12;">Archive</button>` : ''}</td>
          </tr>`,
        )
        .join('');
      body.querySelectorAll('[data-role-select]').forEach((sel) => {
        sel.addEventListener('change', async () => {
          if (!confirm(`Change this user's role to ${sel.value}?`)) {
            loadUsers();
            return;
          }
          try {
            await window.NGDH_API.updateUserRole(sel.getAttribute('data-role-select'), sel.value);
          } catch (err) {
            alert(err.message);
            loadUsers();
          }
        });
      });
      body.querySelectorAll('[data-deactivate]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Deactivate this user now? This immediately blocks access and revokes active sessions.')) return;
          btn.disabled = true;
          try {
            await window.NGDH_API.deactivateUser(btn.getAttribute('data-deactivate'));
            loadUsers();
          } catch (err) {
            alert(err.message);
            btn.disabled = false;
          }
        });
        body.querySelectorAll('[data-archive]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            if (!confirm('Archive this account? Login will be disabled, but learning, certificate, donation, and audit records will be retained. This cannot be undone from this screen.')) return;
            btn.disabled = true;
            try {
              await window.NGDH_API.archiveUser(btn.getAttribute('data-archive'));
              loadUsers();
            } catch (err) {
              alert(err.message);
              btn.disabled = false;
            }
          });
        });
      });
    } catch (err) {
      loading.textContent = 'Could not load users: ' + err.message;
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
