from build import page, SITE_URL

schema = {
    "@context": "https://schema.org",
    "@graph": [
        {
            "@type": "Event",
            "name": "Intro to AI Tools for Job Seekers",
            "startDate": "2026-09-06T09:00:00+03:00",
            "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
            "eventStatus": "https://schema.org/EventScheduled",
            "location": {"@type": "Place", "name": "NextGen Digital Hub — Nairobi", "address": "Nairobi, Kenya"},
            "organizer": {"@type": "Organization", "name": "NextGen Digital Hub", "url": SITE_URL},
            "description": "A free half-day session on using AI tools responsibly for job hunting and productivity.",
        },
        {
            "@type": "Event",
            "name": "Weekend Coding Bootcamp — Cohort 12",
            "startDate": "2026-09-20T09:00:00+03:00",
            "endDate": "2026-09-21T16:00:00+03:00",
            "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
            "eventStatus": "https://schema.org/EventScheduled",
            "location": {"@type": "Place", "name": "NextGen Digital Hub — Kisumu Satellite", "address": "Kisumu, Kenya"},
            "organizer": {"@type": "Organization", "name": "NextGen Digital Hub", "url": SITE_URL},
            "description": "An intensive two-day introduction to web development for absolute beginners.",
        },
        {
            "@type": "Event",
            "name": "Cyber Safety Day for Parents & Teachers",
            "startDate": "2026-10-03T09:00:00+03:00",
            "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
            "eventStatus": "https://schema.org/EventScheduled",
            "location": {"@type": "Place", "name": "Kiguma Secondary School", "address": "Kenya"},
            "organizer": {"@type": "Organization", "name": "NextGen Digital Hub", "url": SITE_URL},
            "description": "Practical guidance for keeping young people safe online, run with local schools.",
        },
    ],
}

def event_card(tag, title, desc, date, place, delay=0):
    style = f' style="transition-delay:.{delay}s"' if delay else ""
    return f"""<div class="card reveal"{style}>
      <span class="tag">{tag}</span>
      <h3>{title}</h3>
      <p>{desc}</p>
      <div class="meta"><span>📅 {date}</span><span>📍 {place}</span></div>
      <a class="btn btn-ghost" style="margin-top:16px;" href="contact.html">Register interest</a>
    </div>"""

content = f"""
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Events</div>
    <span class="eyebrow">Calendar</span>
    <h1>Events &amp; community sessions</h1>
    <p class="lede">Workshops, bootcamps, and community days — most are free and open to the public. Space is limited, so register ahead.</p>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head reveal"><span class="eyebrow">Upcoming</span><h2>What's next</h2></div>
    <div class="grid grid-3">
      {event_card("Workshop", "Intro to AI Tools for Job Seekers", "A free half-day session on using AI tools responsibly for job hunting and productivity.", "Sep 6, 2026", "Nairobi Hub")}
      {event_card("Bootcamp", "Weekend Coding Bootcamp — Cohort 12", "An intensive two-day introduction to web development for absolute beginners.", "Sep 20–21, 2026", "Kisumu Satellite", 5)}
      {event_card("Community", "Cyber Safety Day for Parents &amp; Teachers", "Practical guidance for keeping young people safe online, run with local schools.", "Oct 3, 2026", "Kiguma Secondary School", 10)}
      {event_card("Info Session", "AI Literacy Track — Open Day", "Meet trainers, see sample projects, and ask questions before enrolling.", "Oct 12, 2026", "Nairobi Hub", 15)}
      {event_card("Bootcamp", "Cybersecurity Fundamentals — Cohort 5", "Kickoff for the next Cybersecurity Training cohort. Orientation and placement testing.", "Nov 2, 2026", "Nairobi Hub", 0)}
      {event_card("Community", "Graduation &amp; Demo Day", "Coding Academy graduates present capstone projects to partners and employers.", "Nov 21, 2026", "Nairobi Hub", 5)}
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <div class="section-head center reveal"><span class="eyebrow">Recently</span><h2>Past highlights</h2></div>
    <div class="grid grid-3">
      {event_card("Bootcamp", "Weekend Coding Bootcamp — Cohort 11", "38 learners completed the intro web development bootcamp over one weekend.", "Jul 2026", "Nairobi Hub")}
      {event_card("Workshop", "Girls in Tech Day", "A dedicated day encouraging young women into coding and cybersecurity tracks.", "Jun 2026", "Nairobi Hub", 5)}
      {event_card("Community", "School Partnership Fair", "12 schools joined as new digital literacy partner sites.", "May 2026", "Multiple sites", 10)}
    </div>
  </div>
</section>
"""

page(
    "events.html",
    "Events — NextGen Digital Hub",
    "See upcoming workshops, bootcamps, and community sessions from NextGen Digital Hub, and browse highlights from past events.",
    content,
    schema=schema,
)
