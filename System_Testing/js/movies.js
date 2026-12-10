/* ==========================================================================
   CineReserve — Movies Catalogue & Showtime Listings
   ========================================================================== */

(function (global) {
  'use strict';

  var Storage = global.CineReserve.Storage;

  function getAvailableCountForShow(show) {
    var locks = Storage.getActiveLocks().filter(function (l) { return l.showId === show.id; });
    var lockedSet = new Set();
    locks.forEach(function (l) {
      (l.seats || []).forEach(function (s) { lockedSet.add(s); });
    });
    (show.bookedSeats || []).forEach(function (s) { lockedSet.add(s); });
    return Math.max(0, 60 - lockedSet.size);
  }

  function buildPosterArtwork(movie) {
    var toneClass = 'tone-' + (movie.tone || 'indigo');
    var posterPath = movie.poster || '';
    var rating = movie.rating || '8.5';

    var fallbackHtml =
      '<div class="poster-fallback ' + toneClass + '"' + (posterPath ? ' style="display:none;"' : '') + '>' +
        '<div style="margin-top:34px; display:flex; align-items:center; justify-content:center; flex:1;">' +
          '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.88)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
            '<rect x="2" y="4" width="20" height="16" rx="2.5"></rect>' +
            '<polygon points="10 9 16 12 10 15 10 9" fill="rgba(255,255,255,0.88)"></polygon>' +
          '</svg>' +
        '</div>' +
        '<div style="font-size:0.78rem; font-weight:600; color:rgba(255,255,255,0.88); position:relative; z-index:1;">' +
          Storage.escapeHtml(movie.director) + ' &bull; ' + Storage.escapeHtml(movie.duration) +
        '</div>' +
      '</div>';

    var imgHtml = posterPath
      ? '<img class="poster-img" src="' + Storage.escapeHtml(posterPath) + '" alt="' + Storage.escapeHtml(movie.title) + ' poster" onerror="this.style.display=\'none\'; this.nextElementSibling.style.display=\'flex\';">'
      : '';

    return (
      '<div class="poster-frame">' +
        '<div class="poster-overlay-badges">' +
          '<span class="rating-pill">&#9733; ' + Storage.escapeHtml(rating) + '/10</span>' +
          '<span class="format-pill">' + Storage.escapeHtml(movie.format) + ' &bull; ' + Storage.escapeHtml(movie.certificate) + '</span>' +
        '</div>' +
        imgHtml +
        fallbackHtml +
      '</div>'
    );
  }

  function buildMovieCard(movie, showtimes) {
    var movieShows = showtimes.filter(function (s) { return s.movieId === movie.id; });
    var firstShowId = movieShows.length ? movieShows[0].id : '';

    var showPillsHtml = movieShows.map(function (sh) {
      var avail = getAvailableCountForShow(sh);
      return (
        '<a href="seats.html?movieId=' + encodeURIComponent(movie.id) + '&showId=' + encodeURIComponent(sh.id) + '" class="showtime-pill" title="' + Storage.escapeHtml(sh.theatre) + ' (' + avail + ' seats left)">' +
          Storage.escapeHtml(sh.time) +
        '</a>'
      );
    }).join('');

    return (
      '<article class="card movie-card">' +
        buildPosterArtwork(movie) +
        '<div class="movie-card-body">' +
          '<div>' +
            '<div class="movie-meta-line">' + Storage.escapeHtml(movie.genre) + ' &bull; ' + Storage.escapeHtml(movie.language) + ' &bull; ' + Storage.escapeHtml(movie.duration) + '</div>' +
            '<h3 class="movie-title-dark">' + Storage.escapeHtml(movie.title) + '</h3>' +
          '</div>' +
          '<p class="movie-desc">' + Storage.escapeHtml(movie.description) + '</p>' +
          '<div>' +
            '<div style="font-size:0.74rem; font-weight:700; color:var(--text-muted); margin-bottom:6px; text-transform:uppercase; letter-spacing:0.04em;">Select Showtime</div>' +
            '<div class="showtime-pills">' + (showPillsHtml || '<span class="form-hint">No shows scheduled</span>') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="movie-card-footer">' +
          '<div>' +
            '<span style="display:block; font-size:0.72rem; color:var(--text-muted);">Tickets from</span>' +
            '<strong style="font-size:1.12rem; color:var(--navy-900);">' + Storage.formatCurrency(movie.basePrice) + '</strong>' +
          '</div>' +
          (firstShowId
            ? '<a href="seats.html?movieId=' + encodeURIComponent(movie.id) + '&showId=' + encodeURIComponent(firstShowId) + '" class="btn btn-primary btn-sm">Book Seats</a>'
            : '<button type="button" class="btn btn-secondary btn-sm" disabled>No Shows</button>'
          ) +
        '</div>' +
      '</article>'
    );
  }

  function initFeaturedMovies() {
    var grid = document.getElementById('featuredMoviesGrid');
    if (!grid) return;

    function render() {
      var movies = Storage.getMovies().slice(0, 3);
      var showtimes = Storage.getShowtimes();
      grid.innerHTML = movies.map(function (m) { return buildMovieCard(m, showtimes); }).join('');
    }

    render();
    window.addEventListener('cinereserve:bugmodechange', render);
  }

  function initMoviesPage() {
    var grid = document.getElementById('moviesGrid');
    if (!grid) return;

    var searchInput = document.getElementById('movieSearch');
    var genreSelect = document.getElementById('genreFilter');
    var langSelect = document.getElementById('languageFilter');
    var clearBtn = document.getElementById('clearMovieFiltersBtn');
    var countLabel = document.getElementById('moviesCount');

    function populateFilters() {
      var movies = Storage.getMovies();
      if (genreSelect) {
        var curG = genreSelect.value;
        var genres = [];
        movies.forEach(function (m) { if (genres.indexOf(m.genre) === -1) genres.push(m.genre); });
        genreSelect.innerHTML = '<option value="">All Genres</option>' +
          genres.map(function (g) { return '<option value="' + Storage.escapeHtml(g) + '">' + Storage.escapeHtml(g) + '</option>'; }).join('');
        genreSelect.value = curG;
      }
      if (langSelect) {
        var curL = langSelect.value;
        var langs = [];
        movies.forEach(function (m) { if (langs.indexOf(m.language) === -1) langs.push(m.language); });
        langSelect.innerHTML = '<option value="">All Languages</option>' +
          langs.map(function (l) { return '<option value="' + Storage.escapeHtml(l) + '">' + Storage.escapeHtml(l) + '</option>'; }).join('');
        langSelect.value = curL;
      }
    }

    function render() {
      var movies = Storage.getMovies();
      var showtimes = Storage.getShowtimes();
      var q = searchInput ? searchInput.value.trim() : '';
      var genre = genreSelect ? genreSelect.value : '';
      var lang = langSelect ? langSelect.value : '';
      var bugMode = Storage.isBugMode();

      var filtered = movies.filter(function (m) {
        if (genre && m.genre !== genre) return false;
        if (lang && m.language !== lang) return false;
        if (q) {
          // Intentional Bug #2: Case-sensitive movie search in Bug Mode
          if (bugMode) {
            return m.title.indexOf(q) !== -1 || m.director.indexOf(q) !== -1;
          }
          var needle = q.toLowerCase();
          return (
            m.title.toLowerCase().indexOf(needle) !== -1 ||
            m.director.toLowerCase().indexOf(needle) !== -1 ||
            m.genre.toLowerCase().indexOf(needle) !== -1 ||
            m.language.toLowerCase().indexOf(needle) !== -1
          );
        }
        return true;
      });

      if (countLabel) {
        countLabel.textContent = 'Showing ' + filtered.length + ' of ' + movies.length + ' movies';
      }

      if (filtered.length === 0) {
        grid.innerHTML =
          '<div class="card empty-state" style="grid-column: 1 / -1;">' +
            '<h3>No matching movies found</h3>' +
            '<p>Try a different movie title or reset your active filters.</p>' +
            '<button type="button" class="btn btn-secondary" id="emptyResetMoviesBtn">Reset Filters</button>' +
          '</div>';
        var btn = document.getElementById('emptyResetMoviesBtn');
        if (btn) btn.addEventListener('click', resetFilters);
        return;
      }

      grid.innerHTML = filtered.map(function (m) { return buildMovieCard(m, showtimes); }).join('');
    }

    function resetFilters() {
      if (searchInput) searchInput.value = '';
      if (genreSelect) genreSelect.value = '';
      if (langSelect) langSelect.value = '';
      render();
    }

    populateFilters();
    render();

    if (searchInput) searchInput.addEventListener('input', render);
    if (genreSelect) genreSelect.addEventListener('change', render);
    if (langSelect) langSelect.addEventListener('change', render);
    if (clearBtn) clearBtn.addEventListener('click', resetFilters);
    window.addEventListener('cinereserve:bugmodechange', render);
  }

  global.CineReserve = global.CineReserve || {};
  global.CineReserve.Movies = {
    initFeaturedMovies: initFeaturedMovies,
    initMoviesPage: initMoviesPage,
    getAvailableCountForShow: getAvailableCountForShow
  };
})(window);
