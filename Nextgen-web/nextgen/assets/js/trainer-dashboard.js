(function () {
  'use strict';

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));

  function statusLabel(enrollment) {
    if (enrollment.certificate) {
      if (enrollment.certificate.status === 'ISSUED') return 'Certificate signed by admin';
      if (enrollment.certificate.status === 'PENDING_APPROVAL') return 'Awaiting admin review';
      return 'Certificate revoked';
    }
    return enrollment.status === 'COMPLETED' ? 'Complete' : 'In progress';
  }

  async function loadCourses() {
    const root = document.getElementById('trainer-courses');
    root.innerHTML = '<div class="spinner-row">Loading your courses…</div>';
    try {
      const courses = await window.NGDH_API.listMyTrainerCourses();
      if (!courses.length) {
        root.innerHTML = '<div class="empty-state">No courses are assigned to you yet. Contact an administrator to get started.</div>';
        return;
      }

      root.innerHTML = courses.map((course) => `
        <article class="card" style="margin-bottom:20px;">
          <h3 style="font-size:17px;margin-bottom:6px;">${escapeHtml(course.title)}</h3>
          <p class="muted" style="font-size:13px;margin:0 0 14px;">${course.enrollments.length} active or completed learners</p>
          ${course.enrollments.length ? `<div class="data-table-wrap"><table class="data-table">
            <thead><tr><th>Learner</th><th>Status</th><th>Progress</th><th>Certificate</th><th>Actions</th></tr></thead>
            <tbody>${course.enrollments.map((enrollment) => `
              <tr>
                <td>${escapeHtml(enrollment.user.fullName)}<br><span class="muted">${escapeHtml(enrollment.user.email)}</span></td>
                <td>${escapeHtml(enrollment.status)}</td>
                <td><form data-progress-form="${enrollment.id}" class="field-row" style="align-items:center;gap:8px;">
                  <input aria-label="Progress percentage" name="progressPct" type="number" min="0" max="100" required value="${enrollment.progressPct}" style="width:92px;" />
                  <button class="btn btn-ghost btn-xs" type="submit">Save</button>
                </form></td>
                <td>${escapeHtml(statusLabel(enrollment))}</td>
                <td>${enrollment.certificate ? '' : enrollment.status === 'COMPLETED' && enrollment.progressPct >= 100
                  ? `<button class="btn btn-primary btn-xs" data-certificate-request="${enrollment.id}">Request certificate</button>`
                  : '<span class="muted">Available after completion</span>'}</td>
              </tr>`).join('')}</tbody>
          </table></div>` : '<div class="empty-state">No active learners are enrolled in this course yet.</div>'}
          <div class="form-status" data-course-status="${course.id}" role="status" aria-live="polite"></div>
        </article>`).join('');

      root.querySelectorAll('[data-progress-form]').forEach((form) => {
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          const button = form.querySelector('[type="submit"]');
          button.disabled = true;
          try {
            await window.NGDH_API.updateEnrollmentProgress(form.dataset.progressForm, Number(form.elements.progressPct.value));
            await loadCourses();
          } catch (error) {
            showCourseStatus(form, error.message);
            button.disabled = false;
          }
        });
      });

      root.querySelectorAll('[data-certificate-request]').forEach((button) => {
        button.addEventListener('click', async () => {
          button.disabled = true;
          button.textContent = 'Requesting…';
          try {
            await window.NGDH_API.requestEnrollmentCertificate(button.dataset.certificateRequest);
            await loadCourses();
          } catch (error) {
            const row = button.closest('tr');
            row.querySelector('td:nth-child(4)').textContent = error.message;
            button.disabled = false;
            button.textContent = 'Request certificate';
          }
        });
      });
    } catch (error) {
      root.innerHTML = `<div class="empty-state">Could not load assigned courses: ${escapeHtml(error.message)}</div>`;
    }
  }

  function showCourseStatus(form, message) {
    const status = form.closest('.card').querySelector(`[data-course-status]`);
    status.textContent = message;
    status.className = 'form-status show err';
  }

  async function init() {
    if (!await window.NGDH_API.restoreSession()) {
      window.location.href = 'portal-login.html';
      return;
    }
    try {
      const user = await window.NGDH_API.me();
      if (user.role !== 'TRAINER') {
        const roleDashboards = {
          SUPER_ADMIN: 'portal-admin.html',
          ADMINISTRATOR: 'portal-admin.html',
          FINANCE: 'portal-admin.html',
          VOLUNTEER: 'volunteer-dashboard.html',
        };
        window.location.href = roleDashboards[user.role] || 'portal-student.html';
        return;
      }
      document.getElementById('welcome-heading').textContent = `Trainer Dashboard — ${user.fullName.split(' ')[0]}`;
      document.getElementById('who-line').textContent = `${user.email} · Trainer`;
      document.getElementById('logout-btn').addEventListener('click', async () => {
        await window.NGDH_API.logout();
        window.location.href = 'portal-login.html';
      });
      await loadCourses();
    } catch {
      window.location.href = 'portal-login.html';
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
