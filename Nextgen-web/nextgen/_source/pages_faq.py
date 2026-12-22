from build import page

faqs = [
    ("Who can enrol in NextGen Digital Hub courses?", "Any Kenyan youth aged 15+ can enrol. Some tracks have prerequisites — for example, AI Literacy and Cybersecurity Training expect you've completed Digital Literacy or have equivalent basic computer skills."),
    ("Are the courses really free?", "Digital Literacy is fully free. Other tracks use a sliding scale based on ability to pay, with fully sponsored places available for learners who need them — ask when you enrol."),
    ("Do I need my own laptop?", "No. Our hubs and partner schools provide devices during sessions. Learners without a personal device may also apply for our equipment loan programme for take-home practice."),
    ("How do I get my certificate?", "On completing a course, you receive a digital certificate with a unique ID and QR code that employers or schools can verify online."),
    ("Can my school partner with NextGen Digital Hub?", "Yes — we partner with public and private schools to deliver in-school sessions at no cost. Visit the Schools page to request a partnership."),
    ("How can I donate or sponsor a learner?", "Visit the Donate page for sponsorship tiers, or contact our partnerships team for corporate and institutional giving."),
    ("Do you offer job placement after training?", "We don't guarantee jobs, but we actively connect graduates with internship and hiring partners, and many find freelance or employed work through our network."),
]

items = "".join(
    f"""<div class="accordion-item">
      <button class="q" aria-expanded="false">{q}<span class="plus"></span></button>
      <div class="a"><p>{a}</p></div>
    </div>"""
    for q, a in faqs
)

schema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
        for q, a in faqs
    ],
}

content = f"""
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / FAQ</div>
    <span class="eyebrow">Answers</span>
    <h1>Frequently asked questions</h1>
    <p class="lede">Can't find what you're looking for? <a href="contact.html" style="color:var(--navy-600);font-weight:600;">Contact us</a> directly.</p>
  </div>
</section>
<section class="section">
  <div class="wrap wrap-narrow">
    <div class="accordion reveal">{items}</div>
  </div>
</section>
"""

page(
    "faq.html",
    "FAQ — NextGen Digital Hub",
    "Answers to common questions about enrolling, costs, certificates, school partnerships, donations, and job placement at NextGen Digital Hub.",
    content,
    schema=schema,
)
