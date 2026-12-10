/* ==========================================================================
   CineReserve — Authentication & Session Guards
   ========================================================================== */

(function (global) {
  'use strict';

  var Storage = global.CineReserve.Storage;
  var UI = global.CineReserve.UI;

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  }

  function isValidPhone(phone) {
    var cleaned = String(phone || '').replace(/[\s\-()]/g, '');
    return /^\+?[0-9]{10,15}$/.test(cleaned);
  }

  function requireCustomer(redirectUrl) {
    var user = Storage.getSession();
    if (!user) {
      window.location.href = 'auth.html?redirect=' + encodeURIComponent(redirectUrl || window.location.pathname.split('/').pop()) + '#login';
      return null;
    }
    if (user.role === 'admin') {
      window.location.href = 'admin.html';
      return null;
    }
    return user;
  }

  function requireAdmin() {
    var user = Storage.getSession();
    if (!user) return null;
    if (user.role !== 'admin') return { unauthorized: true, user: user };
    return user;
  }

  function setFieldError(id, msg) {
    var el = document.getElementById(id);
    var err = document.getElementById(id + 'Error');
    if (el) {
      if (msg) el.classList.add('is-invalid');
      else el.classList.remove('is-invalid');
    }
    if (err) err.textContent = msg || '';
  }

  function clearErrors(ids) {
    ids.forEach(function (id) { setFieldError(id, ''); });
  }

  function initAuthPage() {
    var tabButtons = document.querySelectorAll('[data-auth-tab]');
    var panels = document.querySelectorAll('[data-auth-panel]');
    var authBanner = document.getElementById('authAlert');
    if (!tabButtons.length) return;

    function switchTab(target) {
      tabButtons.forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-auth-tab') === target);
      });
      panels.forEach(function (panel) {
        panel.style.display = panel.getAttribute('data-auth-panel') === target ? 'block' : 'none';
      });
      if (authBanner) authBanner.innerHTML = '';
    }

    function syncFromHash() {
      var hash = (window.location.hash || '#login').replace('#', '');
      if (['login', 'register', 'forgot'].indexOf(hash) === -1) hash = 'login';
      switchTab(hash);
    }

    tabButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tab = btn.getAttribute('data-auth-tab');
        window.location.hash = tab;
        switchTab(tab);
      });
    });

    window.addEventListener('hashchange', syncFromHash);
    syncFromHash();

    var existingUser = Storage.getSession();
    if (existingUser && authBanner) {
      var target = existingUser.role === 'admin' ? 'admin.html' : 'tickets.html';
      authBanner.innerHTML =
        '<div class="alert alert-info">' +
          '<div><strong>Signed in</strong> as ' + Storage.escapeHtml(existingUser.name) + '. <a href="' + target + '" style="text-decoration:underline; font-weight:600;">Continue to account</a></div>' +
        '</div>';
    }

    var loginForm = document.getElementById('loginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', function (e) {
        e.preventDefault();
        clearErrors(['loginEmail', 'loginPassword']);
        if (authBanner) authBanner.innerHTML = '';

        var email = document.getElementById('loginEmail').value.trim();
        var password = document.getElementById('loginPassword').value;
        var hasError = false;

        if (!email || !isValidEmail(email)) {
          setFieldError('loginEmail', 'Please enter a valid email address.');
          hasError = true;
        }
        if (!password) {
          setFieldError('loginPassword', 'Password is required.');
          hasError = true;
        }
        if (hasError) return;

        var users = Storage.getUsers();
        var matched = users.find(function (u) {
          return u.email.toLowerCase() === email.toLowerCase() && u.password === password;
        });

        if (!matched) {
          if (authBanner) {
            authBanner.innerHTML = '<div class="alert alert-danger">Invalid email or password. Please try again.</div>';
          }
          return;
        }

        Storage.setSession(matched);
        UI.showToast('Welcome back, ' + matched.name + '!', 'success');

        var params = new URLSearchParams(window.location.search);
        var redirect = params.get('redirect');
        setTimeout(function () {
          if (matched.role === 'admin') {
            window.location.href = 'admin.html';
          } else if (redirect) {
            window.location.href = redirect;
          } else {
            window.location.href = 'movies.html';
          }
        }, 280);
      });
    }

    var registerForm = document.getElementById('registerForm');
    if (registerForm) {
      registerForm.addEventListener('submit', function (e) {
        e.preventDefault();
        clearErrors(['regName', 'regEmail', 'regPhone', 'regPassword', 'regConfirmPassword']);
        if (authBanner) authBanner.innerHTML = '';

        var name = document.getElementById('regName').value.trim();
        var email = document.getElementById('regEmail').value.trim();
        var phone = document.getElementById('regPhone').value.trim();
        var password = document.getElementById('regPassword').value;
        var confirmPassword = document.getElementById('regConfirmPassword').value;

        var bugMode = Storage.isBugMode();
        var hasError = false;

        if (!name || name.length < 2) {
          setFieldError('regName', 'Full name must be at least 2 characters.');
          hasError = true;
        }
        if (!email || !isValidEmail(email)) {
          setFieldError('regEmail', 'Please enter a valid email address.');
          hasError = true;
        }
        if (!phone) {
          setFieldError('regPhone', 'Phone number is required.');
          hasError = true;
        } else if (!bugMode && !isValidPhone(phone)) {
          // Intentional Bug #1a: Phone format validation skipped in Bug Mode
          setFieldError('regPhone', 'Enter a valid 10 to 15 digit phone number.');
          hasError = true;
        }
        if (!password || password.length < 6) {
          setFieldError('regPassword', 'Password must be at least 6 characters.');
          hasError = true;
        }
        if (password !== confirmPassword) {
          setFieldError('regConfirmPassword', 'Passwords do not match.');
          hasError = true;
        }
        if (hasError) return;

        var users = Storage.getUsers();
        var duplicate = users.find(function (u) {
          // Intentional Bug #1b: Case-sensitive duplicate check in Bug Mode
          if (bugMode) return u.email === email;
          return u.email.toLowerCase() === email.toLowerCase();
        });

        if (duplicate) {
          setFieldError('regEmail', 'An account with this email already exists.');
          return;
        }

        var newUser = {
          id: Storage.generateId('USR'),
          name: name,
          email: email,
          phone: phone,
          password: password,
          role: 'customer',
          city: 'Bengaluru',
          createdAt: new Date().toISOString()
        };

        users.push(newUser);
        Storage.saveUsers(users);
        registerForm.reset();

        UI.showToast('Account created! Please sign in.', 'success');
        if (authBanner) {
          authBanner.innerHTML = '<div class="alert alert-success">Account created for <strong>' + Storage.escapeHtml(email) + '</strong>. Sign in below to book tickets.</div>';
        }
        document.getElementById('loginEmail').value = email;
        document.getElementById('loginPassword').value = '';
        window.location.hash = 'login';
        switchTab('login');
      });
    }

    var forgotForm = document.getElementById('forgotForm');
    if (forgotForm) {
      forgotForm.addEventListener('submit', function (e) {
        e.preventDefault();
        clearErrors(['forgotEmail', 'forgotNewPassword']);
        var email = document.getElementById('forgotEmail').value.trim();
        var newPass = document.getElementById('forgotNewPassword').value;
        var err = false;

        if (!email || !isValidEmail(email)) {
          setFieldError('forgotEmail', 'Enter a valid registered email.');
          err = true;
        }
        if (!newPass || newPass.length < 6) {
          setFieldError('forgotNewPassword', 'New password must be at least 6 characters.');
          err = true;
        }
        if (err) return;

        var users = Storage.getUsers();
        var idx = users.findIndex(function (u) { return u.email.toLowerCase() === email.toLowerCase(); });
        if (idx === -1) {
          setFieldError('forgotEmail', 'No account found for this email.');
          return;
        }

        users[idx].password = newPass;
        Storage.saveUsers(users);
        forgotForm.reset();
        UI.showToast('Password reset simulated. You can now sign in.', 'success');
        document.getElementById('loginEmail').value = email;
        window.location.hash = 'login';
        switchTab('login');
      });
    }

    document.querySelectorAll('[data-fill-demo]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var who = btn.getAttribute('data-fill-demo');
        if (who === 'user1') {
          document.getElementById('loginEmail').value = 'rohan@cinemail.com';
          document.getElementById('loginPassword').value = 'User@123';
        } else if (who === 'user2') {
          document.getElementById('loginEmail').value = 'meera@cinemail.com';
          document.getElementById('loginPassword').value = 'User@123';
        } else if (who === 'admin') {
          document.getElementById('loginEmail').value = 'admin@cinereserve.com';
          document.getElementById('loginPassword').value = 'Admin@123';
        }
        window.location.hash = 'login';
        switchTab('login');
        UI.showToast('Demo credentials filled. Click Sign In.', 'info');
      });
    });
  }

  global.CineReserve = global.CineReserve || {};
  global.CineReserve.Auth = {
    isValidEmail: isValidEmail,
    isValidPhone: isValidPhone,
    requireCustomer: requireCustomer,
    requireAdmin: requireAdmin,
    initAuthPage: initAuthPage
  };
})(window);
