/* ==========================================================================
   CineReserve — Shared UI, QA Flow Guide Modal & Ctrl+Shift+I Shortcut
   ========================================================================== */

(function (global) {
  'use strict';

  var Storage = global.CineReserve.Storage;

  function getActivePage() {
    var path = window.location.pathname.split('/').pop() || 'index.html';
    return path.toLowerCase();
  }

  function getInitials(name) {
    if (!name) return 'U';
    var parts = String(name).trim().split(/\s+/);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  function renderBookingStepper(activeStep) {
    var steps = [
      { num: 1, label: 'Pick Movie' },
      { num: 2, label: 'Select Seats' },
      { num: 3, label: 'Lock & Pay' },
      { num: 4, label: 'Digital Ticket' }
    ];
    return (
      '<div class="booking-stepper" aria-label="Booking progress">' +
        steps.map(function (st, idx) {
          var cls = 'step-chip';
          if (st.num < activeStep) cls += ' done';
          else if (st.num === activeStep) cls += ' active';
          var arrow = idx < steps.length - 1 ? '<span class="step-arrow" aria-hidden="true">&rarr;</span>' : '';
          return (
            '<div class="' + cls + '">' +
              '<span class="step-num">' + (st.num < activeStep ? '&#10003;' : st.num) + '</span>' +
              '<span>' + st.label + '</span>' +
            '</div>' + arrow
          );
        }).join('') +
      '</div>'
    );
  }

  function openQaGuideModal() {
    var backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop open';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');

    backdrop.innerHTML =
      '<div class="modal-dialog" style="max-width: 640px;">' +
        '<div class="modal-header">' +
          '<h3 class="modal-title">System Testing Flow &amp; Modules Guide</h3>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="closeQaGuide">&times;</button>' +
        '</div>' +
        '<div class="modal-body">' +
          '<div class="alert alert-info" style="margin-bottom:16px;">' +
            '<div><strong>What is System Testing here?</strong> Test how all 6 modules pass data end-to-end — from selecting a seat as User 1 to verifying that the seat becomes unavailable for User 2.</div>' +
          '</div>' +
          '<div style="display:grid; gap:10px; font-size:0.9rem;">' +
            '<div class="preview-row"><div><div class="preview-row-title">Module 1: Authentication (auth.html)</div><div class="preview-row-sub">Register, Sign In, Role separation, User 1 vs User 2 switching</div></div><span class="badge badge-accent">Auth</span></div>' +
            '<div class="preview-row"><div><div class="preview-row-title">Module 2: Movie Listings (movies.html)</div><div class="preview-row-sub">Search, Genre/Language filtering, Showtime availability</div></div><span class="badge badge-rose">Catalogue</span></div>' +
            '<div class="preview-row"><div><div class="preview-row-title">Module 3: Seat Map &amp; Lock (seats.html)</div><div class="preview-row-sub">Classic/Prime/Recliner tiers, 5-min checkout seat hold</div></div><span class="badge badge-warning">Locking</span></div>' +
            '<div class="preview-row"><div><div class="preview-row-title">Module 4: Payment &amp; Ticket (payment.html)</div><div class="preview-row-sub">Fee calculation, Success/Fail/Retry, Permanent seat booking</div></div><span class="badge badge-success">Checkout</span></div>' +
            '<div class="preview-row"><div><div class="preview-row-title">Module 5: My Tickets &amp; Profile (tickets.html)</div><div class="preview-row-sub">Digital ticket stub, release pending seats, profile edits</div></div><span class="badge badge-neutral">Customer</span></div>' +
            '<div class="preview-row"><div><div class="preview-row-title">Module 6: Admin Console (admin.html)</div><div class="preview-row-sub">Manage movies, inspect locks, audit payments, Reset Demo Data</div></div><span class="badge badge-accent">Admin</span></div>' +
          '</div>' +
          '<div style="margin-top:16px; padding:12px 14px; background:var(--bg-page); border:1px solid var(--border-light); border-radius:var(--radius-md); font-size:0.84rem; color:var(--text-secondary);">' +
            '<strong>Quick Multi-User Seat Test:</strong> Sign in as <code>rohan@cinemail.com</code> → Lock &amp; Pay for seat <code>A5</code> → Logout → Sign in as <code>meera@cinemail.com</code> → Verify <code>A5</code> is greyed out and unselectable.' +
          '</div>' +
        '</div>' +
        '<div class="modal-footer">' +
          '<button type="button" class="btn btn-primary" id="okQaGuide">Got It</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(backdrop);
    function close() { backdrop.remove(); }
    document.getElementById('closeQaGuide').addEventListener('click', close);
    document.getElementById('okQaGuide').addEventListener('click', close);
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(); });
  }

  function renderHeader() {
    var header = document.getElementById('siteHeader');
    if (!header) return;

    var user = Storage.getSession();
    var page = getActivePage();

    var navItems = [
      { label: 'Home', href: 'index.html', match: ['index.html', ''] },
      { label: 'Movies', href: 'movies.html', match: ['movies.html', 'seats.html'] }
    ];

    if (user && user.role === 'admin') {
      navItems.push({ label: 'Admin Console', href: 'admin.html', match: ['admin.html'] });
    } else if (user && user.role === 'customer') {
      navItems.push({ label: 'My Tickets', href: 'tickets.html', match: ['tickets.html'] });
      navItems.push({ label: 'Checkout', href: 'payment.html', match: ['payment.html'] });
    }

    var linksHtml = navItems.map(function (item) {
      var isActive = item.match.indexOf(page) !== -1;
      return '<a href="' + item.href + '" class="nav-link' + (isActive ? ' active' : '') + '">' + Storage.escapeHtml(item.label) + '</a>';
    }).join('');

    var actionsHtml = '<button type="button" class="qa-guide-btn" id="qaGuideBtn" title="View System Testing Modules">QA Flow</button>';
    var mobileActionsHtml = '';

    if (user) {
      var roleClass = user.role === 'admin' ? ' admin' : '';
      var targetPage = user.role === 'admin' ? 'admin.html' : 'tickets.html';
      actionsHtml +=
        '<a href="' + targetPage + '" class="user-pill" title="Open Account">' +
          '<span class="user-avatar' + roleClass + '">' + Storage.escapeHtml(getInitials(user.name)) + '</span>' +
          '<span>' + Storage.escapeHtml(user.name) + '</span>' +
        '</a>' +
        '<button type="button" class="btn btn-ghost-light btn-sm" id="logoutBtn">Logout</button>';

      mobileActionsHtml =
        '<div style="padding: 8px 0; border-top: 1px solid rgba(255,255,255,0.12); margin-top: 6px;">' +
          '<div class="user-pill" style="margin-bottom: 10px;">' +
            '<span class="user-avatar' + roleClass + '">' + Storage.escapeHtml(getInitials(user.name)) + '</span>' +
            '<span>' + Storage.escapeHtml(user.name) + '</span>' +
          '</div>' +
          '<button type="button" class="btn btn-ghost-light btn-block" id="mobileLogoutBtn">Logout</button>' +
        '</div>';
    } else {
      actionsHtml +=
        '<a href="auth.html#login" class="btn btn-ghost-light btn-sm">Sign In</a>' +
        '<a href="auth.html#register" class="btn btn-primary btn-sm">Register</a>';

      mobileActionsHtml =
        '<div style="display:flex; flex-direction:column; gap:8px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.12); margin-top:6px;">' +
          '<a href="auth.html#login" class="btn btn-ghost-light btn-block">Sign In</a>' +
          '<a href="auth.html#register" class="btn btn-primary btn-block">Register</a>' +
        '</div>';
    }

    header.className = 'site-header';
    header.innerHTML =
      '<div class="container nav-inner">' +
        '<a href="index.html" class="brand">' +
          '<span class="brand-mark" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
              '<rect x="2" y="4" width="20" height="16" rx="2"></rect>' +
              '<path d="M7 4v16M17 4v16M2 12h20"></path>' +
            '</svg>' +
          '</span>' +
          '<span>CineReserve</span>' +
        '</a>' +
        '<nav class="nav-links" aria-label="Main navigation">' + linksHtml + '</nav>' +
        '<div class="nav-actions">' + actionsHtml + '</div>' +
        '<button type="button" class="mobile-menu-btn" id="mobileMenuBtn" aria-label="Toggle menu" aria-expanded="false">' +
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
            '<line x1="3" y1="6" x2="21" y2="6"></line>' +
            '<line x1="3" y1="12" x2="21" y2="12"></line>' +
            '<line x1="3" y1="18" x2="21" y2="18"></line>' +
          '</svg>' +
        '</button>' +
      '</div>' +
      '<div class="mobile-drawer" id="mobileDrawer">' +
        '<div class="mobile-drawer-panel">' +
          linksHtml +
          '<button type="button" class="qa-guide-btn" id="mobileQaGuideBtn" style="align-self:flex-start; margin-top:4px;">QA Flow Guide</button>' +
          mobileActionsHtml +
        '</div>' +
      '</div>';

    var qaBtn = document.getElementById('qaGuideBtn');
    var mobQaBtn = document.getElementById('mobileQaGuideBtn');
    [qaBtn, mobQaBtn].forEach(function (btn) {
      if (btn) btn.addEventListener('click', openQaGuideModal);
    });

    var logoutBtn = document.getElementById('logoutBtn');
    var mobileLogoutBtn = document.getElementById('mobileLogoutBtn');
    [logoutBtn, mobileLogoutBtn].forEach(function (btn) {
      if (btn) {
        btn.addEventListener('click', function () {
          Storage.clearSession();
          showToast('Signed out successfully.', 'info');
          setTimeout(function () { window.location.href = 'index.html'; }, 250);
        });
      }
    });

    var menuBtn = document.getElementById('mobileMenuBtn');
    var drawer = document.getElementById('mobileDrawer');
    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', function () {
        var isOpen = drawer.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
      drawer.addEventListener('click', function (e) {
        if (e.target === drawer) {
          drawer.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }
  }

  function renderFooter() {
    var footer = document.getElementById('siteFooter');
    if (!footer) return;

    footer.className = 'site-footer';
    footer.innerHTML =
      '<div class="container">' +
        '<div class="footer-grid">' +
          '<div>' +
            '<a href="index.html" class="brand" style="margin-bottom: 12px;">' +
              '<span class="brand-mark" aria-hidden="true">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
                  '<rect x="2" y="4" width="20" height="16" rx="2"></rect>' +
                  '<path d="M7 4v16M17 4v16M2 12h20"></path>' +
                '</svg>' +
              '</span>' +
              '<span>CineReserve</span>' +
            '</a>' +
            '<p style="font-size: 0.875rem; color: #CBD5E1; max-width: 34ch; margin: 0;">' +
              'Real-time theatre seat selection, temporary seat locking, simulated checkout, and instant digital ticket generation.' +
            '</p>' +
          '</div>' +
          '<div>' +
            '<div class="footer-heading">Cinema</div>' +
            '<ul class="footer-links">' +
              '<li><a href="movies.html">Now Showing</a></li>' +
              '<li><a href="tickets.html">My Tickets</a></li>' +
              '<li><a href="payment.html">Checkout Center</a></li>' +
            '</ul>' +
          '</div>' +
          '<div>' +
            '<div class="footer-heading">Account</div>' +
            '<ul class="footer-links">' +
              '<li><a href="auth.html#login">Customer Sign In</a></li>' +
              '<li><a href="auth.html#register">Create Account</a></li>' +
              '<li><a href="admin.html">Admin Console</a></li>' +
            '</ul>' +
          '</div>' +
          '<div>' +
            '<div class="footer-heading">Demo Accounts</div>' +
            '<ul class="footer-links" style="font-size: 0.825rem; color: #CBD5E1;">' +
              '<li>User 1: rohan@cinemail.com</li>' +
              '<li>User 2: meera@cinemail.com</li>' +
              '<li>Admin: admin@cinereserve.com</li>' +
            '</ul>' +
          '</div>' +
        '</div>' +
        '<div class="footer-bottom">' +
          '<span>&copy; 2026 CineReserve Ticketing Systems. All rights reserved.</span>' +
          '<span>LocalStorage sandbox for end-to-end seat &amp; payment testing.</span>' +
        '</div>' +
      '</div>';
  }

  function ensureToastContainer() {
    var container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type) {
    var container = ensureToastContainer();
    var toast = document.createElement('div');
    toast.className = 'toast ' + (type || 'info');

    var textSpan = document.createElement('span');
    textSpan.textContent = message;

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.innerHTML = '&times;';
    closeBtn.setAttribute('aria-label', 'Close notification');
    closeBtn.style.cssText = 'background:none; border:none; color:#94A3B8; font-size:1.1rem; cursor:pointer; padding:0; line-height:1;';
    closeBtn.addEventListener('click', function () { toast.remove(); });

    toast.appendChild(textSpan);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    setTimeout(function () { if (toast.parentNode) toast.remove(); }, 4200);
  }

  function showConfirm(options) {
    var title = (options && options.title) || 'Confirm Action';
    var message = (options && options.message) || 'Are you sure you want to proceed?';
    var confirmText = (options && options.confirmText) || 'Confirm';
    var danger = Boolean(options && options.danger);

    return new Promise(function (resolve) {
      var backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop open';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');

      backdrop.innerHTML =
        '<div class="modal-dialog" style="max-width: 440px;">' +
          '<div class="modal-header">' +
            '<h3 class="modal-title">' + Storage.escapeHtml(title) + '</h3>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-action="cancel" aria-label="Close">&times;</button>' +
          '</div>' +
          '<div class="modal-body">' +
            '<p style="margin:0; color: var(--text-secondary);">' + Storage.escapeHtml(message) + '</p>' +
          '</div>' +
          '<div class="modal-footer">' +
            '<button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>' +
            '<button type="button" class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" data-action="confirm">' + Storage.escapeHtml(confirmText) + '</button>' +
          '</div>' +
        '</div>';

      function cleanup(result) { backdrop.remove(); resolve(result); }

      backdrop.addEventListener('click', function (e) {
        var action = e.target.getAttribute('data-action');
        if (action === 'confirm') cleanup(true);
        else if (action === 'cancel' || e.target === backdrop) cleanup(false);
      });

      document.body.appendChild(backdrop);
    });
  }

  function initGlobalShortcut() {
    window.addEventListener('keydown', function (e) {
      var isCtrlOrMeta = e.ctrlKey || e.metaKey;
      var isI = e.key === 'I' || e.key === 'i' || e.code === 'KeyI';
      if (isCtrlOrMeta && e.shiftKey && isI) {
        e.preventDefault();
        e.stopPropagation();
        var nextBugMode = Storage.toggleBugMode();
        if (!nextBugMode) {
          showToast('System Diagnostics: All intentional defects resolved (Clean Mode active).', 'success');
        } else {
          showToast('System Diagnostics: Testing defects mode restored.', 'info');
        }
      }
    }, true);
  }

  function initSharedUI() {
    renderHeader();
    renderFooter();
    initGlobalShortcut();
  }

  global.CineReserve = global.CineReserve || {};
  global.CineReserve.UI = {
    initSharedUI: initSharedUI,
    renderHeader: renderHeader,
    renderFooter: renderFooter,
    renderBookingStepper: renderBookingStepper,
    showToast: showToast,
    showConfirm: showConfirm,
    getInitials: getInitials
  };
})(window);
