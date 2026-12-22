from build import page

content = """
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Success Stories</div>
    <span class="eyebrow">Impact</span>
    <h1>Stories from our graduates</h1>
    <p class="lede">Behind every statistic is a person. Here are a few of the young people whose paths changed through NextGen Digital Hub.</p>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="grid grid-2">
      <div class="card story-card reveal">
        <img class="photo" src="https://images.unsplash.com/photo-1531123897727-8f129e1688ce?q=80&w=400&auto=format&fit=crop" alt="Portrait of Amina" loading="lazy" />
        <div><span class="tag">Coding Academy</span><blockquote>"I went from never touching a laptop to building my own website in four months."</blockquote><cite>Amina W. — Now a freelance web developer</cite></div>
      </div>
      <div class="card story-card reveal" style="transition-delay:.05s">
        <img class="photo" src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=400&auto=format&fit=crop" alt="Portrait of Brian" loading="lazy" />
        <div><span class="tag">Cybersecurity</span><blockquote>"The cybersecurity track got me my first IT support role — and my confidence."</blockquote><cite>Brian K. — IT Support Intern</cite></div>
      </div>
      <div class="card story-card reveal">
        <img class="photo" src="https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?q=80&w=400&auto=format&fit=crop" alt="Portrait of Faith" loading="lazy" />
        <div><span class="tag">Digital Literacy</span><blockquote>"At 52, I finally learned to use email and M-Pesa confidently — it changed how I run my shop."</blockquote><cite>Faith N. — Small business owner</cite></div>
      </div>
      <div class="card story-card reveal" style="transition-delay:.05s">
        <img class="photo" src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=400&auto=format&fit=crop" alt="Portrait of Kevin" loading="lazy" />
        <div><span class="tag">AI Literacy</span><blockquote>"I use what I learned to help my classmates with study tools I built myself."</blockquote><cite>Kevin O. — Form 4 student, Kiguma Secondary School</cite></div>
      </div>
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <div class="stat-band reveal">
      <div class="cell"><b>2,400+</b><span>Graduates since 2022</span></div>
      <div class="cell"><b>68%</b><span>Report a new job or income source</span></div>
      <div class="cell"><b>91%</b><span>Course completion rate</span></div>
      <div class="cell"><b>340+</b><span>Placed in internships or jobs</span></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="cta-band reveal">
      <div class="grid grid-2" style="align-items:center;gap:32px;">
        <div><h2 style="font-size:28px;">Are you a graduate with a story to share?</h2><p>We'd love to feature you — it helps us reach and inspire the next cohort.</p></div>
        <div style="display:flex;gap:12px;justify-content:flex-end;flex-wrap:wrap;"><a class="btn btn-gold btn-lg" href="contact.html">Share your story</a></div>
      </div>
    </div>
  </div>
</section>
"""

page(
    "success-stories.html",
    "Success Stories — NextGen Digital Hub Graduates",
    "Read real stories from NextGen Digital Hub graduates who gained digital literacy, coding, AI, and cybersecurity skills — and where they are now.",
    content,
)
