(function () {
  'use strict';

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

    function showStatus(form, ok, msg) {
      const el = form.querySelector('.form-status');
      if (!el) return;
      el.textContent = msg;
      el.className = 'form-status show ' + (ok ? 'ok' : 'err');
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

    const loginForm = document.getElementById('login-form');
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = loginForm.querySelector('[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Logging in…';
      try {
        await window.NGDH_API.login({
          email: loginForm.email.value,
          password: loginForm.password.value,
        });
        showStatus(loginForm, true, 'Success — redirecting…');
        await redirectByRole();
      } catch (err) {
        showStatus(loginForm, false, err.message || 'Login failed');
        btn.disabled = false;
        btn.textContent = 'Log in';
      }
    });

    const registerForm = document.getElementById('register-form');
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = registerForm.querySelector('[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Creating account…';
      try {
        await window.NGDH_API.register({
          fullName: registerForm.fullName.value,
          email: registerForm.email.value,
          phone: registerForm.phone.value || undefined,
          password: registerForm.password.value,
        });
        showStatus(registerForm, true, 'Account created — redirecting…');
        window.location.href = 'portal-student.html';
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
