(function () {
  'use strict';

  const STAFF_ROLES = ['SUPER_ADMIN', 'ADMINISTRATOR', 'FINANCE', 'TRAINER'];
  const ALL_ROLES = ['SUPER_ADMIN', 'ADMINISTRATOR', 'FINANCE', 'TRAINER', 'VOLUNTEER', 'STUDENT', 'PARENT', 'CORPORATE_PARTNER', 'GUEST'];

  const fmtKes = (cents) => `KES ${(cents / 100).toLocaleString()}`;
  const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function statusPill(status) {
    const map = {
      NEW: 'pill-info', IN_PROGRESS: 'pill-warn', RESOLVED: 'pill-success', REVIEWING: 'pill-warn',
      ACCEPTED: 'pill-success', DECLINED: 'pill-danger', SUCCEEDED: 'pill-success', FAILED: 'pill-danger',
      PENDING: 'pill-neutral',
    };
    return `<span class="pill ${map[status] || 'pill-neutral'}">${escapeHtml(status)}</span>`;
  }

  let currentRole = null;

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
    if (!STAFF_ROLES.includes(me.role)) {
      window.location.href = 'portal-student.html';
      return;
    }
    currentRole = me.role;

    document.getElementById('welcome-heading').textContent = `Admin Console — ${me.fullName.split(' ')[0]}`;
    document.getElementById('who-line').textContent = `${me.email} · ${me.role}`;
    document.getElementById('logout-btn').addEventListener('click', async () => {
      await window.NGDH_API.logout();
      window.location.href = 'index.html';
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

    wireCourseForm();
    wireProgressForm();
    wireRevokeForm();
    loadCourses();
    loadDonations();
    loadContact();
    loadVolunteers();
    loadNewsletter();
    if (me.role === 'SUPER_ADMIN') loadUsers();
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
    const table = document.getElementById('courses-table');
    const body = document.getElementById('courses-body');
    try {
      const courses = await window.NGDH_API.listAllCourses();
      loading.style.display = 'none';
      if (!courses.length) {
        loading.insertAdjacentHTML('afterend', '<div class="empty-state">No courses yet — create one above.</div>');
        return;
      }
      table.style.display = '';
      body.innerHTML = courses
        .map(
          (c) => `<tr>
            <td>${escapeHtml(c.title)}</td>
            <td><code>${escapeHtml(c.slug)}</code></td>
            <td>${escapeHtml(c.level)}</td>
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
            <td>${d.status === 'PENDING' && d.provider === 'MANUAL' ? `<button class="btn btn-primary btn-xs" data-quick-reconcile="${d.id}">Mark received</button>` : ''}</td>
          </tr>`,
        )
        .join('');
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
            <td>${u.isActive ? statusPill('SUCCEEDED') : statusPill('FAILED')}</td>
            <td>${fmtDate(u.createdAt)}</td>
            <td>${u.isActive ? `<button class="btn btn-ghost btn-xs" data-deactivate="${u.id}" style="border-color:#c22a2a;color:#c22a2a;">Deactivate</button>` : ''}</td>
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
          if (!confirm('Deactivate this user? They will no longer be able to log in.')) return;
          btn.disabled = true;
          try {
            await window.NGDH_API.deactivateUser(btn.getAttribute('data-deactivate'));
            loadUsers();
          } catch (err) {
            alert(err.message);
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      loading.textContent = 'Could not load users: ' + err.message;
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
