(function () {
  'use strict';

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));

  function renderApplication(application) {
    const root = document.getElementById('volunteer-application');
    if (!application) {
      root.innerHTML = 'No volunteer application is linked to this account yet. If you have applied using another email, contact our team to update your account.';
      return;
    }
    root.innerHTML = `<p><strong>Status:</strong> ${escapeHtml(application.status.replace(/_/g, ' '))}</p>
      <p><strong>Area of interest:</strong> ${escapeHtml(application.role)}</p>
      <p><strong>Skills:</strong> ${escapeHtml(application.skills)}</p>
      <p><strong>Availability:</strong> ${escapeHtml(application.availability)}</p>
      <p class="muted" style="font-size:12px;">Applied ${new Date(application.createdAt).toLocaleDateString()}</p>`;
  }

  async function loadEvents() {
    const root = document.getElementById('volunteer-events');
    try {
      const events = await window.NGDH_API.listEvents();
      root.innerHTML = events.length ? events.map((event) => `
        <article class="card event-card">
          ${event.imageUrl ? `<img class="event-photo" src="${escapeHtml(event.imageUrl)}" alt="" loading="lazy" />` : ''}
          <span class="tag">${escapeHtml(event.category)}</span>
          <h3>${escapeHtml(event.title)}</h3>
          <p>${escapeHtml(event.description)}</p>
          <div class="meta"><span>${escapeHtml(new Date(event.startsAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }))}</span></div>
          ${event.location ? `<div class="meta"><span>${escapeHtml(event.location)}</span></div>` : ''}
          ${event.registrationUrl ? `<a class="btn btn-ghost btn-xs" href="${escapeHtml(event.registrationUrl)}" target="_blank" rel="noopener noreferrer">Event details</a>` : ''}
        </article>`).join('') : '<div class="empty-state">No upcoming events are scheduled right now.</div>';
    } catch (error) {
      root.innerHTML = `<div class="empty-state">Could not load events: ${escapeHtml(error.message)}</div>`;
    }
  }

  async function init() {
    if (!await window.NGDH_API.restoreSession()) {
      window.location.href = 'portal-login.html';
      return;
    }
    try {
      const user = await window.NGDH_API.me();
      if (user.role !== 'VOLUNTEER') {
        const roleDashboards = {
          SUPER_ADMIN: 'portal-admin.html',
          ADMINISTRATOR: 'portal-admin.html',
          FINANCE: 'portal-admin.html',
          TRAINER: 'trainer-dashboard.html',
        };
        window.location.href = roleDashboards[user.role] || 'portal-student.html';
        return;
      }
      document.getElementById('welcome-heading').textContent = `Volunteer Dashboard — ${user.fullName.split(' ')[0]}`;
      document.getElementById('who-line').textContent = `${user.email} · Volunteer`;
      document.getElementById('logout-btn').addEventListener('click', async () => {
        await window.NGDH_API.logout();
        window.location.href = 'portal-login.html';
      });
      const [application] = await Promise.all([
        window.NGDH_API.myVolunteerApplication(),
        loadEvents(),
      ]);
      renderApplication(application);
    } catch {
      window.location.href = 'portal-login.html';
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
