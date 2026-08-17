from build import page

content = """
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Contact</div>
    <span class="eyebrow">We'd love to hear from you</span>
    <h1>Get in touch</h1>
    <p class="lede">Questions about enrolling, volunteering, partnering, or donating — reach out and our team will respond within two working days.</p>
  </div>
</section>

<section class="section">
  <div class="wrap grid grid-2" style="gap:48px;align-items:flex-start;">
    <form class="card form-grid reveal" data-handle data-form-type="contact">
      <div class="field-row">
        <div class="field"><label for="c-name">Full name</label><input id="c-name" name="name" type="text" required /></div>
        <div class="field"><label for="c-email">Email</label><input id="c-email" name="email" type="email" required /></div>
      </div>
      <div class="field"><label for="c-subject">I'm reaching out about</label>
        <select id="c-subject" name="subject" required>
          <option value="">Select one</option>
          <option value="ENROLLING">Enrolling in a course</option>
          <option value="VOLUNTEERING">Volunteering</option>
          <option value="PARTNERSHIP">Partnership / corporate</option>
          <option value="DONATING">Donating</option>
          <option value="MEDIA">Media / press</option>
          <option value="OTHER">Something else</option>
        </select>
      </div>
      <div class="field"><label for="c-message">Message</label><textarea id="c-message" name="message" required></textarea></div>
      <button class="btn btn-primary btn-lg" type="submit">Send message</button>
      <div class="form-status" role="status" aria-live="polite"></div>
    </form>
    <div class="reveal" style="transition-delay:.1s">
      <div class="card" style="margin-bottom:20px;">
        <h3 style="font-size:16px;">Nairobi Hub</h3>
        <p style="font-size:14.5px;margin-bottom:4px;">Nairobi, Kenya</p>
        <p style="font-size:14.5px;margin-bottom:4px;">Mon–Fri, 9:00 AM – 5:00 PM</p>
        <p style="font-size:14.5px;">📞 +254 7XX XXX XXX &nbsp;·&nbsp; ✉ hello@nextgendigitalhub.org</p>
      </div>
      <div class="card" style="padding:0;overflow:hidden;">
        <iframe title="NextGen Digital Hub location map" src="https://www.google.com/maps?q=Nairobi,Kenya&output=embed" width="100%" height="260" style="border:0;display:block;" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
      </div>
      <div class="form-note" style="margin-top:16px;">Update the phone number, email, and exact hub address above before publishing — placeholders are used here.</div>
    </div>
  </div>
</section>
"""

page(
    "contact.html",
    "Contact Us — NextGen Digital Hub",
    "Contact NextGen Digital Hub for enrollment, volunteering, partnership, or donation inquiries.",
    content,
)
