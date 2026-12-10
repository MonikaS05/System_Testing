/* ==========================================================================
   CineReserve — Admin Operations Console
   ========================================================================== */

(function (global) {
  'use strict';

  var Storage = global.CineReserve.Storage;
  var UI = global.CineReserve.UI;
  var Auth = global.CineReserve.Auth;

  function initAdminPage() {
    var root = document.getElementById('adminRoot');
    if (!root) return;

    var activeTab = 'movies';
    var customerSearch = '';

    function render() {
      var authResult = Auth.requireAdmin();

      if (!authResult) {
        root.innerHTML =
          '<div class="card card-body" style="max-width:520px; margin:24px auto;">' +
            '<span class="badge badge-accent" style="margin-bottom:10px; align-self:flex-start;">Restricted Area</span>' +
            '<h1 class="page-title" style="font-size:1.5rem;">Admin Console Sign In</h1>' +
            '<p style="color:var(--text-secondary); margin-bottom:18px;">Sign in with an administrator account to manage movies, seat locks, bookings, and transactions.</p>' +
            '<div class="alert alert-info">' +
              '<div><strong>Demo Admin:</strong> <code>admin@cinereserve.com</code> &bull; Password: <code>Admin@123</code></div>' +
            '</div>' +
            '<form id="adminLoginForm" novalidate>' +
              '<div class="form-group"><label class="form-label" for="admEmail">Admin Email</label><input type="email" id="admEmail" class="form-input" placeholder="admin@cinereserve.com" required></div>' +
              '<div class="form-group"><label class="form-label" for="admPass">Password</label><input type="password" id="admPass" class="form-input" placeholder="Enter password" required></div>' +
              '<div id="admLoginErr" class="field-error" style="margin-bottom:10px;"></div>' +
              '<div style="display:flex; gap:10px; flex-wrap:wrap;">' +
                '<button type="submit" class="btn btn-primary">Sign In as Admin</button>' +
                '<button type="button" class="btn btn-secondary" id="fillAdmBtn">Fill Demo Admin</button>' +
              '</div>' +
            '</form>' +
          '</div>';

        var fillBtn = document.getElementById('fillAdmBtn');
        if (fillBtn) {
          fillBtn.addEventListener('click', function () {
            document.getElementById('admEmail').value = 'admin@cinereserve.com';
            document.getElementById('admPass').value = 'Admin@123';
          });
        }

        var form = document.getElementById('adminLoginForm');
        if (form) {
          form.addEventListener('submit', function (e) {
            e.preventDefault();
            var email = document.getElementById('admEmail').value.trim();
            var pass = document.getElementById('admPass').value;
            var err = document.getElementById('admLoginErr');
            err.textContent = '';

            var admin = Storage.getUsers().find(function (u) {
              return u.email.toLowerCase() === email.toLowerCase() && u.password === pass && u.role === 'admin';
            });
            if (!admin) {
              err.textContent = 'Invalid administrator credentials.';
              return;
            }
            Storage.setSession(admin);
            UI.renderHeader();
            UI.showToast('Signed in to Admin Console.', 'success');
            render();
          });
        }
        return;
      }

      if (authResult.unauthorized) {
        root.innerHTML =
          '<div class="card empty-state" style="max-width:540px; margin:24px auto;">' +
            '<span class="badge badge-danger" style="margin-bottom:12px;">Access Denied (403)</span>' +
            '<h3>Administrator Access Required</h3>' +
            '<p>Signed in as <strong>' + Storage.escapeHtml(authResult.user.email) + '</strong>. Customer accounts cannot access the Admin Console.</p>' +
            '<a href="tickets.html" class="btn btn-primary">Go to My Tickets</a>' +
          '</div>';
        return;
      }

      var users = Storage.getUsers();
      var customers = users.filter(function (u) { return u.role === 'customer'; });
      var movies = Storage.getMovies();
      var showtimes = Storage.getShowtimes();
      var bookings = Storage.getBookings();
      var payments = Storage.getPayments();
      var locks = Storage.getActiveLocks();

      var completedPayments = payments.filter(function (p) { return p.status === 'Completed'; });
      var revenue = completedPayments.reduce(function (s, p) { return s + (Number(p.amount) || 0); }, 0);

      var kpiHtml =
        '<div class="kpi-grid">' +
          '<div class="card kpi-card"><div class="kpi-label">Active Movies</div><div class="kpi-value">' + movies.length + '</div><div class="kpi-sub">' + showtimes.length + ' scheduled showtimes</div></div>' +
          '<div class="card kpi-card"><div class="kpi-label">Confirmed Bookings</div><div class="kpi-value">' + bookings.filter(function (b) { return b.status === 'Confirmed'; }).length + '</div><div class="kpi-sub">' + locks.length + ' active seat lock(s)</div></div>' +
          '<div class="card kpi-card"><div class="kpi-label">Registered Customers</div><div class="kpi-value">' + customers.length + '</div><div class="kpi-sub">Active ticket accounts</div></div>' +
          '<div class="card kpi-card"><div class="kpi-label">Box Office Revenue</div><div class="kpi-value">' + Storage.formatCurrency(revenue) + '</div><div class="kpi-sub">' + completedPayments.length + ' completed payments</div></div>' +
        '</div>';

      var tabsHtml =
        '<div class="tabs-bar">' +
          '<button type="button" class="tab-btn' + (activeTab === 'movies' ? ' active' : '') + '" data-adm-tab="movies">Movies &amp; Shows (' + movies.length + ')</button>' +
          '<button type="button" class="tab-btn' + (activeTab === 'bookings' ? ' active' : '') + '" data-adm-tab="bookings">Bookings &amp; Locks (' + bookings.length + ')</button>' +
          '<button type="button" class="tab-btn' + (activeTab === 'customers' ? ' active' : '') + '" data-adm-tab="customers">Customers (' + customers.length + ')</button>' +
          '<button type="button" class="tab-btn' + (activeTab === 'payments' ? ' active' : '') + '" data-adm-tab="payments">Payments (' + payments.length + ')</button>' +
        '</div>';

      var panelHtml = '';

      if (activeTab === 'movies') {
        panelHtml =
          '<div class="card">' +
            '<div class="card-header">' +
              '<h2 class="card-title">Movies &amp; Seat Occupancy</h2>' +
              '<button type="button" class="btn btn-primary btn-sm" id="addMovieBtn">+ Add Movie</button>' +
            '</div>' +
            '<div class="table-wrap"><table class="data-table">' +
              '<thead><tr><th>ID</th><th>Movie</th><th>Format / Lang</th><th>Base Price</th><th>Booked Seats</th><th>Actions</th></tr></thead>' +
              '<tbody>' +
                movies.map(function (m) {
                  var mShows = showtimes.filter(function (s) { return s.movieId === m.id; });
                  var bookedTotal = mShows.reduce(function (sum, sh) { return sum + (sh.bookedSeats ? sh.bookedSeats.length : 0); }, 0);
                  var totalCap = mShows.length * 60;
                  return (
                    '<tr>' +
                      '<td><code>' + Storage.escapeHtml(m.id) + '</code></td>' +
                      '<td><strong>' + Storage.escapeHtml(m.title) + '</strong><div style="font-size:0.78rem; color:var(--text-muted);">' + Storage.escapeHtml(m.genre) + ' &bull; ' + Storage.escapeHtml(m.duration) + '</div></td>' +
                      '<td><span class="badge badge-accent">' + Storage.escapeHtml(m.format) + '</span> ' + Storage.escapeHtml(m.language) + '</td>' +
                      '<td><strong>' + Storage.formatCurrency(m.basePrice) + '</strong></td>' +
                      '<td>' + bookedTotal + ' / ' + totalCap + '</td>' +
                      '<td>' +
                        '<div style="display:flex; gap:6px;">' +
                          '<button type="button" class="btn btn-secondary btn-sm" data-edit-movie="' + Storage.escapeHtml(m.id) + '">Edit</button>' +
                          '<button type="button" class="btn btn-danger-outline btn-sm" data-del-movie="' + Storage.escapeHtml(m.id) + '">Delete</button>' +
                        '</div>' +
                      '</td>' +
                    '</tr>'
                  );
                }).join('') +
              '</tbody>' +
            '</table></div>' +
          '</div>';
      } else if (activeTab === 'bookings') {
        panelHtml =
          '<div class="card">' +
            '<div class="card-header"><h2 class="card-title">Bookings &amp; Active Seat Locks</h2><span class="badge badge-warning">' + locks.length + ' Active Lock(s)</span></div>' +
            (bookings.length === 0
              ? '<div class="empty-state"><h3>No bookings yet</h3></div>'
              : '<div class="table-wrap"><table class="data-table"><thead><tr><th>Booking ID</th><th>Customer</th><th>Movie &amp; Show</th><th>Seats</th><th>Total</th><th>Status</th><th>Action</th></tr></thead><tbody>' +
                bookings.slice().reverse().map(function (b) {
                  var u = users.find(function (usr) { return usr.id === b.userId; });
                  var m = movies.find(function (mv) { return mv.id === b.movieId; });
                  var sh = showtimes.find(function (s) { return s.id === b.showId; });
                  var badgeClass = b.status === 'Confirmed' ? 'badge-success' : (b.status === 'Pending Payment' ? 'badge-warning' : 'badge-neutral');
                  var hasLock = locks.some(function (l) { return l.bookingId === b.id; });
                  return (
                    '<tr>' +
                      '<td><code>' + Storage.escapeHtml(b.id) + '</code>' + (b.ticketId ? '<div style="font-size:0.75rem; color:var(--text-muted);">' + Storage.escapeHtml(b.ticketId) + '</div>' : '') + '</td>' +
                      '<td><strong>' + Storage.escapeHtml(u ? u.name : b.userId) + '</strong><div style="font-size:0.78rem; color:var(--text-muted);">' + Storage.escapeHtml(u ? u.email : '') + '</div></td>' +
                      '<td>' + Storage.escapeHtml(m ? m.title : b.movieId) + '<div style="font-size:0.78rem; color:var(--text-muted);">' + Storage.escapeHtml(sh ? sh.time + ' • ' + sh.theatre : '') + '</div></td>' +
                      '<td><strong>' + Storage.escapeHtml((b.seats || []).join(', ')) + '</strong></td>' +
                      '<td>' + Storage.formatCurrency(b.totalAmount) + '</td>' +
                      '<td><span class="badge ' + badgeClass + '">' + Storage.escapeHtml(b.status) + '</span></td>' +
                      '<td>' + (hasLock ? '<button type="button" class="btn btn-secondary btn-sm" data-release-lock="' + Storage.escapeHtml(b.id) + '">Release Lock</button>' : '—') + '</td>' +
                    '</tr>'
                  );
                }).join('') +
                '</tbody></table></div>'
            ) +
          '</div>';
      } else if (activeTab === 'customers') {
        var filtered = customers.filter(function (c) {
          if (!customerSearch) return true;
          var q = customerSearch.toLowerCase();
          return c.name.toLowerCase().indexOf(q) !== -1 || c.email.toLowerCase().indexOf(q) !== -1 || c.phone.toLowerCase().indexOf(q) !== -1;
        });
        panelHtml =
          '<div class="card">' +
            '<div class="card-header" style="flex-wrap:wrap;">' +
              '<h2 class="card-title">Registered Customers</h2>' +
              '<input type="search" id="admCustSearch" class="form-input" style="width:240px;" placeholder="Search name, email, phone..." value="' + Storage.escapeHtml(customerSearch) + '">' +
            '</div>' +
            '<div class="table-wrap"><table class="data-table"><thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Phone</th><th>City</th><th>Bookings</th></tr></thead><tbody>' +
              filtered.map(function (c) {
                var cnt = bookings.filter(function (b) { return b.userId === c.id; }).length;
                return (
                  '<tr>' +
                    '<td><code>' + Storage.escapeHtml(c.id) + '</code></td>' +
                    '<td><strong>' + Storage.escapeHtml(c.name) + '</strong></td>' +
                    '<td>' + Storage.escapeHtml(c.email) + '</td>' +
                    '<td>' + Storage.escapeHtml(c.phone) + '</td>' +
                    '<td>' + Storage.escapeHtml(c.city || '—') + '</td>' +
                    '<td><span class="badge badge-accent">' + cnt + '</span></td>' +
                  '</tr>'
                );
              }).join('') +
            '</tbody></table></div>' +
          '</div>';
      } else {
        panelHtml =
          '<div class="card">' +
            '<div class="card-header"><h2 class="card-title">Payment Audit Log</h2></div>' +
            (payments.length === 0
              ? '<div class="empty-state"><h3>No transactions</h3></div>'
              : '<div class="table-wrap"><table class="data-table"><thead><tr><th>Transaction ID</th><th>Customer</th><th>Movie</th><th>Seats</th><th>Method</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>' +
                payments.slice().reverse().map(function (p) {
                  var u = users.find(function (usr) { return usr.id === p.userId; });
                  return (
                    '<tr>' +
                      '<td><code>' + Storage.escapeHtml(p.transactionId) + '</code></td>' +
                      '<td>' + Storage.escapeHtml(u ? u.name : p.userId) + '</td>' +
                      '<td>' + Storage.escapeHtml(p.movieTitle) + '</td>' +
                      '<td>' + Storage.escapeHtml((p.seats || []).join(', ')) + '</td>' +
                      '<td>' + Storage.escapeHtml(p.method) + '</td>' +
                      '<td><strong>' + Storage.formatCurrency(p.amount) + '</strong></td>' +
                      '<td><span class="badge ' + (p.status === 'Completed' ? 'badge-success' : 'badge-danger') + '">' + Storage.escapeHtml(p.status) + '</span></td>' +
                      '<td>' + Storage.formatDateTime(p.createdAt) + '</td>' +
                    '</tr>'
                  );
                }).join('') +
                '</tbody></table></div>'
            ) +
          '</div>';
      }

      root.innerHTML =
        '<div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:16px; margin-bottom:24px;">' +
          '<div>' +
            '<h1 class="page-title" style="margin-bottom:4px;">Admin Operations Console</h1>' +
            '<p class="page-subtitle">Manage movie schedules, monitor seat locks, and audit ticket payments.</p>' +
          '</div>' +
          '<button type="button" class="btn btn-danger-outline" id="resetDemoBtn">Reset Demo Data</button>' +
        '</div>' +
        kpiHtml +
        tabsHtml +
        panelHtml;

      root.querySelectorAll('[data-adm-tab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeTab = btn.getAttribute('data-adm-tab');
          render();
        });
      });

      var custSearchEl = document.getElementById('admCustSearch');
      if (custSearchEl) {
        custSearchEl.addEventListener('input', function () {
          customerSearch = custSearchEl.value;
          var pos = custSearchEl.selectionStart;
          render();
          var nextEl = document.getElementById('admCustSearch');
          if (nextEl) { nextEl.focus(); nextEl.setSelectionRange(pos, pos); }
        });
      }

      var addMovieBtn = document.getElementById('addMovieBtn');
      if (addMovieBtn) addMovieBtn.addEventListener('click', function () { openMovieModal(null); });

      root.querySelectorAll('[data-edit-movie]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var m = movies.find(function (item) { return item.id === btn.getAttribute('data-edit-movie'); });
          if (m) openMovieModal(m);
        });
      });

      root.querySelectorAll('[data-del-movie]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-del-movie');
          var m = movies.find(function (item) { return item.id === id; });
          if (!m) return;
          UI.showConfirm({
            title: 'Delete Movie',
            message: 'Remove "' + m.title + '" and its showtimes from the listings?',
            confirmText: 'Delete Movie',
            danger: true
          }).then(function (ok) {
            if (!ok) return;
            Storage.saveMovies(Storage.getMovies().filter(function (x) { return x.id !== id; }));
            Storage.saveShowtimes(Storage.getShowtimes().filter(function (s) { return s.movieId !== id; }));
            UI.showToast('Movie deleted.', 'info');
            render();
          });
        });
      });

      root.querySelectorAll('[data-release-lock]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var bId = btn.getAttribute('data-release-lock');
          Storage.releaseLocksForBooking(bId);
          var allB = Storage.getBookings();
          var idx = allB.findIndex(function (b) { return b.id === bId; });
          if (idx !== -1) {
            allB[idx].status = 'Cancelled';
            Storage.saveBookings(allB);
          }
          UI.showToast('Seat lock released by admin.', 'info');
          render();
        });
      });

      var resetBtn = document.getElementById('resetDemoBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', function () {
          UI.showConfirm({
            title: 'Reset All Demo Data',
            message: 'Restore default movies, showtimes, booked seats, users, and payments? You will be signed out.',
            confirmText: 'Reset Demo Data',
            danger: true
          }).then(function (ok) {
            if (!ok) return;
            Storage.resetDemoData();
            UI.renderHeader();
            UI.showToast('Demo data reset to defaults.', 'success');
            render();
          });
        });
      }
    }

    function openMovieModal(movie) {
      var isEdit = Boolean(movie);
      var backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop open';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');

      backdrop.innerHTML =
        '<div class="modal-dialog">' +
          '<div class="modal-header">' +
            '<h3 class="modal-title">' + (isEdit ? 'Edit Movie' : 'Add New Movie') + '</h3>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="closeMovModal">&times;</button>' +
          '</div>' +
          '<form id="movieModalForm" novalidate>' +
            '<div class="modal-body">' +
              '<div class="form-group"><label class="form-label" for="movTitle">Movie Title</label><input type="text" id="movTitle" class="form-input" value="' + Storage.escapeHtml(isEdit ? movie.title : '') + '" required></div>' +
              '<div class="form-row">' +
                '<div class="form-group"><label class="form-label" for="movGenre">Genre</label><input type="text" id="movGenre" class="form-input" value="' + Storage.escapeHtml(isEdit ? movie.genre : 'Action') + '" required></div>' +
                '<div class="form-group"><label class="form-label" for="movLang">Language</label><input type="text" id="movLang" class="form-input" value="' + Storage.escapeHtml(isEdit ? movie.language : 'English') + '" required></div>' +
              '</div>' +
              '<div class="form-row">' +
                '<div class="form-group"><label class="form-label" for="movFormat">Format</label><select id="movFormat" class="form-select">' +
                  ['2D', 'IMAX', '4DX'].map(function (f) { return '<option value="' + f + '"' + (isEdit && movie.format === f ? ' selected' : '') + '>' + f + '</option>'; }).join('') +
                '</select></div>' +
                '<div class="form-group"><label class="form-label" for="movCert">Certificate</label><select id="movCert" class="form-select">' +
                  ['U', 'UA', 'A'].map(function (c) { return '<option value="' + c + '"' + (isEdit && movie.certificate === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') +
                '</select></div>' +
              '</div>' +
              '<div class="form-row">' +
                '<div class="form-group"><label class="form-label" for="movDuration">Duration</label><input type="text" id="movDuration" class="form-input" placeholder="e.g. 2h 25m" value="' + Storage.escapeHtml(isEdit ? movie.duration : '') + '" required></div>' +
                '<div class="form-group"><label class="form-label" for="movPrice">Base Ticket Price ($)</label><input type="number" id="movPrice" class="form-input" value="' + (isEdit ? movie.basePrice : 12) + '" required></div>' +
              '</div>' +
              '<div class="form-group"><label class="form-label" for="movDirector">Director</label><input type="text" id="movDirector" class="form-input" value="' + Storage.escapeHtml(isEdit ? movie.director : '') + '" required></div>' +
              '<div class="form-group"><label class="form-label" for="movDesc">Synopsis</label><textarea id="movDesc" class="form-textarea" required>' + Storage.escapeHtml(isEdit ? movie.description : '') + '</textarea></div>' +
              '<div id="movModalErr" class="field-error"></div>' +
            '</div>' +
            '<div class="modal-footer">' +
              '<button type="button" class="btn btn-secondary" id="cancelMovModal">Cancel</button>' +
              '<button type="submit" class="btn btn-primary">' + (isEdit ? 'Save Changes' : 'Add Movie') + '</button>' +
            '</div>' +
          '</form>' +
        '</div>';

      document.body.appendChild(backdrop);

      function close() { backdrop.remove(); }
      document.getElementById('closeMovModal').addEventListener('click', close);
      document.getElementById('cancelMovModal').addEventListener('click', close);
      backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(); });

      document.getElementById('movieModalForm').addEventListener('submit', function (e) {
        e.preventDefault();
        var title = document.getElementById('movTitle').value.trim();
        var genre = document.getElementById('movGenre').value.trim();
        var language = document.getElementById('movLang').value.trim();
        var format = document.getElementById('movFormat').value;
        var cert = document.getElementById('movCert').value;
        var duration = document.getElementById('movDuration').value.trim();
        var price = Number(document.getElementById('movPrice').value);
        var director = document.getElementById('movDirector').value.trim();
        var desc = document.getElementById('movDesc').value.trim();
        var err = document.getElementById('movModalErr');
        err.textContent = '';

        if (!title || !genre || !language || !duration || !director || !desc) {
          err.textContent = 'All movie fields are required.';
          return;
        }
        if (isNaN(price)) {
          err.textContent = 'Enter a valid numeric ticket price.';
          return;
        }
        // Intentional Bug #6: Negative base ticket price allowed in Bug Mode
        if (!Storage.isBugMode() && price <= 0) {
          err.textContent = 'Base ticket price must be greater than $0.';
          return;
        }

        var allMovies = Storage.getMovies();
        if (isEdit) {
          var idx = allMovies.findIndex(function (m) { return m.id === movie.id; });
          if (idx !== -1) {
            allMovies[idx].title = title;
            allMovies[idx].genre = genre;
            allMovies[idx].language = language;
            allMovies[idx].format = format;
            allMovies[idx].certificate = cert;
            allMovies[idx].duration = duration;
            allMovies[idx].basePrice = price;
            allMovies[idx].director = director;
            allMovies[idx].description = desc;
          }
          UI.showToast('Movie updated.', 'success');
        } else {
          var newMovieId = Storage.generateId('MOV');
          var tones = ['indigo', 'rose', 'amber', 'emerald', 'violet', 'sky'];
          var chosenTone = tones[allMovies.length % tones.length];
          allMovies.push({
            id: newMovieId,
            title: title,
            genre: genre,
            language: language,
            format: format,
            certificate: cert,
            rating: '8.5',
            duration: duration,
            basePrice: price,
            tone: chosenTone,
            poster: '',
            director: director,
            description: desc
          });
          var shows = Storage.getShowtimes();
          shows.push(
            { id: newMovieId + '-S1', movieId: newMovieId, theatre: 'PVR Luxe Screen 1', time: '01:30 PM', date: 'Today', bookedSeats: [] },
            { id: newMovieId + '-S2', movieId: newMovieId, theatre: 'INOX IMAX Screen 2', time: '07:45 PM', date: 'Today', bookedSeats: [] }
          );
          Storage.saveShowtimes(shows);
          UI.showToast('Movie and 2 showtimes added.', 'success');
        }
        Storage.saveMovies(allMovies);
        close();
        render();
      });
    }

    render();
    window.addEventListener('cinereserve:bugmodechange', render);
  }

  global.CineReserve = global.CineReserve || {};
  global.CineReserve.Admin = {
    initAdminPage: initAdminPage
  };
})(window);
