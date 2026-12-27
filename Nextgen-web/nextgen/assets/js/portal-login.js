(function () {
  'use strict';

  let pendingChallengeToken = null;

  document.addEventListener('DOMContentLoaded', () => {
    const currentUrl = new URL(window.location.href);
    const currentPath = currentUrl.pathname.replace(/\/+$/, '') || '/';
    const adminEntry = currentUrl.searchParams.has('admin') || currentPath === '/admin';
    const studentEntry = currentPath === '/student';
    const hasVerificationToken = currentUrl.searchParams.has('verifyEmail');
    const verificationToken = currentUrl.searchParams.get('verifyEmail');
    const hasInvitationToken = currentUrl.searchParams.has('acceptInvite');
    const invitationToken = currentUrl.searchParams.get('acceptInvite');
    if (hasVerificationToken) currentUrl.searchParams.delete('verifyEmail');
    if (hasInvitationToken) currentUrl.searchParams.delete('acceptInvite');
    if (hasVerificationToken || hasInvitationToken) {
      window.history.replaceState({}, document.title, `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`);
    }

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
          const redirected = await redirectByRole(loginForm);
          if (!redirected) {
            passkeyBtn.disabled = false;
            passkeyBtn.textContent = '🔑 Sign in with a passkey';
          }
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

    if (adminEntry) {
      document.querySelector('[data-auth-tab="register"]').remove();
      document.querySelector('.auth-tabs').style.display = 'none';
      document.getElementById('login-eyebrow').textContent = 'Administrator Portal';
      document.getElementById('login-heading').textContent = 'Admin Sign In';
      document.getElementById('login-description').textContent = 'Sign in with an administrator account to manage NextGen Digital Hub.';
      document.querySelector('.auth-card > p.muted.text-center').style.display = 'none';
      const portalSwitch = document.getElementById('portal-switch');
      portalSwitch.innerHTML = 'Need the learner portal? <a href="/student">Go to student sign in</a>';
    } else if (studentEntry) {
      document.getElementById('login-eyebrow').textContent = 'Student Portal';
      document.getElementById('login-heading').textContent = 'Student Sign In';
      document.getElementById('login-description').textContent = 'Log in to enroll in courses and continue your learning.';
    }

    async function redirectByRole(statusForm) {
      try {
        const me = await window.NGDH_API.me();
        if (!me || !me.role) throw new Error('Your account role could not be loaded');
        const adminRoles = ['SUPER_ADMIN', 'ADMINISTRATOR', 'FINANCE'];
        if (adminEntry && !adminRoles.includes(me.role)) {
          showStatus(statusForm, false, 'This account does not have administrator access.');
          return false;
        }
        if (!adminEntry && adminRoles.includes(me.role)) {
          showStatus(statusForm, false, 'Administrator accounts must sign in through the admin portal at /admin.');
          return false;
        }
        const dashboardByRole = {
          SUPER_ADMIN: 'portal-admin.html',
          ADMINISTRATOR: 'portal-admin.html',
          FINANCE: 'portal-admin.html',
          TRAINER: 'trainer-dashboard.html',
          VOLUNTEER: 'volunteer-dashboard.html',
        };
        const dashboard = dashboardByRole[me.role];
        window.location.href = dashboard
          ? me.role === 'TRAINER' ? '/trainer' : me.role === 'VOLUNTEER' ? '/volunteer' : '/admin/dashboard'
          : '/student/dashboard';
        return true;
      } catch (err) {
        showStatus(statusForm, false, `Signed in, but your dashboard could not be loaded: ${err.message || 'please try again'}`);
        return false;
      }
    }

    // If redirected back from Google/Microsoft with a token in the URL fragment, use it immediately.
    if (window.NGDH_API.setAccessTokenFromOAuthRedirect()) {
      redirectByRole(document.getElementById('login-form'));
      return;
    }

    if (verificationToken) {
      showForm('login');
      const statusForm = document.getElementById('login-form');
      showStatus(statusForm, true, 'Verifying your email…');
      window.NGDH_API.verifyEmail(verificationToken)
        .then(() => {
          showStatus(statusForm, true, 'Email verified — you can now log in.');
        })
        .catch((err) => showStatus(statusForm, false, err.message || 'Verification link is invalid or has expired'));
    } else if (hasVerificationToken) {
      showForm('login');
      showStatus(document.getElementById('login-form'), false, 'Verification link is invalid or has expired.');
    }

    const loginForm = document.getElementById('login-form');
    const inviteForm = document.getElementById('invite-form');
    if (hasInvitationToken) {
      showForm('invite');
      if (invitationToken) {
        inviteForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = inviteForm.querySelector('[type="submit"]');
          const password = inviteForm.password.value;
          if (password !== inviteForm.confirmPassword.value) {
            showStatus(inviteForm, false, 'Passwords do not match.');
            return;
          }
          btn.disabled = true;
          btn.textContent = 'Setting password…';
          try {
            const result = await window.NGDH_API.acceptStaffInvitation({ token: invitationToken, password });
            document.getElementById('li-email').value = result.email;
            showForm('login');
            showStatus(loginForm, true, 'Invitation accepted. Your account is ready — log in with your new password.');
          } catch (err) {
            showStatus(inviteForm, false, err.message || 'This invitation is invalid or has expired.');
            btn.disabled = false;
            btn.textContent = 'Set password and accept invitation';
          }
        });
      } else {
        showStatus(inviteForm, false, 'Invitation link is invalid or has expired.');
      }
    }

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
        await redirectByRole(loginForm);
      } catch (err) {
        showStatus(loginForm, false, err.message || 'Login failed');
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
        const redirected = await redirectByRole(mfaForm);
        if (!redirected) {
          btn.disabled = false;
          btn.textContent = 'Verify';
        }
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
      if (!email) {
        showStatus(loginForm, false, 'Enter your email address first.');
        loginForm.email.focus();
        return;
      }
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
        const message = err.status === 503
          ? 'Your account was created, but the verification email could not be sent. Go to Log In and use Resend verification email.'
          : err.message || 'Registration failed';
        showStatus(registerForm, false, message);
        btn.disabled = false;
        btn.textContent = 'Create account';
      }
    });

    // If a session already exists (valid refresh cookie), skip straight past login.
    if (!hasVerificationToken && !hasInvitationToken) {
      window.NGDH_API.restoreSession().then((ok) => {
        if (ok) redirectByRole(loginForm);
      });
    }
  });
})();
