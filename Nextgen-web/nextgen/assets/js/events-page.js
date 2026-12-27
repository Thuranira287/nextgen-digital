(function () {
  'use strict';

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));

  function formatDate(date) {
    return new Date(date).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const container = document.getElementById('upcoming-events');
    try {
      const events = await window.NGDH_API.listEvents();
      if (!events.length) {
        container.innerHTML = '<div class="empty-state">No upcoming events are scheduled yet. Check back soon.</div>';
        return;
      }

      container.innerHTML = events.map((event) => `
        <article class="card event-card reveal">
          ${event.imageUrl ? `<img class="event-photo" src="${escapeHtml(event.imageUrl)}" alt="" loading="lazy" />` : ''}
          <span class="tag">${escapeHtml(event.category)}</span>
          <h3>${escapeHtml(event.title)}</h3>
          <p>${escapeHtml(event.description)}</p>
          <div class="meta"><span>📅 ${escapeHtml(formatDate(event.startsAt))}</span></div>
          ${event.location ? `<div class="meta"><span>📍 ${escapeHtml(event.location)}</span></div>` : ''}
          ${event.registrationUrl ? `<a class="btn btn-ghost" style="margin-top:16px;" href="${escapeHtml(event.registrationUrl)}" target="_blank" rel="noopener noreferrer">Register</a>` : ''}
        </article>
      `).join('');
    } catch (error) {
      container.innerHTML = `<div class="empty-state">Could not load upcoming events: ${escapeHtml(error.message)}</div>`;
    }
  });
})();
