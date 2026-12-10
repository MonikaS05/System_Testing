/* ==========================================================================
   CineReserve — Application Bootstrapper
   ========================================================================== */

(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var CR = global.CineReserve || {};
    if (CR.UI) CR.UI.initSharedUI();
    if (CR.Auth) CR.Auth.initAuthPage();
    if (CR.Movies) {
      CR.Movies.initFeaturedMovies();
      CR.Movies.initMoviesPage();
    }
    if (CR.Seats) CR.Seats.initSeatsPage();
    if (CR.Payment) CR.Payment.initPaymentPage();
    if (CR.Tickets) CR.Tickets.initTicketsPage();
    if (CR.Admin) CR.Admin.initAdminPage();
  });
})(window);
