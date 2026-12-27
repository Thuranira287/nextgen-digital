(function () {
  'use strict';

  const query = new URLSearchParams(window.location.search);
  const code = query.get('code');
  const status = document.getElementById('certificate-status');
  const sheet = document.getElementById('certificate-sheet');
  const downloadButton = document.getElementById('download-certificate');

  downloadButton.addEventListener('click', () => window.print());

  async function loadCertificate() {
    if (!code) {
      status.textContent = 'Certificate code is missing.';
      status.className = 'form-status show err';
      return;
    }

    try {
      const certificate = await window.NGDH_API.verifyCertificate(code);
      if (!certificate.valid || certificate.status !== 'ISSUED') {
        status.textContent = 'This certificate is not valid or has not been officially signed.';
        status.className = 'form-status show err';
        return;
      }

      document.getElementById('certificate-recipient').textContent = certificate.recipientName;
      document.getElementById('certificate-course').textContent = certificate.courseTitle;
      const signedDate = certificate.approvedAt || certificate.issuedAt;
      document.getElementById('certificate-issued').textContent =
        `Issued ${new Date(signedDate).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}`;
      document.getElementById('certificate-signatory').textContent = certificate.signatoryName;
      document.getElementById('certificate-title').textContent = certificate.signatoryTitle;
      document.getElementById('certificate-code').textContent = certificate.code || code;
      document.getElementById('certificate-qr').src = await window.NGDH_API.certificateQrCode(code);
      sheet.style.display = 'flex';
      status.textContent = 'Signature verified. Your certificate is ready to download.';
      status.className = 'form-status show ok';
      downloadButton.disabled = false;
      document.getElementById('pdf-hint').style.display = '';
      document.title = `Certificate — ${certificate.courseTitle} — NextGen Digital Hub`;
    } catch (error) {
      status.textContent = `Could not verify this certificate: ${error.message}`;
      status.className = 'form-status show err';
    }
  }

  document.addEventListener('DOMContentLoaded', loadCertificate);
})();
