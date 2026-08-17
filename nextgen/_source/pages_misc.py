from build import page

gallery_imgs = [
    "photo-1531482615713-2afd69097998", "photo-1509062522246-3755977927d7",
    "photo-1522202176988-66273c2fd55f", "photo-1580894732444-8ecded7900cd",
    "photo-1573164713988-8665fc963095", "photo-1544531585-9847b68c8c86",
]
gallery_html = "\n".join(
    f'<div class="card reveal" style="padding:0;overflow:hidden;transition-delay:.{(i%3)*5}s"><img src="https://images.unsplash.com/{img}?q=80&w=500&auto=format&fit=crop" alt="NextGen Digital Hub programme moment" loading="lazy" style="aspect-ratio:4/3;object-fit:cover;" /></div>'
    for i, img in enumerate(gallery_imgs)
)
gallery_content = f"""
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Gallery</div>
    <span class="eyebrow">In pictures</span>
    <h1>Gallery</h1>
    <p class="lede">Moments from our classrooms, bootcamps, and graduation days.</p>
  </div>
</section>
<section class="section"><div class="wrap grid grid-3">{gallery_html}</div></section>
"""
page("gallery.html", "Gallery — NextGen Digital Hub",
     "Photos from NextGen Digital Hub's classrooms, bootcamps, and community events across Kenya.", gallery_content)

downloads_content = """
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Downloads</div>
    <span class="eyebrow">Resources</span>
    <h1>Downloads</h1>
    <p class="lede">Course outlines, partnership briefs, and printable materials.</p>
  </div>
</section>
<section class="section">
  <div class="wrap" style="display:flex;flex-direction:column;gap:14px;">
    <div class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;"><span><strong>Programme Overview</strong> — one-page summary of all four tracks (PDF)</span><a class="btn btn-ghost" href="#">Download</a></div>
    <div class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;"><span><strong>Partnership Brief</strong> — for schools and corporates (PDF)</span><a class="btn btn-ghost" href="#">Download</a></div>
    <div class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;"><span><strong>Annual Impact Report 2025</strong> (PDF)</span><a class="btn btn-ghost" href="#">Download</a></div>
    <div class="form-note">Attach the real PDF files and update these links before publishing — placeholders are used here.</div>
  </div>
</section>
"""
page("downloads.html", "Downloads — NextGen Digital Hub",
     "Download NextGen Digital Hub programme overviews, partnership briefs, and impact reports.", downloads_content)

resources_content = """
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Resources</div>
    <span class="eyebrow">Learn more</span>
    <h1>Resources</h1>
    <p class="lede">Free guides and external links for learners, parents, and educators.</p>
  </div>
</section>
<section class="section">
  <div class="wrap grid grid-3">
    <div class="card reveal"><h3>Online Safety Basics</h3><p>A short guide to safe browsing, strong passwords, and spotting scams.</p><a class="btn btn-ghost" href="blog-post.html">Read guide</a></div>
    <div class="card reveal" style="transition-delay:.05s"><h3>Getting Started with Coding</h3><p>Free beginner resources to try before your first Coding Academy session.</p><a class="btn btn-ghost" href="blog.html">Browse articles</a></div>
    <div class="card reveal" style="transition-delay:.1s"><h3>AI Tools Glossary</h3><p>Plain-language explanations of common AI terms learners encounter.</p><a class="btn btn-ghost" href="blog.html">Browse articles</a></div>
  </div>
</section>
"""
page("resources.html", "Resources — NextGen Digital Hub",
     "Free guides on online safety, coding basics, and AI literacy from NextGen Digital Hub.", resources_content)
