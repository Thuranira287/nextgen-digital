from build import page

content = """
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Volunteer</div>
    <span class="eyebrow">Get involved</span>
    <h1>Teach, mentor, or lend your skills.</h1>
    <p class="lede">We rely on volunteer trainers, mentors, and specialists to keep every track running. A few hours a month makes a measurable difference.</p>
  </div>
</section>

<section class="section">
  <div class="wrap grid grid-3">
    <div class="card reveal">
      <div class="icon-tile">🎓</div>
      <h3>Trainer</h3>
      <p>Lead or co-lead sessions in your area of expertise — coding, cybersecurity, AI, or digital literacy.</p>
      <div class="meta"><span>4+ hrs/week</span><span>In-person</span></div>
    </div>
    <div class="card reveal" style="transition-delay:.05s">
      <div class="icon-tile">🤝</div>
      <h3>Mentor</h3>
      <p>Guide a small group of learners through their course and early career steps.</p>
      <div class="meta"><span>2 hrs/week</span><span>Hybrid</span></div>
    </div>
    <div class="card reveal" style="transition-delay:.1s">
      <div class="icon-tile">🛠</div>
      <h3>Specialist</h3>
      <p>One-off workshops, curriculum review, or technical support for our hubs.</p>
      <div class="meta"><span>Flexible</span><span>Remote/In-person</span></div>
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap wrap-narrow">
    <div class="section-head center reveal">
      <span class="eyebrow">Apply</span>
      <h2>Volunteer application</h2>
      <p>Tell us a bit about yourself — we'll follow up within a week.</p>
    </div>
    <form class="card form-grid reveal" data-handle data-form-type="volunteer">
      <div class="field-row">
        <div class="field"><label for="v-name">Full name</label><input id="v-name" name="name" type="text" required /></div>
        <div class="field"><label for="v-email">Email</label><input id="v-email" name="email" type="email" required /></div>
      </div>
      <div class="field-row">
        <div class="field"><label for="v-phone">Phone number</label><input id="v-phone" name="phone" type="tel" required /></div>
        <div class="field"><label for="v-role">Interested role</label>
          <select id="v-role" name="role" required>
            <option value="">Select one</option>
            <option value="TRAINER">Trainer</option>
            <option value="MENTOR">Mentor</option>
            <option value="SPECIALIST">Specialist / one-off</option>
            <option value="UNSURE">Not sure yet</option>
          </select>
        </div>
      </div>
      <div class="field"><label for="v-skills">Relevant skills or experience</label><textarea id="v-skills" name="skills" placeholder="e.g. Web development, cybersecurity, teaching experience..." required></textarea></div>
      <div class="field"><label for="v-availability">Availability</label><input id="v-availability" name="availability" type="text" placeholder="e.g. Weekday evenings, weekends" /></div>
      <label class="checkbox-row"><input type="checkbox" required /> I confirm the information above is accurate and I'm available for a background reference check, as required for roles working with minors.</label>
      <button class="btn btn-primary btn-lg" type="submit">Submit application</button>
      <div class="form-status" role="status" aria-live="polite"></div>
    </form>
  </div>
</section>
"""

page(
    "volunteer.html",
    "Volunteer — NextGen Digital Hub",
    "Become a volunteer trainer, mentor, or specialist with NextGen Digital Hub and help Kenyan youth build digital, coding, AI, and cybersecurity skills.",
    content,
)
