/* ==========================================================================
   CineReserve — Interactive Seat Selection & Temporary Seat Locking
   ========================================================================== */

(function (global) {
  'use strict';

  var Storage = global.CineReserve.Storage;
  var UI = global.CineReserve.UI;

  var ROWS = ['F', 'E', 'D', 'C', 'B', 'A'];
  var MAX_SEATS_PER_BOOKING = 6;

  function lockSeatsAndCreateBooking(movie, show, selectedSeats) {
    var user = Storage.getSession();
    if (!user) {
      UI.showToast('Please sign in to lock seats and continue to payment.', 'info');
      setTimeout(function () {
        window.location.href = 'auth.html?redirect=' + encodeURIComponent('seats.html?movieId=' + movie.id + '&showId=' + show.id) + '#login';
      }, 350);
      return null;
    }
    if (user.role === 'admin') {
      UI.showToast('Admin accounts cannot book customer tickets.', 'error');
      return null;
    }
    if (!selectedSeats.length) {
      UI.showToast('Please select at least 1 seat.', 'error');
      return null;
    }

    // Re-read fresh state to prevent race conflicts
    var freshShows = Storage.getShowtimes();
    var freshShow = freshShows.find(function (s) { return s.id === show.id; });
    if (!freshShow) {
      UI.showToast('Showtime no longer exists.', 'error');
      return null;
    }

    var activeLocks = Storage.getActiveLocks().filter(function (l) { return l.showId === show.id; });
    var blocked = new Set(freshShow.bookedSeats || []);
    activeLocks.forEach(function (l) {
      (l.seats || []).forEach(function (s) { blocked.add(s); });
    });

    var conflict = selectedSeats.find(function (s) { return blocked.has(s); });
    if (conflict) {
      UI.showToast('Seat ' + conflict + ' was just locked or booked by another user. Please pick another seat.', 'error');
      return null;
    }

    var sortedSeats = selectedSeats.slice().sort();
    var seatTotal = sortedSeats.reduce(function (sum, code) {
      return sum + Storage.getSeatPrice(movie.basePrice, code);
    }, 0);

    var bookingId = Storage.generateId('BKG');
    var convenienceFee = Storage.isBugMode() ? 8 : Math.round(seatTotal * 0.10);

    var newBooking = {
      id: bookingId,
      ticketId: null,
      userId: user.id,
      movieId: movie.id,
      showId: show.id,
      seats: sortedSeats,
      seatTotal: seatTotal,
      convenienceFee: convenienceFee,
      totalAmount: seatTotal + convenienceFee,
      status: 'Pending Payment',
      paymentStatus: 'Pending',
      createdAt: new Date().toISOString()
    };

    var bookings = Storage.getBookings();
    bookings.push(newBooking);
    Storage.saveBookings(bookings);

    var locks = Storage.getActiveLocks();
    locks.push({
      id: Storage.generateId('LCK'),
      showId: show.id,
      bookingId: bookingId,
      userId: user.id,
      seats: sortedSeats,
      expiresAt: Date.now() + Storage.LOCK_DURATION_MS
    });
    Storage.saveLocks(locks);

    UI.showToast('Seats ' + sortedSeats.join(', ') + ' locked for 5 minutes!', 'success');
    return newBooking;
  }

  function initSeatsPage() {
    var root = document.getElementById('seatsRoot');
    if (!root) return;

    var selectedSeats = [];

    function render() {
      var params = new URLSearchParams(window.location.search);
      var movieId = params.get('movieId');
      var showId = params.get('showId');

      var movies = Storage.getMovies();
      var showtimes = Storage.getShowtimes();

      var movie = movies.find(function (m) { return m.id === movieId; }) || movies[0];
      if (!movie) {
        root.innerHTML = '<div class="card empty-state"><h3>No movies available</h3><a href="movies.html" class="btn btn-primary">Back to Movies</a></div>';
        return;
      }

      var movieShows = showtimes.filter(function (s) { return s.movieId === movie.id; });
      var activeShow = movieShows.find(function (s) { return s.id === showId; }) || movieShows[0];

      if (!activeShow) {
        root.innerHTML = '<div class="card empty-state"><h3>No showtimes scheduled</h3><p>No active shows found for ' + Storage.escapeHtml(movie.title) + '.</p><a href="movies.html" class="btn btn-primary">Browse Other Movies</a></div>';
        return;
      }

      var bookedSet = new Set(activeShow.bookedSeats || []);
      var activeLocks = Storage.getActiveLocks().filter(function (l) { return l.showId === activeShow.id; });
      var lockedSet = new Set();
      activeLocks.forEach(function (l) {
        (l.seats || []).forEach(function (s) { lockedSet.add(s); });
      });

      // Prune selected seats if they became booked/locked
      selectedSeats = selectedSeats.filter(function (s) {
        return !bookedSet.has(s) && !lockedSet.has(s);
      });

      var showTabsHtml = movieShows.map(function (sh) {
        var isCurrent = sh.id === activeShow.id;
        return (
          '<a href="seats.html?movieId=' + encodeURIComponent(movie.id) + '&showId=' + encodeURIComponent(sh.id) + '" class="showtime-pill' + (isCurrent ? ' active' : '') + '">' +
            Storage.escapeHtml(sh.time) + ' &bull; ' + Storage.escapeHtml(sh.theatre) +
          '</a>'
        );
      }).join('');

      function buildTierRows(tierRows, label, price, tierClass) {
        var html = '<div class="seat-tier-header ' + tierClass + '"><span>' + label + '</span><span>' + Storage.formatCurrency(price) + ' / seat</span></div>';
        tierRows.forEach(function (row) {
          html += '<div class="seat-row"><span class="row-label">' + row + '</span>';
          for (var num = 1; num <= 10; num++) {
            if (num === 6) html += '<span class="seat-aisle" aria-hidden="true"></span>';
            var code = row + num;
            var state = 'available';
            var disabled = '';
            var title = code + ' (' + label + ' - ' + Storage.formatCurrency(price) + ')';
            if (bookedSet.has(code)) {
              state = 'booked';
              disabled = ' disabled';
              title = code + ' - Already Booked (Unavailable)';
            } else if (lockedSet.has(code)) {
              state = 'locked';
              disabled = ' disabled';
              title = code + ' - Temporarily Locked in Checkout';
            } else if (selectedSeats.indexOf(code) !== -1) {
              state = 'selected';
            }
            html += '<button type="button" class="seat-btn ' + state + '" data-seat-code="' + code + '" title="' + Storage.escapeHtml(title) + '"' + disabled + '>' + num + '</button>';
          }
          html += '<span class="row-label">' + row + '</span></div>';
        });
        return html;
      }

      var seatMapHtml =
        buildTierRows(['F', 'E'], 'Recliner VIP', movie.basePrice + 10, 'tier-recliner') +
        buildTierRows(['D', 'C'], 'Prime', movie.basePrice + 4, 'tier-prime') +
        buildTierRows(['B', 'A'], 'Classic', movie.basePrice, 'tier-classic');

      var seatTotal = selectedSeats.reduce(function (sum, code) {
        return sum + Storage.getSeatPrice(movie.basePrice, code);
      }, 0);
      var availableCount = Math.max(0, 60 - bookedSet.size - lockedSet.size);

      root.innerHTML =
        UI.renderBookingStepper(2) +
        '<div style="margin-bottom:18px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px;">' +
          '<a href="movies.html" class="btn btn-secondary btn-sm">&larr; Back to Movies</a>' +
          '<span class="badge badge-success">' + availableCount + ' of 60 seats available</span>' +
        '</div>' +

        '<div class="card card-body" style="margin-bottom: 24px;">' +
          '<div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:16px; margin-bottom:14px;">' +
            '<div>' +
              '<div style="display:flex; gap:8px; margin-bottom:6px;">' +
                '<span class="badge badge-accent">' + Storage.escapeHtml(movie.format) + '</span>' +
                '<span class="badge badge-neutral">' + Storage.escapeHtml(movie.language) + ' &bull; ' + Storage.escapeHtml(movie.certificate) + '</span>' +
              '</div>' +
              '<h1 class="page-title" style="margin-bottom:2px;">' + Storage.escapeHtml(movie.title) + '</h1>' +
              '<p class="page-subtitle">' + Storage.escapeHtml(activeShow.theatre) + ' &bull; ' + Storage.escapeHtml(activeShow.date) + ' at ' + Storage.escapeHtml(activeShow.time) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="showtime-pills">' + showTabsHtml + '</div>' +
        '</div>' +

        '<div class="seat-layout">' +
          '<div class="card card-body">' +
            '<div class="seat-legend">' +
              '<span class="legend-item"><span class="legend-box available"></span> Available</span>' +
              '<span class="legend-item"><span class="legend-box selected"></span> Selected</span>' +
              '<span class="legend-item"><span class="legend-box locked"></span> Locked (Held)</span>' +
              '<span class="legend-item"><span class="legend-box booked"></span> Booked (Unavailable)</span>' +
            '</div>' +
            '<div class="screen-wrap">' +
              '<div class="cinema-screen"></div>' +
              '<div class="screen-label">All eyes this way &bull; Screen</div>' +
            '</div>' +
            '<div class="seat-grid-scroll">' + seatMapHtml + '</div>' +
          '</div>' +

          '<aside class="card card-body">' +
            '<h2 class="card-title" style="margin-bottom:6px;">Booking Summary</h2>' +
            '<p class="form-hint" style="margin-bottom:16px;">Maximum 6 seats per booking. Seats lock for 5 minutes during checkout.</p>' +
            '<div class="summary-row"><span>Movie</span><strong>' + Storage.escapeHtml(movie.title) + '</strong></div>' +
            '<div class="summary-row"><span>Showtime</span><span>' + Storage.escapeHtml(activeShow.time) + '</span></div>' +
            '<div class="summary-row"><span>Theatre</span><span>' + Storage.escapeHtml(activeShow.theatre) + '</span></div>' +
            '<div class="summary-row"><span>Selected Seats (' + selectedSeats.length + ')</span><strong>' + (selectedSeats.length ? Storage.escapeHtml(selectedSeats.slice().sort().join(', ')) : 'None') + '</strong></div>' +
            '<div class="summary-row summary-total"><span>Seat Subtotal</span><span>' + Storage.formatCurrency(seatTotal) + '</span></div>' +
            '<div style="margin-top: 16px; display:flex; flex-direction:column; gap:10px;">' +
              '<button type="button" class="btn btn-primary btn-lg btn-block" id="lockSeatsBtn"' + (selectedSeats.length ? '' : ' disabled') + '>Lock Seats &amp; Proceed to Pay</button>' +
              (selectedSeats.length ? '<button type="button" class="btn btn-secondary btn-sm btn-block" id="clearSeatsBtn">Clear Selection</button>' : '') +
            '</div>' +
          '</aside>' +
        '</div>';

      root.querySelectorAll('[data-seat-code]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var code = btn.getAttribute('data-seat-code');
          var idx = selectedSeats.indexOf(code);
          if (idx !== -1) {
            selectedSeats.splice(idx, 1);
            render();
            return;
          }

          // Intentional Bug #3: In Bug Mode, maximum 6 seats limit is not enforced
          if (!Storage.isBugMode() && selectedSeats.length >= MAX_SEATS_PER_BOOKING) {
            UI.showToast('You can select a maximum of ' + MAX_SEATS_PER_BOOKING + ' seats per booking.', 'error');
            return;
          }

          selectedSeats.push(code);
          render();
        });
      });

      var clearBtn = document.getElementById('clearSeatsBtn');
      if (clearBtn) {
        clearBtn.addEventListener('click', function () {
          selectedSeats = [];
          render();
        });
      }

      var lockBtn = document.getElementById('lockSeatsBtn');
      if (lockBtn) {
        lockBtn.addEventListener('click', function () {
          var booking = lockSeatsAndCreateBooking(movie, activeShow, selectedSeats);
          if (booking) {
            setTimeout(function () {
              window.location.href = 'payment.html?bookingId=' + encodeURIComponent(booking.id);
            }, 350);
          } else {
            render();
          }
        });
      }
    }

    render();
    window.addEventListener('cinereserve:bugmodechange', render);
  }

  global.CineReserve = global.CineReserve || {};
  global.CineReserve.Seats = {
    initSeatsPage: initSeatsPage,
    lockSeatsAndCreateBooking: lockSeatsAndCreateBooking
  };
})(window);
