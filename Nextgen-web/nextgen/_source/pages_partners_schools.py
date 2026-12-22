from build import page

partners_content = """
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Partners</div>
    <span class="eyebrow">Working together</span>
    <h1>Corporate &amp; institutional partners</h1>
    <p class="lede">We partner with companies, government agencies, and NGOs to expand access, fund scholarships, and open doors to internships and jobs for our graduates.</p>
  </div>
</section>

<section class="section">
  <div class="wrap grid grid-3">
    <div class="card reveal"><div class="icon-tile">💼</div><h3>Hiring partner</h3><p>Access a pipeline of trained, job-ready graduates for internships and entry-level roles.</p></div>
    <div class="card reveal" style="transition-delay:.05s"><div class="icon-tile">🎁</div><h3>Funding partner</h3><p>Sponsor cohorts, hubs, or named scholarships with full impact reporting.</p></div>
    <div class="card reveal" style="transition-delay:.1s"><div class="icon-tile">🧑‍🏫</div><h3>Skills partner</h3><p>Contribute trainer time, curriculum expertise, or equipment.</p></div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap text-center">
    <p class="muted" style="font-family:var(--font-mono);font-size:12.5px;letter-spacing:.1em;text-transform:uppercase;">Current partners</p>
    <div class="grid grid-4" style="margin-top:24px;">
      <div class="card text-center" style="padding:22px;"><strong>County Youth Fund</strong></div>
      <div class="card text-center" style="padding:22px;"><strong>Almark Tech Solutions</strong></div>
      <div class="card text-center" style="padding:22px;"><strong>Huduma Kenya</strong></div>
      <div class="card text-center" style="padding:22px;"><strong>Local School Network</strong></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="cta-band reveal">
      <div class="grid grid-2" style="align-items:center;gap:32px;">
        <div><h2 style="font-size:28px;">Interested in partnering?</h2><p>We tailor partnership packages to your organization's goals — talent pipeline, CSR impact, or both.</p></div>
        <div style="display:flex;gap:12px;justify-content:flex-end;flex-wrap:wrap;"><a class="btn btn-gold btn-lg" href="contact.html">Start a conversation</a></div>
      </div>
    </div>
  </div>
</section>
"""
page("partners.html", "Partners — NextGen Digital Hub",
     "Learn how companies, government agencies, and NGOs partner with NextGen Digital Hub to expand digital skills training for Kenyan youth.",
     partners_content)

schools_content = """
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Schools</div>
    <span class="eyebrow">For educators</span>
    <h1>Bring NextGen Digital Hub to your school</h1>
    <p class="lede">We run in-school digital literacy, coding, and cyber-safety sessions aligned to the CBC digital literacy strands — at no cost to public schools.</p>
  </div>
</section>

<section class="section">
  <div class="wrap grid grid-2" style="gap:48px;align-items:center;">
    <div class="reveal">
      <h2>How school partnerships work</h2>
      <ul>
        <li>We assess your school's device and connectivity access</li>
        <li>Trainers deliver sessions on-site, or your teachers co-train with support</li>
        <li>Learners receive the same certification as hub-based learners</li>
        <li>We report progress back to school leadership each term</li>
      </ul>
      <a class="btn btn-primary" href="contact.html">Request a school partnership</a>
    </div>
    <div class="card reveal" style="transition-delay:.1s">
      <h3>Currently partnering</h3>
      <table class="simple-table">
        <tr><th>Kiguma Secondary School</th><td>Digital Literacy, AI Literacy</td></tr>
        <tr><th>Partner Primary Schools (12)</th><td>Digital Literacy</td></tr>
        <tr><th>Partner Secondary Schools (26)</th><td>Coding, Cybersecurity</td></tr>
      </table>
    </div>
  </div>
</section>
"""
page("schools.html", "For Schools — NextGen Digital Hub",
     "Partner with NextGen Digital Hub to bring free digital literacy, coding, and cyber-safety training into your school, aligned to Kenya's CBC curriculum.",
     schools_content)

trainers_content = """
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Trainers</div>
    <span class="eyebrow">Meet the team</span>
    <h1>Our trainers</h1>
    <p class="lede">Trainers are working professionals and experienced educators drawn from the communities we serve.</p>
  </div>
</section>
<section class="section">
  <div class="wrap grid grid-4">
    <div class="card text-center reveal"><div class="icon-tile" style="margin:0 auto 14px;">👤</div><h3>Coding Academy</h3><p>3 lead trainers, 6 volunteer mentors</p></div>
    <div class="card text-center reveal" style="transition-delay:.05s"><div class="icon-tile" style="margin:0 auto 14px;">👤</div><h3>Cybersecurity</h3><p>2 lead trainers, 4 volunteer specialists</p></div>
    <div class="card text-center reveal" style="transition-delay:.1s"><div class="icon-tile" style="margin:0 auto 14px;">👤</div><h3>AI Literacy</h3><p>2 lead trainers</p></div>
    <div class="card text-center reveal" style="transition-delay:.15s"><div class="icon-tile" style="margin:0 auto 14px;">👤</div><h3>Digital Literacy</h3><p>5 lead trainers across hubs</p></div>
  </div>
  <div class="text-center" style="margin-top:36px;"><a class="btn btn-ghost" href="volunteer.html">Become a trainer</a></div>
</section>
"""
page("trainers.html", "Our Trainers — NextGen Digital Hub",
     "Meet the trainers and mentors behind NextGen Digital Hub's digital literacy, coding, AI, and cybersecurity programs.",
     trainers_content)
