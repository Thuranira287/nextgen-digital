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
    const containers = ['upcoming-events', 'homepage-events']
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (!containers.length) return;
    try {
      const events = await window.NGDH_API.listEvents();
      if (!events.length) {
        containers.forEach((container) => {
          container.innerHTML = '<div class="empty-state">No upcoming events are scheduled yet. Check back soon.</div>';
        });
        return;
      }

      containers.forEach((container) => {
        const pageEvents = container.id === 'homepage-events' ? events.slice(0, 6) : events;
        container.innerHTML = pageEvents.map((event) => `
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
      });
      const eventSchema = document.createElement('script');
      eventSchema.type = 'application/ld+json';
      eventSchema.id = 'upcoming-events-schema';
      eventSchema.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': events.map((event) => ({
          '@type': 'Event',
          name: event.title,
          description: event.description,
          startDate: event.startsAt,
          ...(event.endsAt ? { endDate: event.endsAt } : {}),
          ...(event.location ? { location: { '@type': 'Place', name: event.location } } : {}),
          ...(event.imageUrl ? { image: event.imageUrl } : {}),
          eventStatus: 'https://schema.org/EventScheduled',
          organizer: { '@type': 'Organization', name: 'NextGen Digital Hub', url: 'https://nextgendigitalhub.netlify.app' },
        })),
      });
      document.head.appendChild(eventSchema);
    } catch (error) {
      containers.forEach((container) => {
        container.innerHTML = `<div class="empty-state">Could not load upcoming events: ${escapeHtml(error.message)}</div>`;
      });
    }
  });
})();
