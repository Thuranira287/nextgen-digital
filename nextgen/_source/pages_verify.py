from build import page

content = """
<section class="page-hero">
  <div class="wrap wrap-narrow">
    <div class="breadcrumb"><a href="index.html">Home</a> / Verify Certificate</div>
    <span class="eyebrow">Certificate verification</span>
    <h1>Verify a NextGen Digital Hub certificate</h1>
    <p class="lede">Enter the verification code printed on the certificate (or scan its QR code) to confirm it's genuine.</p>
  </div>
</section>
<section class="section">
  <div class="wrap wrap-narrow">
    <div class="card">
      <div class="form-grid">
        <div class="field">
          <label for="verify-code">Verification code</label>
          <input id="verify-code" type="text" placeholder="NGDH-2026-XXXXXXXXXXXX" />
        </div>
        <button class="btn btn-primary btn-lg" id="verify-btn" type="button">Verify</button>
      </div>
      <div id="verify-result" style="margin-top:24px;"></div>
    </div>
  </div>
</section>
<script>
(function () {
  function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function render(result, code) {
    const el = document.getElementById('verify-result');
    if (!result.valid) {
      el.innerHTML = '<div class="card" style="border-color:#c22a2a;"><span class="pill pill-danger" style="margin-bottom:10px;display:inline-block;">Not valid</span><p style="margin:0;">We could not verify a certificate with code <strong>' + escapeHtml(code) + '</strong>. Double-check the code and try again.</p></div>';
      return;
    }
    el.innerHTML = '<div class="card" style="border-color:#1a8f4e;">' +
      '<span class="pill pill-success" style="margin-bottom:14px;display:inline-block;">Verified</span>' +
      '<table class="simple-table">' +
      '<tr><th>Recipient</th><td>' + escapeHtml(result.recipientName) + '</td></tr>' +
      '<tr><th>Course</th><td>' + escapeHtml(result.courseTitle) + '</td></tr>' +
      '<tr><th>Issued</th><td>' + new Date(result.issuedAt).toLocaleDateString() + '</td></tr>' +
      '</table></div>';
  }
  async function runVerify(code) {
    const el = document.getElementById('verify-result');
    if (!code) return;
    el.innerHTML = '<div class="spinner-row">Checking…</div>';
    try {
      const result = await window.NGDH_API.verifyCertificate(code);
      render(result, code);
    } catch (err) {
      el.innerHTML = '<div class="card"><p style="margin:0;">Something went wrong verifying this certificate: ' + escapeHtml(err.message) + '</p></div>';
    }
  }
  document.addEventListener('DOMContentLoaded', function () {
    const btn = document.getElementById('verify-btn');
    const input = document.getElementById('verify-code');
    btn.addEventListener('click', () => runVerify(input.value.trim()));
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') runVerify(input.value.trim()); });
    const params = new URLSearchParams(window.location.search);
    const codeFromUrl = params.get('code');
    if (codeFromUrl) {
      input.value = codeFromUrl;
      runVerify(codeFromUrl);
    }
  });
})();
</script>
"""

page(
    "verify.html",
    "Verify a Certificate — NextGen Digital Hub",
    "Verify the authenticity of a NextGen Digital Hub course completion certificate using its unique verification code.",
    content,
)
