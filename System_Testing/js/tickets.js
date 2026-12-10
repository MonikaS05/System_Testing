/* ==========================================================================
   CineReserve — Customer Dashboard (My Tickets & Profile Settings)
   ========================================================================== */

(function (global) {
  'use strict';

  var Storage = global.CineReserve.Storage;
  var UI = global.CineReserve.UI;
  var Auth = global.CineReserve.Auth;
  var Payment = global.CineReserve.Payment;

  function initTicketsPage() {
    var root = document.getElementById('ticketsRoot');
    if (!root) return;

    var sessionUser = Auth.requireCustomer('tickets.html');
    if (!sessionUser) return;

    var activeTab = 'tickets';

    function render() {
      var user = Storage.getSession();
      if (!user) return;

      var movies = Storage.getMovies();
      var showtimes = Storage.getShowtimes();
      var bookings = Storage.getBookings().filter(function (b) { return b.userId === user.id; });
      var payments = Storage.getPayments().filter(function (p) { return p.userId === user.id; });

      var confirmed = bookings.filter(function (b) { return b.status === 'Confirmed'; });
      var pending = bookings.filter(function (b) { return b.status === 'Pending Payment'; });
      var completedPayments = payments.filter(function (p) { return p.status === 'Completed'; });
      var totalSpent = completedPayments.reduce(function (sum, p) { return sum + (Number(p.amount) || 0); }, 0);

      var kpiHtml =
        '<div class="kpi-grid">' +
          '<div class="card kpi-card"><div class="kpi-label">Confirmed Tickets</div><div class="kpi-value">' + confirmed.length + '</div><div class="kpi-sub">Ready for theatre entry</div></div>' +
          '<div class="card kpi-card"><div class="kpi-label">Pending Seat Locks</div><div class="kpi-value">' + pending.length + '</div><div class="kpi-sub">' + (pending.length ? '<a href="payment.html" style="color:var(--accent-600); font-weight:600;">Complete checkout &rarr;</a>' : 'No active locks') + '</div></div>' +
          '<div class="card kpi-card"><div class="kpi-label">Total Spent</div><div class="kpi-value">' + Storage.formatCurrency(totalSpent) + '</div><div class="kpi-sub">' + completedPayments.length + ' completed payments</div></div>' +
          '<div class="card kpi-card"><div class="kpi-label">Account City</div><div class="kpi-value" style="font-size:1.25rem; padding-top:4px;">' + Storage.escapeHtml(user.city || 'Bengaluru') + '</div><div class="kpi-sub">' + Storage.escapeHtml(user.id) + '</div></div>' +
        '</div>';

      var tabsHtml =
        '<div class="tabs-bar">' +
          '<button type="button" class="tab-btn' + (activeTab === 'tickets' ? ' active' : '') + '" data-tkt-tab="tickets">My Tickets (' + bookings.length + ')</button>' +
          '<button type="button" class="tab-btn' + (activeTab === 'payments' ? ' active' : '') + '" data-tkt-tab="payments">Payment History (' + payments.length + ')</button>' +
          '<button type="button" class="tab-btn' + (activeTab === 'profile' ? ' active' : '') + '" data-tkt-tab="profile">Profile Settings</button>' +
        '</div>';

      var contentHtml = '';

      if (activeTab === 'tickets') {
        if (bookings.length === 0) {
          contentHtml =
            '<div class="card empty-state">' +
              '<h3>No movie tickets yet</h3>' +
              '<p>Browse current showtimes, pick your seats, and complete simulated checkout to generate your digital ticket.</p>' +
              '<a href="movies.html" class="btn btn-primary">Explore Movies</a>' +
            '</div>';
        } else {
          var cardsHtml = bookings.slice().reverse().map(function (b) {
            var m = movies.find(function (mv) { return mv.id === b.movieId; });
            var sh = showtimes.find(function (s) { return s.id === b.showId; });

            if (b.status === 'Confirmed') {
              return Payment.buildTicketStubHtml(b, m, sh);
            }

            var badge = b.status === 'Pending Payment'
              ? '<span class="badge badge-warning">Pending Payment</span>'
              : '<span class="badge badge-neutral">Cancelled</span>';

            return (
              '<div class="card card-body" style="margin-bottom:16px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:16px;">' +
                '<div>' +
                  '<div style="display:flex; gap:8px; align-items:center; margin-bottom:6px;">' + badge + '<code>' + Storage.escapeHtml(b.id) + '</code></div>' +
                  '<h3 style="margin:0 0 4px; font-size:1.1rem;">' + Storage.escapeHtml(m ? m.title : b.movieId) + '</h3>' +
                  '<div style="font-size:0.875rem; color:var(--text-secondary);">' + Storage.escapeHtml(sh ? sh.theatre + ' • ' + sh.time : '') + ' &bull; Seats: <strong>' + Storage.escapeHtml((b.seats || []).join(', ')) + '</strong></div>' +
                '</div>' +
                (b.status === 'Pending Payment'
                  ? '<div style="display:flex; gap:8px;">' +
                      '<a href="payment.html?bookingId=' + encodeURIComponent(b.id) + '" class="btn btn-accent btn-sm">Pay Now</a>' +
                      '<button type="button" class="btn btn-secondary btn-sm" data-cancel-booking="' + Storage.escapeHtml(b.id) + '">Release Seats</button>' +
                    '</div>'
                  : '<a href="movies.html" class="btn btn-secondary btn-sm">Book Again</a>'
                ) +
              '</div>'
            );
          }).join('');
          contentHtml = cardsHtml;
        }
      } else if (activeTab === 'payments') {
        var payRows = payments.slice().reverse().map(function (p) {
          var badge = p.status === 'Completed'
            ? '<span class="badge badge-success">Completed</span>'
            : '<span class="badge badge-danger">Failed</span>';
          return (
            '<tr>' +
              '<td><code>' + Storage.escapeHtml(p.transactionId) + '</code></td>' +
              '<td>' + Storage.escapeHtml(p.movieTitle) + '</td>' +
              '<td>' + Storage.escapeHtml((p.seats || []).join(', ')) + '</td>' +
              '<td>' + Storage.escapeHtml(p.method) + '</td>' +
              '<td><strong>' + Storage.formatCurrency(p.amount) + '</strong></td>' +
              '<td>' + badge + '</td>' +
              '<td>' + Storage.formatDateTime(p.createdAt) + '</td>' +
            '</tr>'
          );
        }).join('');

        contentHtml =
          '<div class="card">' +
            '<div class="card-header"><h2 class="card-title">Payment Transactions</h2></div>' +
            (payments.length === 0
              ? '<div class="empty-state"><h3>No transactions recorded</h3></div>'
              : '<div class="table-wrap"><table class="data-table"><thead><tr><th>Transaction ID</th><th>Movie</th><th>Seats</th><th>Method</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>' + payRows + '</tbody></table></div>'
            ) +
          '</div>';
      } else {
        contentHtml =
          '<div class="split-layout">' +
            '<div class="card card-body">' +
              '<h2 class="card-title" style="margin-bottom:18px;">Update Profile</h2>' +
              '<form id="profileForm" novalidate>' +
                '<div class="form-group">' +
                  '<label class="form-label" for="profName">Full Name</label>' +
                  '<input type="text" id="profName" class="form-input" value="' + Storage.escapeHtml(user.name) + '" required>' +
                  '<div class="field-error" id="profNameError"></div>' +
                '</div>' +
                '<div class="form-row">' +
                  '<div class="form-group">' +
                    '<label class="form-label" for="profEmail">Email Address</label>' +
                    '<input type="email" id="profEmail" class="form-input" value="' + Storage.escapeHtml(user.email) + '" readonly style="background:var(--bg-muted); color:var(--text-muted);">' +
                  '</div>' +
                  '<div class="form-group">' +
                    '<label class="form-label" for="profPhone">Phone Number</label>' +
                    '<input type="tel" id="profPhone" class="form-input" value="' + Storage.escapeHtml(user.phone) + '" required>' +
                    '<div class="field-error" id="profPhoneError"></div>' +
                  '</div>' +
                '</div>' +
                '<div class="form-group">' +
                  '<label class="form-label" for="profCity">Preferred City</label>' +
                  '<input type="text" id="profCity" class="form-input" value="' + Storage.escapeHtml(user.city || 'Bengaluru') + '">' +
                '</div>' +
                '<button type="submit" class="btn btn-primary">Save Changes</button>' +
              '</form>' +
            '</div>' +
            '<div class="card card-body">' +
              '<h2 class="card-title" style="margin-bottom:14px;">Account Overview</h2>' +
              '<div class="summary-row"><span>Full Name</span><strong>' + Storage.escapeHtml(user.name) + '</strong></div>' +
              '<div class="summary-row"><span>Email</span><span>' + Storage.escapeHtml(user.email) + '</span></div>' +
              '<div class="summary-row"><span>Phone</span><span>' + Storage.escapeHtml(user.phone) + '</span></div>' +
              '<div class="summary-row"><span>City</span><span>' + Storage.escapeHtml(user.city || 'Bengaluru') + '</span></div>' +
            '</div>' +
          '</div>';
      }

      root.innerHTML =
        '<div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:16px; margin-bottom:24px;">' +
          '<div>' +
            '<h1 class="page-title" style="margin-bottom:4px;">Welcome, ' + Storage.escapeHtml(user.name) + '</h1>' +
            '<p class="page-subtitle">View your digital movie tickets, active seat holds, and payment receipts.</p>' +
          '</div>' +
          '<a href="movies.html" class="btn btn-primary">Book New Ticket</a>' +
        '</div>' +
        kpiHtml +
        tabsHtml +
        contentHtml;

      root.querySelectorAll('[data-tkt-tab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeTab = btn.getAttribute('data-tkt-tab');
          render();
        });
      });

      root.querySelectorAll('[data-cancel-booking]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-cancel-booking');
          Storage.releaseLocksForBooking(id);
          var allB = Storage.getBookings();
          var idx = allB.findIndex(function (b) { return b.id === id; });
          if (idx !== -1) {
            allB[idx].status = 'Cancelled';
            Storage.saveBookings(allB);
          }
          UI.showToast('Seat lock released.', 'info');
          render();
        });
      });

      var profileForm = document.getElementById('profileForm');
      if (profileForm) {
        profileForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var nameVal = document.getElementById('profName').value.trim();
          var phoneVal = document.getElementById('profPhone').value.trim();
          var cityVal = document.getElementById('profCity').value.trim();

          var nameErr = document.getElementById('profNameError');
          var phoneErr = document.getElementById('profPhoneError');
          nameErr.textContent = '';
          phoneErr.textContent = '';

          var valid = true;
          if (!nameVal || nameVal.length < 2) {
            nameErr.textContent = 'Full name must be at least 2 characters.';
            valid = false;
          }
          if (!phoneVal || !Auth.isValidPhone(phoneVal)) {
            phoneErr.textContent = 'Enter a valid 10 to 15 digit phone number.';
            valid = false;
          }
          if (!valid) return;

          var users = Storage.getUsers();
          var idx = users.findIndex(function (u) { return u.id === user.id; });
          if (idx !== -1) {
            users[idx].name = nameVal;
            users[idx].city = cityVal || 'Bengaluru';
            // Intentional Bug #5: Phone update is not persisted in Bug Mode
            if (!Storage.isBugMode()) {
              users[idx].phone = phoneVal;
            }
            Storage.saveUsers(users);
            UI.renderHeader();
            UI.showToast('Profile updated successfully.', 'success');
            render();
          }
        });
      }
    }

    render();
    window.addEventListener('cinereserve:bugmodechange', render);
  }

  global.CineReserve = global.CineReserve || {};
  global.CineReserve.Tickets = {
    initTicketsPage: initTicketsPage
  };
})(window);
