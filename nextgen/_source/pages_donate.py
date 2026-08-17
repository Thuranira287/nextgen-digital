from build import page

content = """
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Donate</div>
    <span class="eyebrow">Support our work</span>
    <h1>Your gift funds a learner's first step.</h1>
    <p class="lede">Every shilling goes toward trainer time, devices, materials, and certification for young people who couldn't otherwise access this training.</p>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="grid grid-3">
      <div class="card tier-card reveal">
        <span class="tag">One learner, one course</span>
        <div class="amount">KES 2,000</div>
        <p>Sponsors one learner through a full Digital Literacy course, materials included.</p>
      </div>
      <div class="card tier-card featured reveal" style="transition-delay:.05s">
        <span class="badge">Most chosen</span>
        <span class="tag">Full track sponsorship</span>
        <div class="amount">KES 8,000</div>
        <p>Covers a learner's full Coding Academy or Cybersecurity Training track.</p>
      </div>
      <div class="card tier-card reveal" style="transition-delay:.1s">
        <span class="tag">Hub support</span>
        <div class="amount">KES 25,000</div>
        <p>Funds equipment, internet, and hub upkeep for a month at one site.</p>
      </div>
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap wrap-narrow">
    <div class="section-head center reveal">
      <span class="eyebrow">Give today</span>
      <h2>Choose how to give</h2>
    </div>
    <div class="card reveal">
      <div class="form-note" style="margin-bottom:22px;">
        This form submits straight to the NextGen Digital Hub API. Card and PayPal payments are live once you set your Stripe/PayPal keys in the backend's <code>.env</code>. M-Pesa/Airtel STK push is live once you set your Daraja/Airtel merchant credentials — until then, choosing those (or "Bank transfer / other") records your donation as pending and our team follows up with payment details and a receipt.
      </div>
      <form class="form-grid" data-handle data-form-type="donation">
        <div class="field-row">
          <div class="field"><label for="d-name">Full name</label><input id="d-name" name="name" type="text" required /></div>
          <div class="field"><label for="d-email">Email</label><input id="d-email" name="email" type="email" required /></div>
        </div>
        <div class="field-row">
          <div class="field"><label for="d-amount">Amount (KES)</label><input id="d-amount" name="amount" type="number" min="1" step="1" placeholder="2000" required /></div>
          <div class="field"><label for="d-freq">Frequency</label>
            <select id="d-freq" name="frequency">
              <option>One-time</option>
              <option>Monthly</option>
            </select>
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label for="d-provider">How would you like to pay?</label>
            <select id="d-provider" name="provider" onchange="document.getElementById('d-msisdn-field').style.display = (this.value==='MPESA'||this.value==='AIRTEL_MONEY') ? 'block' : 'none';">
              <option value="MANUAL">Bank transfer / other (we'll follow up)</option>
              <option value="MPESA">M-Pesa STK Push</option>
              <option value="AIRTEL_MONEY">Airtel Money</option>
              <option value="STRIPE">Card (Stripe)</option>
              <option value="PAYPAL">PayPal</option>
            </select>
          </div>
          <div class="field" id="d-msisdn-field" style="display:none;"><label for="d-msisdn">Phone number (for STK push)</label><input id="d-msisdn" name="msisdn" type="tel" placeholder="2547XXXXXXXX" /></div>
        </div>
        <label class="checkbox-row"><input type="checkbox" name="anonymous" /> Keep my donation anonymous in public reporting</label>
        <button class="btn btn-primary btn-lg" type="submit">Donate</button>
        <div class="form-note" data-donation-instructions style="display:none;"></div>
        <div class="form-status" role="status" aria-live="polite"></div>
      </form>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap wrap-narrow text-center reveal">
    <span class="eyebrow">Corporate &amp; institutional giving</span>
    <h2>Sponsorship packages</h2>
    <p>Sponsor a full cohort, a hub, or a named scholarship. We provide branding, impact reporting, and tax-ready receipts for corporate donors.</p>
    <a class="btn btn-ghost btn-lg" href="contact.html">Talk to our partnerships team</a>
  </div>
</section>
"""

page(
    "donate.html",
    "Donate — NextGen Digital Hub",
    "Support NextGen Digital Hub with a one-time or monthly donation. Sponsor a learner's digital literacy, coding, AI, or cybersecurity training.",
    content,
)
