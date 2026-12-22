from build import page, ORG_SCHEMA, SITE_URL

content = """
<section class="hero">
  <div class="bg-scanlines"></div>
  <div class="wrap hero-grid">
    <div class="reveal in">
      <span class="eyebrow"><span class="pixel-mark"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></span>Nairobi · Kenya · Est. Community Programme</span>
      <h1>Every young person deserves a way into the digital economy.</h1>
      <p class="lede">NextGen Digital Hub teaches digital literacy, coding, AI, and cybersecurity to youth across Kenya — free where it matters most, and built to lead to real jobs, internships, and businesses.</p>
      <div class="hero-cta-row">
        <a class="btn btn-primary btn-lg" href="programs.html">Explore Programs</a>
        <a class="btn btn-ghost btn-lg" href="donate.html">Support a Learner</a>
      </div>
      <div class="hero-stats">
        <div class="stat"><b>2,400+</b><span>Youth Trained</span></div>
        <div class="stat"><b>38</b><span>Partner Schools</span></div>
        <div class="stat"><b>91%</b><span>Course Completion</span></div>
        <div class="stat"><b>6</b><span>Counties Reached</span></div>
      </div>
    </div>
    <div class="hero-art reveal in" style="transition-delay:.1s">
      <div class="disc"></div>
      <img src="assets/img/logo.png" alt="NextGen Digital Hub emblem" width="440" height="440" />
      <div class="pixels" aria-hidden="true">
        <i style="top:8%;left:12%;--dx:-30px;--dy:-20px;animation-delay:.2s"></i>
        <i style="top:20%;left:80%;--dx:30px;--dy:-15px;animation-delay:.35s"></i>
        <i style="top:75%;left:14%;--dx:-25px;--dy:20px;animation-delay:.5s"></i>
        <i style="top:82%;left:78%;--dx:25px;--dy:25px;animation-delay:.65s"></i>
        <i style="top:5%;left:50%;--dx:0;--dy:-30px;animation-delay:.8s"></i>
      </div>
    </div>
  </div>
</section>

<section class="section-tight section-alt">
  <div class="wrap">
    <p class="muted text-center" style="font-family:var(--font-mono);font-size:12.5px;letter-spacing:.1em;text-transform:uppercase;">Trusted by schools, sponsors &amp; partners across Kenya</p>
    <div class="grid grid-4" style="margin-top:24px;">
      <div class="card text-center" style="padding:20px;"><strong>Ministry-aligned</strong><p style="margin:6px 0 0;font-size:13px;">Curriculum mapped to KICD CBC digital literacy strands</p></div>
      <div class="card text-center" style="padding:20px;"><strong>County Government</strong><p style="margin:6px 0 0;font-size:13px;">Youth Empowerment desks, 3 counties</p></div>
      <div class="card text-center" style="padding:20px;"><strong>Corporate Partners</strong><p style="margin:6px 0 0;font-size:13px;">Hardware, mentorship &amp; internship pipelines</p></div>
      <div class="card text-center" style="padding:20px;"><strong>Huduma Centres</strong><p style="margin:6px 0 0;font-size:13px;">Community access points for rural learners</p></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head reveal">
      <span class="eyebrow">What we teach</span>
      <h2>Four skill tracks, one path to opportunity.</h2>
      <p>Every track is built for zero-to-job: it starts where a learner actually is, and ends with a portfolio, a certificate, and a next step.</p>
    </div>
    <div class="grid grid-4">
      <a href="programs.html#digital-literacy" class="card program-card reveal">
        <div class="icon-tile">⌨</div>
        <span class="tag">Foundations</span>
        <h3>Digital Literacy</h3>
        <p>Devices, the internet, productivity tools, and safe online habits — the baseline every other track builds on.</p>
        <div class="meta"><span>8 weeks</span><span>Beginner</span></div>
      </a>
      <a href="programs.html#coding-academy" class="card program-card reveal" style="transition-delay:.05s">
        <div class="icon-tile">⟨/⟩</div>
        <span class="tag">Build</span>
        <h3>Coding Academy</h3>
        <p>Web development from HTML to full-stack apps, taught through real projects learners can show employers.</p>
        <div class="meta"><span>16 weeks</span><span>Beginner–Adv.</span></div>
      </a>
      <a href="programs.html#ai-literacy" class="card program-card reveal" style="transition-delay:.1s">
        <div class="icon-tile">✦</div>
        <span class="tag">Emerging tech</span>
        <h3>AI Literacy</h3>
        <p>How AI tools actually work, how to use them responsibly, and how to build small AI-powered projects.</p>
        <div class="meta"><span>6 weeks</span><span>Intermediate</span></div>
      </a>
      <a href="programs.html#cybersecurity" class="card program-card reveal" style="transition-delay:.15s">
        <div class="icon-tile">⛨</div>
        <span class="tag">Protect</span>
        <h3>Cybersecurity Training</h3>
        <p>Practical security awareness, safe digital habits, and an intro track into security careers.</p>
        <div class="meta"><span>10 weeks</span><span>Intermediate</span></div>
      </a>
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <div class="grid grid-2" style="align-items:center;gap:56px;">
      <div class="reveal">
        <span class="eyebrow">Why we exist</span>
        <h2>Access shouldn't depend on your postcode.</h2>
        <p>Most digital skills programmes cluster in Nairobi's wealthier neighbourhoods. NextGen Digital Hub was built to go where the need is greatest — public schools, informal settlements, and rural community centres — and to make the first step free.</p>
        <ul>
          <li>Sliding-scale and fully sponsored places for learners who need them</li>
          <li>Trainers drawn from the communities we serve</li>
          <li>Equipment loan programme for learners without a personal device</li>
          <li>Every course maps to a certificate and a next opportunity — internship, job, or further study</li>
        </ul>
        <a class="btn btn-primary" href="about.html" style="margin-top:8px;">Read our story</a>
      </div>
      <div class="timeline reveal" style="transition-delay:.1s">
        <div class="t-item"><span class="t-date">Enrol</span><h4>Register in minutes</h4><p style="margin:0;font-size:14.5px;">Sign up online or at a partner school — no prior experience required.</p></div>
        <div class="t-item"><span class="t-date">Learn</span><h4>Structured, project-based tracks</h4><p style="margin:0;font-size:14.5px;">Small cohorts, hands-on labs, and trainers who track your progress.</p></div>
        <div class="t-item"><span class="t-date">Certify</span><h4>Verifiable digital certificate</h4><p style="margin:0;font-size:14.5px;">QR-verified certificates you can share with employers and schools.</p></div>
        <div class="t-item"><span class="t-date">Advance</span><h4>Internships &amp; job referrals</h4><p style="margin:0;font-size:14.5px;">Access our partner network for internships, freelance gigs, and jobs.</p></div>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head center reveal">
      <span class="eyebrow">Real outcomes</span>
      <h2>Stories from our learners</h2>
    </div>
    <div class="grid grid-2">
      <div class="card story-card reveal">
        <img class="photo" src="https://images.unsplash.com/photo-1531123897727-8f129e1688ce?q=80&w=400&auto=format&fit=crop" alt="Portrait of Amina, NextGen Digital Hub graduate" loading="lazy" />
        <div>
          <blockquote>"I went from never touching a laptop to building my own website in four months."</blockquote>
          <cite>Amina W. — Coding Academy graduate, now a freelance web developer</cite>
        </div>
      </div>
      <div class="card story-card reveal" style="transition-delay:.05s">
        <img class="photo" src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=400&auto=format&fit=crop" alt="Portrait of Brian, NextGen Digital Hub graduate" loading="lazy" />
        <div>
          <blockquote>"The cybersecurity track got me my first IT support role — and my confidence."</blockquote>
          <cite>Brian K. — Cybersecurity Training graduate, IT Support Intern</cite>
        </div>
      </div>
    </div>
    <div class="text-center" style="margin-top:36px;">
      <a class="btn btn-ghost" href="success-stories.html">Read more stories</a>
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <div class="section-head center reveal">
      <span class="eyebrow">Upcoming</span>
      <h2>Events &amp; community sessions</h2>
    </div>
    <div class="grid grid-3">
      <div class="card reveal">
        <span class="tag">Workshop</span>
        <h3>Intro to AI Tools for Job Seekers</h3>
        <p>A free half-day session on using AI tools responsibly for job hunting and productivity.</p>
        <div class="meta"><span>Sep 6, 2026</span><span>Nairobi Hub</span></div>
      </div>
      <div class="card reveal" style="transition-delay:.05s">
        <span class="tag">Bootcamp</span>
        <h3>Weekend Coding Bootcamp — Cohort 12</h3>
        <p>An intensive two-day introduction to web development for absolute beginners.</p>
        <div class="meta"><span>Sep 20–21, 2026</span><span>Kisumu Satellite</span></div>
      </div>
      <div class="card reveal" style="transition-delay:.1s">
        <span class="tag">Community</span>
        <h3>Cyber Safety Day for Parents &amp; Teachers</h3>
        <p>Practical guidance for keeping young people safe online, run with local schools.</p>
        <div class="meta"><span>Oct 3, 2026</span><span>Kiguma Secondary School</span></div>
      </div>
    </div>
    <div class="text-center" style="margin-top:36px;">
      <a class="btn btn-primary" href="events.html">See full events calendar</a>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="cta-band reveal">
      <div class="grid grid-2" style="align-items:center;gap:32px;">
        <div>
          <h2 style="font-size:30px;">Help a young person take their first step online.</h2>
          <p>Every KES 2,000 sponsors one learner through a full digital literacy course — device access, materials, trainer time, and certification included.</p>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:flex-end;">
          <a class="btn btn-gold btn-lg" href="donate.html">Donate Now</a>
          <a class="btn btn-ghost btn-lg" href="volunteer.html">Become a Volunteer</a>
        </div>
      </div>
    </div>
  </div>
</section>
"""

page(
    "index.html",
    "NextGen Digital Hub — Digital Literacy, Coding & AI Skills for Kenyan Youth",
    "NextGen Digital Hub is a Community-Based Organization in Kenya empowering youth through free and affordable digital literacy, coding, AI literacy, and cybersecurity training.",
    content,
    current="index.html",
    schema=ORG_SCHEMA,
)
