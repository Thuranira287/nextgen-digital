from build import page, SITE_URL

posts = [
    ("5 Free Tools Every Beginner Coder Should Know", "Coding", "Jul 28, 2026", "6 min read", "A practical roundup of free tools that make learning to code far less intimidating."),
    ("How to Spot a Phishing Message Before It's Too Late", "Cybersecurity", "Jul 14, 2026", "5 min read", "The warning signs behind most scam messages targeting young people in Kenya."),
    ("Using AI Responsibly as a Student", "AI Literacy", "Jun 30, 2026", "7 min read", "Where AI tools genuinely help with schoolwork — and where they can quietly hurt you."),
    ("From Learner to Trainer: Amina's Journey", "Community", "Jun 12, 2026", "4 min read", "How one of our first Coding Academy graduates came back to teach."),
    ("A Parent's Guide to Kids' Online Safety", "Cybersecurity", "May 22, 2026", "8 min read", "Simple, non-technical steps parents can take to protect children online."),
    ("Why We Teach Digital Literacy Before Anything Else", "Programs", "May 3, 2026", "5 min read", "The case for starting with fundamentals, even when everyone wants to jump to coding."),
]

def post_card(title, cat, date, read, desc, delay=0):
    style = f' style="transition-delay:.{delay}s"' if delay else ""
    slug = title.lower().replace(" ", "-").replace(":", "").replace("'", "").replace(",", "")
    return f"""<article class="card reveal"{style}>
      <span class="tag">{cat}</span>
      <h3><a href="blog-post.html">{title}</a></h3>
      <p>{desc}</p>
      <div class="meta"><span>{date}</span><span>{read}</span></div>
    </article>"""

cards = "\n".join(post_card(*p, delay=(i % 3) * 5) for i, p in enumerate(posts))

content = f"""
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Blog</div>
    <span class="eyebrow">Insights</span>
    <h1>The NextGen Digital Hub Blog</h1>
    <p class="lede">Practical guidance on coding, cybersecurity, AI, and digital life — written for learners, parents, and educators.</p>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="grid grid-3">
      {cards}
    </div>
    <div class="text-center" style="margin-top:40px;">
      <a class="btn btn-ghost" href="#">Load more articles</a>
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap wrap-narrow text-center reveal">
    <span class="eyebrow">Newsletter</span>
    <h2>Get new articles in your inbox</h2>
    <p>One email a month — no spam, unsubscribe anytime.</p>
    <form class="hero-cta-row" style="justify-content:center;" data-handle data-form-type="newsletter">
      <input type="email" name="email" placeholder="you@email.com" required style="padding:12px 16px;border-radius:999px;border:1px solid var(--line-strong);min-width:260px;background:var(--bg-elevated);color:var(--ink);" />
      <button class="btn btn-primary" type="submit">Subscribe</button>
    </form>
    <div class="form-status" role="status" aria-live="polite" style="margin-top:12px;"></div>
  </div>
</section>
"""

page(
    "blog.html",
    "Blog — NextGen Digital Hub",
    "Articles on coding, cybersecurity, AI literacy, and digital life from NextGen Digital Hub — practical guidance for learners, parents, and educators.",
    content,
)

# Single blog post template (example — replicate this file per real post when publishing)
post_content = """
<article class="section" style="padding-top:56px;">
  <div class="wrap-narrow">
    <div class="breadcrumb"><a href="index.html">Home</a> / <a href="blog.html">Blog</a> / Article</div>
    <span class="eyebrow">Cybersecurity</span>
    <h1 style="margin-top:14px;">How to Spot a Phishing Message Before It's Too Late</h1>
    <div class="muted" style="font-size:13.5px;margin-bottom:32px;">By NextGen Digital Hub Team · Jul 14, 2026 · 5 min read</div>
    <p>Phishing messages are one of the most common ways young people in Kenya lose money or personal data online. They usually arrive as an SMS, WhatsApp message, or email that looks urgent, official, and just convincing enough to make you click.</p>
    <h3>The warning signs</h3>
    <ul>
      <li>Unexpected urgency — "your account will be closed in 24 hours"</li>
      <li>A link that doesn't quite match the real organization's website</li>
      <li>Requests for your PIN, password, or one-time code</li>
      <li>Offers that feel too good to be true — prizes, refunds, or free data bundles</li>
    </ul>
    <h3>What to do instead</h3>
    <p>Never enter your PIN or password after clicking a link from a message. Go directly to the official app or website instead, and verify through a known customer service number if you're unsure. If you've already shared details, change your password immediately and contact your bank or provider.</p>
    <p>This is exactly the kind of practical skill we cover in our Cybersecurity Training track — if you'd like to go deeper, explore the course below.</p>
    <a class="btn btn-primary" href="programs.html#cybersecurity">Explore Cybersecurity Training</a>
  </div>
</article>
"""
page(
    "blog-post.html",
    "How to Spot a Phishing Message Before It's Too Late — NextGen Digital Hub Blog",
    "Practical warning signs of phishing messages and what to do instead, from the NextGen Digital Hub cybersecurity team.",
    post_content,
    current="blog.html",
    schema={
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": "How to Spot a Phishing Message Before It's Too Late",
        "datePublished": "2026-07-14",
        "author": {"@type": "Organization", "name": "NextGen Digital Hub"},
        "publisher": {"@type": "Organization", "name": "NextGen Digital Hub", "logo": {"@type": "ImageObject", "url": f"{SITE_URL}/assets/img/logo.png"}},
    },
)
