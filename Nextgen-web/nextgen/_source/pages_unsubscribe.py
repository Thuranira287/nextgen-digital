from build import page

content = """
<section class="page-hero">
  <div class="wrap wrap-narrow">
    <div class="breadcrumb"><a href="index.html">Home</a> / Unsubscribe</div>
    <span class="eyebrow">Newsletter</span>
    <h1>Unsubscribe</h1>
    <p class="lede">Sorry to see you go. Confirm your email below to stop receiving newsletter emails.</p>
  </div>
</section>
<section class="section">
  <div class="wrap wrap-narrow">
    <div class="card">
      <div class="form-grid">
        <div class="field"><label for="unsub-email">Email address</label><input id="unsub-email" type="email" placeholder="you@email.com" /></div>
        <button class="btn btn-primary btn-lg" id="unsub-btn" type="button">Unsubscribe</button>
      </div>
      <div id="unsub-result" style="margin-top:20px;"></div>
    </div>
  </div>
</section>
<script>
(function () {
  document.addEventListener('DOMContentLoaded', function () {
    const params = new URLSearchParams(window.location.search);
    const emailFromUrl = params.get('email');
    const input = document.getElementById('unsub-email');
    if (emailFromUrl) input.value = emailFromUrl;

    document.getElementById('unsub-btn').addEventListener('click', async function () {
      const email = input.value.trim();
      const result = document.getElementById('unsub-result');
      if (!email) return;
      result.innerHTML = '<div class="spinner-row">Processing…</div>';
      try {
        await window.NGDH_API.subscribeNewsletter; // no-op reference to ensure api.js loaded
        const res = await fetch(window.NGDH_CONFIG.API_BASE_URL + '/newsletter/unsubscribe', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email })
        });
        if (res.ok) {
          result.innerHTML = '<div class="card" style="border-color:#1a8f4e;"><p style="margin:0;">You\\'ve been unsubscribed. Sorry to see you go!</p></div>';
        } else {
          result.innerHTML = '<div class="card"><p style="margin:0;">Something went wrong. Please try again.</p></div>';
        }
      } catch (err) {
        result.innerHTML = '<div class="card"><p style="margin:0;">Something went wrong: ' + err.message + '</p></div>';
      }
    });
  });
})();
</script>
"""

page(
    "unsubscribe.html",
    "Unsubscribe — NextGen Digital Hub Newsletter",
    "Unsubscribe from the NextGen Digital Hub newsletter.",
    content,
)
