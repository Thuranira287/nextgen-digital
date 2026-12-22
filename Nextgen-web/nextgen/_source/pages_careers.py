from build import page

jobs = [
    ("Coding Academy Trainer", "Nairobi Hub", "Full-time"),
    ("Cybersecurity Trainer (Part-time)", "Nairobi Hub", "Part-time"),
    ("Community Partnerships Officer", "Nairobi, with travel", "Full-time"),
    ("Finance & Grants Assistant", "Nairobi Hub", "Full-time"),
]

def job_row(title, loc, kind):
    return f"""<div class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px;">
      <div><h3 style="margin-bottom:6px;">{title}</h3><p style="margin:0;font-size:13.5px;">📍 {loc} · {kind}</p></div>
      <a class="btn btn-primary" href="contact.html">Apply</a>
    </div>"""

jobs_html = "\n".join(job_row(*j) for j in jobs)

content = f"""
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Careers</div>
    <span class="eyebrow">Join the team</span>
    <h1>Careers at NextGen Digital Hub</h1>
    <p class="lede">We're a small, mission-driven team. If you care about digital equity in Kenya, we'd love to hear from you — even if nothing below fits, we accept general applications.</p>
  </div>
</section>

<section class="section">
  <div class="wrap" style="display:flex;flex-direction:column;gap:16px;">
    {jobs_html}
  </div>
</section>

<section class="section section-alt">
  <div class="wrap wrap-narrow text-center reveal">
    <span class="eyebrow">Don't see a fit?</span>
    <h2>Send a general application</h2>
    <p>Tell us what you'd bring to the team — we keep strong applications on file for future openings.</p>
    <a class="btn btn-ghost btn-lg" href="contact.html">Get in touch</a>
  </div>
</section>
"""

page(
    "careers.html",
    "Careers — NextGen Digital Hub",
    "Explore open roles at NextGen Digital Hub, a Kenyan Community-Based Organization empowering youth through digital skills training.",
    content,
)
