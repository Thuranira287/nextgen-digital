(function () {
  'use strict';

  let pendingChallengeToken = null;

  document.addEventListener('DOMContentLoaded', () => {
    // Tab switching
    document.querySelectorAll('[data-auth-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('[data-auth-tab]').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.auth-form').forEach((f) => f.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(tab.getAttribute('data-auth-tab') + '-form').classList.add('active');
      });
    });

    document.getElementById('google-login-btn').href = window.NGDH_API.googleLoginUrl();
    document.getElementById('microsoft-login-btn').href = window.NGDH_API.microsoftLoginUrl();

    const passkeyBtn = document.getElementById('passkey-login-btn');
    if (window.NGDH_WEBAUTHN && window.NGDH_WEBAUTHN.isSupported()) {
      passkeyBtn.style.display = '';
      passkeyBtn.addEventListener('click', async () => {
        const email = document.getElementById('li-email').value.trim() || prompt('Enter your email to sign in with a passkey:');
        if (!email) return;
        passkeyBtn.disabled = true;
        passkeyBtn.textContent = 'Waiting for your passkey…';
        try {
          const options = await window.NGDH_API.webAuthnLoginOptions(email);
          const response = await window.NGDH_WEBAUTHN.getPasskey(options);
          await window.NGDH_API.webAuthnLoginVerify(email, response);
          await redirectByRole();
        } catch (err) {
          showStatus(loginForm, false, 'Passkey sign-in failed: ' + (err.message || 'please try again'));
          passkeyBtn.disabled = false;
          passkeyBtn.textContent = '🔑 Sign in with a passkey';
        }
      });
    }

    function showStatus(form, ok, msg) {
      const el = form.querySelector('.form-status');
      if (!el) return;
      el.textContent = msg;
      el.className = 'form-status show ' + (ok ? 'ok' : 'err');
    }

    function showForm(name) {
      document.querySelectorAll('.auth-form').forEach((f) => f.classList.remove('active'));
      document.getElementById(name + '-form').classList.add('active');
      document.querySelectorAll('.auth-tab').forEach((t) => t.classList.remove('active'));
    }

    async function redirectByRole() {
      try {
        const me = await window.NGDH_API.me();
        const staffRoles = ['SUPER_ADMIN', 'ADMINISTRATOR', 'FINANCE', 'TRAINER'];
        window.location.href = staffRoles.includes(me.role) ? 'portal-admin.html' : 'portal-student.html';
      } catch {
        window.location.href = 'portal-student.html';
      }
    }

    // If redirected back from Google/Microsoft with a token in the URL fragment, use it immediately.
    if (window.NGDH_API.setAccessTokenFromOAuthRedirect()) {
      redirectByRole();
      return;
    }

    const verificationToken = new URLSearchParams(window.location.search).get('verifyEmail');
    if (verificationToken) {
      showForm('login');
      const statusForm = document.getElementById('login-form');
      showStatus(statusForm, true, 'Verifying your email…');
      window.NGDH_API.verifyEmail(verificationToken)
        .then(() => {
          showStatus(statusForm, true, 'Email verified — you can now log in.');
          window.history.replaceState({}, document.title, 'portal-login.html');
        })
        .catch((err) => showStatus(statusForm, false, err.message || 'Verification link is invalid or has expired'));
    }

    const loginForm = document.getElementById('login-form');
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = loginForm.querySelector('[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Logging in…';
      try {
        const result = await window.NGDH_API.login({
          email: loginForm.email.value,
          password: loginForm.password.value,
        });
        if (result && result.mfaRequired) {
          pendingChallengeToken = result.challengeToken;
          showForm('mfa');
          document.getElementById('mfa-code').focus();
          return;
        }
        showStatus(loginForm, true, 'Success — redirecting…');
        await redirectByRole();
      } catch (err) {
        showStatus(loginForm, false, err.message || 'Login failed');
        const resendBtn = document.getElementById('resend-verification-btn');
        resendBtn.style.display = err.message === 'Email address is not verified' ? '' : 'none';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Log in';
      }
    });

    const mfaForm = document.getElementById('mfa-form');
    mfaForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = mfaForm.querySelector('[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Verifying…';
      try {
        await window.NGDH_API.completeMfaChallenge({ challengeToken: pendingChallengeToken, code: mfaForm.code.value });
        showStatus(mfaForm, true, 'Success — redirecting…');
        await redirectByRole();
      } catch (err) {
        showStatus(mfaForm, false, err.message || 'Incorrect code');
        btn.disabled = false;
        btn.textContent = 'Verify';
      }
    });
    document.getElementById('mfa-back-btn').addEventListener('click', () => {
      pendingChallengeToken = null;
      showForm('login');
      document.querySelector('[data-auth-tab="login"]').classList.add('active');
    });

    document.getElementById('resend-verification-btn').addEventListener('click', async () => {
      const btn = document.getElementById('resend-verification-btn');
      const email = loginForm.email.value.trim();
      if (!email) return;
      btn.disabled = true;
      btn.textContent = 'Sending…';
      try {
        await window.NGDH_API.resendEmailVerification(email);
        showStatus(loginForm, true, 'If an unverified account exists for this email, a new verification link has been sent.');
      } catch (err) {
        showStatus(loginForm, false, err.message || 'Could not resend verification email');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Resend verification email';
      }
    });

    const registerForm = document.getElementById('register-form');
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = registerForm.querySelector('[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Creating account…';
      try {
        const result = await window.NGDH_API.register({
          fullName: registerForm.fullName.value,
          email: registerForm.email.value,
          phone: registerForm.phone.value || undefined,
          password: registerForm.password.value,
        });
        showStatus(registerForm, true, `Account created for ${result.email}. Check your email and verify your address before logging in.`);
      } catch (err) {
        showStatus(registerForm, false, err.message || 'Registration failed');
        btn.disabled = false;
        btn.textContent = 'Create account';
      }
    });

    // If a session already exists (valid refresh cookie), skip straight past login.
    window.NGDH_API.restoreSession().then((ok) => {
      if (ok) redirectByRole();
    });
  });
})();
