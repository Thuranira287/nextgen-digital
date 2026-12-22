from build import page, SITE_URL

content = """
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / About</div>
    <span class="eyebrow">Our story</span>
    <h1>Built by the community it serves.</h1>
    <p class="lede">NextGen Digital Hub started as a handful of weekend coding sessions in a church hall. Today it's a registered Community-Based Organization reaching thousands of young people across six counties.</p>
  </div>
</section>

<section class="section">
  <div class="wrap grid grid-2" style="align-items:center;gap:56px;">
    <div class="reveal">
      <span class="eyebrow">Vision</span>
      <h2>A Kenya where every young person can participate fully in the digital economy.</h2>
      <p>We imagine a generation that doesn't just consume technology, but builds with it — creating businesses, careers, and solutions rooted in their own communities.</p>
    </div>
    <div class="reveal" style="transition-delay:.1s">
      <span class="eyebrow">Mission</span>
      <h2>Equip youth with practical digital, coding, AI, and cybersecurity skills — and connect them to real opportunity.</h2>
      <p>We do this through structured, project-based training, mentorship, and partnerships with schools, government, and employers who hire from our graduate pool.</p>
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <div class="section-head center reveal">
      <span class="eyebrow">What guides us</span>
      <h2>Our values</h2>
    </div>
    <div class="grid grid-4">
      <div class="card reveal"><div class="icon-tile">◎</div><h3>Access first</h3><p>Cost should never be the reason a capable young person is left out.</p></div>
      <div class="card reveal" style="transition-delay:.05s"><div class="icon-tile">◈</div><h3>Rigor</h3><p>Real skills, real projects, real certification — not a token workshop.</p></div>
      <div class="card reveal" style="transition-delay:.1s"><div class="icon-tile">◐</div><h3>Integrity</h3><p>Transparent about our impact, our funding, and where we still fall short.</p></div>
      <div class="card reveal" style="transition-delay:.15s"><div class="icon-tile">◑</div><h3>Community-led</h3><p>Trainers and staff drawn from the neighbourhoods we serve.</p></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head reveal">
      <span class="eyebrow">Milestones</span>
      <h2>How we got here</h2>
    </div>
    <div class="timeline reveal">
      <div class="t-item"><span class="t-date">2022</span><h4>First weekend coding club</h4><p style="margin:0;">12 learners, one volunteer trainer, borrowed laptops.</p></div>
      <div class="t-item"><span class="t-date">2023</span><h4>Registered as a CBO</h4><p style="margin:0;">Formalized structure, first school partnerships in Nairobi.</p></div>
      <div class="t-item"><span class="t-date">2024</span><h4>Cybersecurity &amp; AI tracks launched</h4><p style="margin:0;">Expanded curriculum and opened a second training hub.</p></div>
      <div class="t-item"><span class="t-date">2025</span><h4>2,000th graduate</h4><p style="margin:0;">Reached six counties through school and Huduma Centre partnerships.</p></div>
      <div class="t-item"><span class="t-date">2026 →</span><h4>Building toward PBO status</h4><p style="margin:0;">Scaling systems, governance, and reach for national impact.</p></div>
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <div class="section-head center reveal">
      <span class="eyebrow">Governance</span>
      <h2>Leadership &amp; oversight</h2>
      <p>NextGen Digital Hub is led by a volunteer board and a small operating team, supported by trainers, school liaisons, and corporate partners. Full governance documents are available to donors and partners on request.</p>
    </div>
    <div class="grid grid-3">
      <div class="card text-center reveal">
        <div class="icon-tile" style="margin:0 auto 16px;">👤</div>
        <h3>Programme Director</h3>
        <p>Oversees curriculum, trainer standards, and partner schools.</p>
      </div>
      <div class="card text-center reveal" style="transition-delay:.05s">
        <div class="icon-tile" style="margin:0 auto 16px;">👤</div>
        <h3>Operations Lead</h3>
        <p>Manages hubs, enrolment, and community partnerships.</p>
      </div>
      <div class="card text-center reveal" style="transition-delay:.1s">
        <div class="icon-tile" style="margin:0 auto 16px;">👤</div>
        <h3>Board of Advisors</h3>
        <p>Volunteers from education, technology, and finance sectors.</p>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="cta-band reveal">
      <div class="grid grid-2" style="align-items:center;gap:32px;">
        <div><h2 style="font-size:28px;">Want to partner with us?</h2><p>We work with schools, corporates, and government agencies to expand access to digital skills training.</p></div>
        <div style="display:flex;gap:12px;justify-content:flex-end;flex-wrap:wrap;">
          <a class="btn btn-gold btn-lg" href="contact.html">Get in touch</a>
        </div>
      </div>
    </div>
  </div>
</section>
"""

page(
    "about.html",
    "About Us — NextGen Digital Hub",
    "Learn about NextGen Digital Hub's vision, mission, values, and history empowering Kenyan youth through digital literacy, coding, AI, and cybersecurity education.",
    content,
)
