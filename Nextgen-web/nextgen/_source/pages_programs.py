from build import page, SITE_URL
import json

def course_schema(name, desc, weeks):
    return {
        "@context": "https://schema.org",
        "@type": "Course",
        "name": name,
        "description": desc,
        "provider": {"@type": "Organization", "name": "NextGen Digital Hub", "sameAs": SITE_URL},
        "hasCourseInstance": {
            "@type": "CourseInstance",
            "courseMode": "blended",
            "courseWorkload": f"P{weeks}W",
        },
    }

schema = {
    "@context": "https://schema.org",
    "@graph": [
        course_schema("Digital Literacy Foundations", "An 8-week beginner course covering devices, the internet, productivity tools, and online safety.", 8),
        course_schema("Coding Academy", "A 16-week web development course from HTML/CSS to full-stack applications.", 16),
        course_schema("AI Literacy", "A 6-week intermediate course on practical, responsible use of AI tools.", 6),
        course_schema("Cybersecurity Training", "A 10-week intermediate course in security awareness and foundational security skills.", 10),
    ],
}

content = """
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Programs</div>
    <span class="eyebrow">Curriculum</span>
    <h1>Four tracks. One goal: real opportunity.</h1>
    <p class="lede">Every track is project-based, trainer-led, and ends in a verifiable certificate. Courses are offered in person at our hubs and partner schools, with hybrid options for advanced tracks.</p>
  </div>
</section>

<section class="section" id="digital-literacy">
  <div class="wrap grid grid-2" style="gap:48px;align-items:flex-start;">
    <div class="reveal">
      <span class="badge-soft">Foundations · Beginner</span>
      <h2 style="margin-top:14px;">Digital Literacy</h2>
      <p>The essential starting point: how to use a computer and the internet confidently, safely, and productively. Designed for learners who've never used a laptop before.</p>
      <ul>
        <li>Operating a computer, file management, and typing skills</li>
        <li>Internet basics, email, and everyday productivity tools</li>
        <li>Online safety, privacy, and digital citizenship</li>
        <li>Intro to spreadsheets and document creation</li>
      </ul>
      <div class="hero-cta-row"><a class="btn btn-primary" href="contact.html">Enrol interest</a><a class="btn btn-ghost" href="faq.html">Course FAQ</a></div>
    </div>
    <div class="card reveal" style="transition-delay:.1s">
      <h3>Course snapshot</h3>
      <table class="simple-table">
        <tr><th>Duration</th><td>8 weeks · 2 sessions/week</td></tr>
        <tr><th>Level</th><td>Beginner, no prior experience</td></tr>
        <tr><th>Format</th><td>In-person, hub &amp; partner schools</td></tr>
        <tr><th>Cost</th><td>Free — sponsored places available</td></tr>
        <tr><th>Certificate</th><td>QR-verified Digital Literacy Certificate</td></tr>
      </table>
    </div>
  </div>
</section>

<section class="section section-alt" id="coding-academy">
  <div class="wrap grid grid-2" style="gap:48px;align-items:flex-start;">
    <div class="reveal">
      <span class="badge-soft">Build · Beginner–Advanced</span>
      <h2 style="margin-top:14px;">Coding Academy</h2>
      <p>From your first line of HTML to a deployed full-stack application. Learners build a portfolio of real projects they can show employers or clients.</p>
      <ul>
        <li>HTML, CSS, and JavaScript fundamentals</li>
        <li>Responsive web design and version control (Git/GitHub)</li>
        <li>Backend basics, databases, and APIs</li>
        <li>Capstone project + portfolio site</li>
      </ul>
      <div class="hero-cta-row"><a class="btn btn-primary" href="contact.html">Enrol interest</a><a class="btn btn-ghost" href="success-stories.html">Graduate stories</a></div>
    </div>
    <div class="card reveal" style="transition-delay:.1s">
      <h3>Course snapshot</h3>
      <table class="simple-table">
        <tr><th>Duration</th><td>16 weeks · 3 sessions/week</td></tr>
        <tr><th>Level</th><td>Beginner to advanced tracks</td></tr>
        <tr><th>Format</th><td>Hybrid — hub sessions + online labs</td></tr>
        <tr><th>Cost</th><td>Sliding scale, sponsorship available</td></tr>
        <tr><th>Certificate</th><td>QR-verified Coding Academy Certificate</td></tr>
      </table>
    </div>
  </div>
</section>

<section class="section" id="ai-literacy">
  <div class="wrap grid grid-2" style="gap:48px;align-items:flex-start;">
    <div class="reveal">
      <span class="badge-soft">Emerging tech · Intermediate</span>
      <h2 style="margin-top:14px;">AI Literacy</h2>
      <p>Understand how modern AI tools work, where they help, where they mislead, and how to use them responsibly in study, work, and business.</p>
      <ul>
        <li>How large language models and generative AI actually work</li>
        <li>Prompting, verification, and avoiding over-reliance</li>
        <li>Ethics, bias, and responsible use</li>
        <li>Mini project: build a small AI-assisted tool</li>
      </ul>
      <div class="hero-cta-row"><a class="btn btn-primary" href="contact.html">Enrol interest</a></div>
    </div>
    <div class="card reveal" style="transition-delay:.1s">
      <h3>Course snapshot</h3>
      <table class="simple-table">
        <tr><th>Duration</th><td>6 weeks · 2 sessions/week</td></tr>
        <tr><th>Level</th><td>Completed Digital Literacy or equivalent</td></tr>
        <tr><th>Format</th><td>Hybrid</td></tr>
        <tr><th>Cost</th><td>Low-cost, sponsorship available</td></tr>
        <tr><th>Certificate</th><td>QR-verified AI Literacy Certificate</td></tr>
      </table>
    </div>
  </div>
</section>

<section class="section section-alt" id="cybersecurity">
  <div class="wrap grid grid-2" style="gap:48px;align-items:flex-start;">
    <div class="reveal">
      <span class="badge-soft">Protect · Intermediate</span>
      <h2 style="margin-top:14px;">Cybersecurity Training</h2>
      <p>Practical security awareness for everyday life, plus a foundation track for learners considering a security career.</p>
      <ul>
        <li>Password hygiene, phishing, and social engineering awareness</li>
        <li>Securing devices, accounts, and personal data</li>
        <li>Intro to networks and common attack patterns</li>
        <li>Pathways into further security certification</li>
      </ul>
      <div class="hero-cta-row"><a class="btn btn-primary" href="contact.html">Enrol interest</a></div>
    </div>
    <div class="card reveal" style="transition-delay:.1s">
      <h3>Course snapshot</h3>
      <table class="simple-table">
        <tr><th>Duration</th><td>10 weeks · 2 sessions/week</td></tr>
        <tr><th>Level</th><td>Completed Digital Literacy or equivalent</td></tr>
        <tr><th>Format</th><td>In-person, hub-based</td></tr>
        <tr><th>Cost</th><td>Sliding scale, sponsorship available</td></tr>
        <tr><th>Certificate</th><td>QR-verified Cybersecurity Certificate</td></tr>
      </table>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="cta-band reveal">
      <div class="grid grid-2" style="align-items:center;gap:32px;">
        <div><h2 style="font-size:28px;">Not sure which track fits?</h2><p>Tell us your goals and current skill level — we'll recommend a starting point.</p></div>
        <div style="display:flex;gap:12px;justify-content:flex-end;flex-wrap:wrap;">
          <a class="btn btn-gold btn-lg" href="contact.html">Talk to an advisor</a>
        </div>
      </div>
    </div>
  </div>
</section>
"""

page(
    "programs.html",
    "Programs — Digital Literacy, Coding, AI & Cybersecurity Courses",
    "Explore NextGen Digital Hub's four training tracks: Digital Literacy, Coding Academy, AI Literacy, and Cybersecurity Training — all project-based and certificate-backed.",
    content,
    schema=schema,
)
