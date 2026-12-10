/* ==========================================================================
   CineReserve — Simulated Payment, Seat Lock Timer & Ticket Generator
   ========================================================================== */

(function (global) {
  'use strict';

  var Storage = global.CineReserve.Storage;
  var UI = global.CineReserve.UI;
  var Auth = global.CineReserve.Auth;

  function computeFees(seatTotal) {
    var sub = Number(seatTotal) || 0;
    // Intentional Bug #4: Labels 10% Convenience Fee, but charges flat $8 in Bug Mode
    var fee = Storage.isBugMode() ? 8 : Math.round(sub * 0.10);
    return {
      seatTotal: sub,
      convenienceFee: fee,
      total: sub + fee
    };
  }

  function formatCountdown(msRemaining) {
    var totalSec = Math.max(0, Math.floor(msRemaining / 1000));
    var mins = Math.floor(totalSec / 60);
    var secs = totalSec % 60;
    return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
  }

  function buildTicketStubHtml(booking, movie, show) {
    return (
      '<div class="ticket-stub" style="margin-bottom: 24px;">' +
        '<div class="ticket-stub-head">' +
          '<div>' +
            '<span class="badge badge-success" style="margin-bottom:6px;">Ticket Confirmed</span>' +
            '<h2 style="margin:0; font-size:1.35rem; color:#FFFFFF;">' + Storage.escapeHtml(movie ? movie.title : booking.movieId) + '</h2>' +
            '<div style="font-size:0.85rem; color:#CBD5E1;">' + Storage.escapeHtml(show ? show.theatre : '') + ' &bull; ' + Storage.escapeHtml(show ? show.date + ' ' + show.time : '') + '</div>' +
          '</div>' +
          '<div style="text-align:right;">' +
            '<div style="font-size:0.75rem; color:#94A3B8; text-transform:uppercase;">Ticket ID</div>' +
            '<div style="font-size:1.15rem; font-weight:700; letter-spacing:0.04em;">' + Storage.escapeHtml(booking.ticketId) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="ticket-stub-body">' +
          '<div class="ticket-meta-grid">' +
            '<div><div class="kpi-label" style="margin-bottom:2px;">Seats</div><strong>' + Storage.escapeHtml(booking.seats.join(', ')) + '</strong></div>' +
            '<div><div class="kpi-label" style="margin-bottom:2px;">Booking Ref</div><code>' + Storage.escapeHtml(booking.id) + '</code></div>' +
            '<div><div class="kpi-label" style="margin-bottom:2px;">Format</div><span>' + Storage.escapeHtml(movie ? movie.format + ' (' + movie.language + ')' : '—') + '</span></div>' +
            '<div><div class="kpi-label" style="margin-bottom:2px;">Amount Paid</div><strong>' + Storage.formatCurrency(booking.totalAmount) + '</strong></div>' +
          '</div>' +
          '<div class="ticket-qr-box">' +
            '<svg width="76" height="76" viewBox="0 0 24 24" fill="none" stroke="var(--navy-900)" stroke-width="1.8" style="margin:0 auto 6px;">' +
              '<rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect>' +
              '<rect x="3" y="14" width="7" height="7"></rect><path d="M14 14h3v3h-3zM17 17h4v4h-4zM14 20h2"></path>' +
            '</svg>' +
            '<div style="font-size:0.72rem; font-weight:600; color:var(--text-muted);">SCAN AT ENTRY</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function initPaymentPage() {
    var root = document.getElementById('paymentRoot');
    if (!root) return;

    var user = Auth.requireCustomer('payment.html' + window.location.search);
    if (!user) return;

    var selectedMethod = 'Simulated UPI';
    var lastOutcome = null;
    var timerInterval = null;

    function stopTimer() {
      if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
    }

    function render() {
      stopTimer();

      var params = new URLSearchParams(window.location.search);
      var targetId = params.get('bookingId');

      var bookings = Storage.getBookings().filter(function (b) { return b.userId === user.id; });
      var movies = Storage.getMovies();
      var showtimes = Storage.getShowtimes();
      var payments = Storage.getPayments().filter(function (p) { return p.userId === user.id; });

      var pendingBookings = bookings.filter(function (b) { return b.status === 'Pending Payment'; });
      var activeBooking = targetId
        ? (bookings.find(function (b) { return b.id === targetId; }) || null)
        : (pendingBookings[0] || null);

      var activeMovie = activeBooking ? movies.find(function (m) { return m.id === activeBooking.movieId; }) : null;
      var activeShow = activeBooking ? showtimes.find(function (s) { return s.id === activeBooking.showId; }) : null;

      var outcomeHtml = '';
      if (lastOutcome && lastOutcome.status === 'Completed') {
        outcomeHtml =
          buildTicketStubHtml(lastOutcome.booking, activeMovie || movies.find(function (m) { return m.id === lastOutcome.booking.movieId; }), activeShow || showtimes.find(function (s) { return s.id === lastOutcome.booking.showId; })) +
          '<div style="display:flex; flex-wrap:wrap; gap:12px; margin-bottom:28px;">' +
            '<a href="tickets.html" class="btn btn-primary">View in My Tickets</a>' +
            '<a href="movies.html" class="btn btn-secondary">Book Another Movie</a>' +
          '</div>';
      } else if (lastOutcome && lastOutcome.status === 'Failed') {
        outcomeHtml =
          '<div class="alert alert-danger" style="justify-content:space-between; align-items:center; flex-wrap:wrap;">' +
            '<div><strong>Simulated Payment Declined:</strong> Transaction <code>' + Storage.escapeHtml(lastOutcome.payment.transactionId) + '</code> failed. Your seats remain locked until the timer expires.</div>' +
            '<button type="button" class="btn btn-danger btn-sm" id="retryPayBtn">Retry Payment</button>' +
          '</div>';
      }

      var checkoutHtml = '';
      if (!activeBooking || !activeMovie || !activeShow) {
        checkoutHtml =
          '<div class="card empty-state" style="margin-bottom:28px;">' +
            '<h3>No pending seat locks</h3>' +
            '<p>Pick a movie and select your seats to lock them for simulated checkout.</p>' +
            '<a href="movies.html" class="btn btn-primary">Browse Movies</a>' +
          '</div>';
      } else if (activeBooking.status === 'Confirmed') {
        if (!lastOutcome || lastOutcome.status !== 'Completed') {
          checkoutHtml = buildTicketStubHtml(activeBooking, activeMovie, activeShow);
        }
      } else if (activeBooking.status === 'Cancelled') {
        checkoutHtml =
          '<div class="card empty-state" style="margin-bottom:28px;">' +
            '<h3>Booking Cancelled</h3>' +
            '<p>The seat lock for this booking was released. Those seats are available again.</p>' +
            '<a href="seats.html?movieId=' + encodeURIComponent(activeMovie.id) + '&showId=' + encodeURIComponent(activeShow.id) + '" class="btn btn-primary">Select Seats Again</a>' +
          '</div>';
      } else {
        var activeLocks = Storage.getActiveLocks();
        var lock = activeLocks.find(function (l) { return l.bookingId === activeBooking.id; });
        var fees = computeFees(activeBooking.seatTotal);

        var lockBanner = lock
          ? '<div class="alert alert-warning" style="justify-content:space-between; align-items:center; flex-wrap:wrap;">' +
              '<div><strong>Seats Locked:</strong> <strong>' + Storage.escapeHtml(activeBooking.seats.join(', ')) + '</strong> are held for you. Time remaining: <strong id="lockCountdown">' + formatCountdown(lock.expiresAt - Date.now()) + '</strong></div>' +
              '<button type="button" class="btn btn-secondary btn-sm" id="releaseLockBtn">Release Seats</button>' +
            '</div>'
          : '<div class="alert alert-danger"><strong>Seat Lock Expired:</strong> Your 5-minute seat hold expired. Please re-select seats if they are still available.</div>';

        var methodFields = '';
        if (selectedMethod === 'Simulated UPI') {
          methodFields =
            '<div class="form-group">' +
              '<label class="form-label" for="simPayRef">Simulated UPI Handle</label>' +
              '<input type="text" id="simPayRef" class="form-input" value="moviegoer@demoupi" placeholder="name@demoupi">' +
            '</div>';
        } else if (selectedMethod === 'Simulated Card') {
          methodFields =
            '<div class="form-row">' +
              '<div class="form-group">' +
                '<label class="form-label" for="simCardName">Cardholder Name (Simulated)</label>' +
                '<input type="text" id="simCardName" class="form-input" value="' + Storage.escapeHtml(user.name) + '">' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label" for="simPayRef">Test Card Last 4 Digits</label>' +
                '<input type="text" id="simPayRef" class="form-input" value="4242" maxlength="4">' +
              '</div>' +
            '</div>';
        } else {
          methodFields =
            '<div class="form-group">' +
              '<label class="form-label" for="simPayRef">Simulated Bank</label>' +
              '<select id="simPayRef" class="form-select">' +
                '<option value="CineSandbox Bank">CineSandbox Bank</option>' +
                '<option value="Metro Demo Bank">Metro Demo Bank</option>' +
              '</select>' +
            '</div>';
        }

        checkoutHtml =
          lockBanner +
          '<div class="split-layout" style="margin-bottom:32px;">' +
            '<div class="card card-body">' +
              '<div class="alert alert-info" style="margin-bottom:18px;">' +
                '<div><strong>Demonstration Environment:</strong> Simulated checkout only. Do not enter real financial credentials.</div>' +
              '</div>' +
              '<h2 style="font-size:1.0625rem; font-weight:600; margin-bottom:12px;">Payment Method</h2>' +
              '<div class="payment-methods">' +
                ['Simulated UPI', 'Simulated Card', 'Simulated Net Banking'].map(function (m) {
                  return (
                    '<button type="button" class="payment-method-option' + (selectedMethod === m ? ' selected' : '') + '" data-pay-method="' + m + '">' +
                      '<span class="payment-method-title">' + m + '</span>' +
                      '<span class="payment-method-sub">Sandbox Gateway</span>' +
                    '</button>'
                  );
                }).join('') +
              '</div>' +
              methodFields +
              '<div style="display:flex; flex-wrap:wrap; gap:12px; margin-top:8px;">' +
                '<button type="button" class="btn btn-primary btn-lg" id="simSuccessBtn"' + (lock ? '' : ' disabled') + '>Simulate Successful Payment</button>' +
                '<button type="button" class="btn btn-danger-outline" id="simFailBtn"' + (lock ? '' : ' disabled') + '>Simulate Failed Payment</button>' +
              '</div>' +
            '</div>' +

            '<aside class="card card-body">' +
              '<h2 style="font-size:1.0625rem; font-weight:600; margin-bottom:14px;">Order Summary</h2>' +
              '<div style="padding:14px; background:var(--bg-page); border:1px solid var(--border-light); border-radius:var(--radius-md); margin-bottom:16px;">' +
                '<div style="font-weight:700; color:var(--navy-900);">' + Storage.escapeHtml(activeMovie.title) + '</div>' +
                '<div style="font-size:0.825rem; color:var(--text-muted);">' + Storage.escapeHtml(activeShow.theatre) + ' &bull; ' + Storage.escapeHtml(activeShow.time) + '</div>' +
                '<div style="font-size:0.825rem; color:var(--navy-900); margin-top:6px;">Seats: <strong>' + Storage.escapeHtml(activeBooking.seats.join(', ')) + '</strong></div>' +
              '</div>' +
              '<div class="summary-row"><span>Tickets (' + activeBooking.seats.length + ')</span><span>' + Storage.formatCurrency(fees.seatTotal) + '</span></div>' +
              '<div class="summary-row"><span>Convenience Fee (10%)</span><span>' + Storage.formatCurrency(fees.convenienceFee) + '</span></div>' +
              '<div class="summary-row summary-total"><span>Total Payable</span><span>' + Storage.formatCurrency(fees.total) + '</span></div>' +
            '</aside>' +
          '</div>';

        if (lock) {
          timerInterval = setInterval(function () {
            var countdownEl = document.getElementById('lockCountdown');
            if (!countdownEl) { stopTimer(); return; }
            var remaining = lock.expiresAt - Date.now();
            if (remaining <= 0) {
              stopTimer();
              render();
            } else {
              countdownEl.textContent = formatCountdown(remaining);
            }
          }, 1000);
        }
      }

      var historyRows = payments.slice().reverse().map(function (p) {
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

      var historySection =
        '<section class="card">' +
          '<div class="card-header"><h2 class="card-title">Your Payment History</h2><span class="badge badge-neutral">' + payments.length + ' Transactions</span></div>' +
          (payments.length === 0
            ? '<div class="empty-state"><h3>No transactions yet</h3><p>Simulated payment attempts and receipts will appear here.</p></div>'
            : '<div class="table-wrap"><table class="data-table"><thead><tr><th>Transaction ID</th><th>Movie</th><th>Seats</th><th>Method</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>' + historyRows + '</tbody></table></div>'
          ) +
        '</section>';

      var stepNum = (lastOutcome && lastOutcome.status === 'Completed') || (activeBooking && activeBooking.status === 'Confirmed') ? 4 : 3;
      root.innerHTML = UI.renderBookingStepper(stepNum) + outcomeHtml + checkoutHtml + historySection;

      root.querySelectorAll('[data-pay-method]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectedMethod = btn.getAttribute('data-pay-method');
          render();
        });
      });

      var retryBtn = document.getElementById('retryPayBtn');
      if (retryBtn) {
        retryBtn.addEventListener('click', function () {
          lastOutcome = null;
          render();
          UI.showToast('Ready to retry payment.', 'info');
        });
      }

      var releaseBtn = document.getElementById('releaseLockBtn');
      if (releaseBtn && activeBooking) {
        releaseBtn.addEventListener('click', function () {
          Storage.releaseLocksForBooking(activeBooking.id);
          var allB = Storage.getBookings();
          var bIdx = allB.findIndex(function (b) { return b.id === activeBooking.id; });
          if (bIdx !== -1) {
            allB[bIdx].status = 'Cancelled';
            Storage.saveBookings(allB);
          }
          UI.showToast('Seat lock released. Seats are now available for other users.', 'info');
          render();
        });
      }

      var successBtn = document.getElementById('simSuccessBtn');
      var failBtn = document.getElementById('simFailBtn');

      function process(succeed) {
        var refEl = document.getElementById('simPayRef');
        if (refEl && !String(refEl.value || '').trim()) {
          UI.showToast('Please enter a simulated payment reference.', 'error');
          refEl.focus();
          return;
        }

        var btn = succeed ? successBtn : failBtn;
        if (btn) {
          btn.disabled = true;
          btn.innerHTML = '<span class="spinner"></span> Processing...';
        }

        setTimeout(function () {
          var feesNow = computeFees(activeBooking.seatTotal);
          var txnId = Storage.generateId('TXN-CR');
          var paymentRec = {
            id: Storage.generateId('PAY'),
            transactionId: txnId,
            bookingId: activeBooking.id,
            userId: user.id,
            movieTitle: activeMovie.title,
            seats: activeBooking.seats,
            amount: feesNow.total,
            method: selectedMethod,
            status: succeed ? 'Completed' : 'Failed',
            createdAt: new Date().toISOString()
          };

          var allPayments = Storage.getPayments();
          allPayments.push(paymentRec);
          Storage.savePayments(allPayments);

          var updatedBooking = activeBooking;
          if (succeed) {
            // Convert Locked Seats -> Permanently Booked Seats on the showtime!
            var shows = Storage.getShowtimes();
            var sIdx = shows.findIndex(function (s) { return s.id === activeBooking.showId; });
            if (sIdx !== -1) {
              var existingBooked = new Set(shows[sIdx].bookedSeats || []);
              activeBooking.seats.forEach(function (seat) { existingBooked.add(seat); });
              shows[sIdx].bookedSeats = Array.from(existingBooked);
              Storage.saveShowtimes(shows);
            }

            Storage.releaseLocksForBooking(activeBooking.id);

            var allBookings = Storage.getBookings();
            var bIdx = allBookings.findIndex(function (b) { return b.id === activeBooking.id; });
            if (bIdx !== -1) {
              allBookings[bIdx].status = 'Confirmed';
              allBookings[bIdx].paymentStatus = 'Paid';
              allBookings[bIdx].ticketId = Storage.generateId('TKT');
              allBookings[bIdx].convenienceFee = feesNow.convenienceFee;
              allBookings[bIdx].totalAmount = feesNow.total;
              updatedBooking = allBookings[bIdx];
              Storage.saveBookings(allBookings);
            }
            UI.showToast('Payment successful! Ticket ' + updatedBooking.ticketId + ' generated.', 'success');
          } else {
            UI.showToast('Simulated payment failed. Retry or release your seat lock.', 'error');
          }

          lastOutcome = {
            status: paymentRec.status,
            payment: paymentRec,
            booking: updatedBooking
          };
          render();
        }, 420);
      }

      if (successBtn) successBtn.addEventListener('click', function () { process(true); });
      if (failBtn) failBtn.addEventListener('click', function () { process(false); });
    }

    render();
    window.addEventListener('cinereserve:bugmodechange', render);
  }

  global.CineReserve = global.CineReserve || {};
  global.CineReserve.Payment = {
    initPaymentPage: initPaymentPage,
    computeFees: computeFees,
    buildTicketStubHtml: buildTicketStubHtml
  };
})(window);
