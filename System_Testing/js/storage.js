/* ==========================================================================
   CineReserve — LocalStorage Persistence, Seat Locking & Seed Data Layer
   ========================================================================== */

(function (global) {
  'use strict';

  var KEYS = {
    USERS: 'cr_users',
    MOVIES: 'cr_movies',
    SHOWTIMES: 'cr_showtimes',
    BOOKINGS: 'cr_bookings',
    PAYMENTS: 'cr_payments',
    LOCKS: 'cr_seat_locks',
    SESSION: 'cr_session',
    BUG_MODE: 'cr_bug_mode',
    INITIALIZED: 'cr_initialized'
  };

  var LOCK_DURATION_MS = 5 * 60 * 1000; // 5 minutes seat hold

  var DEFAULT_MOVIES = [
    {
      id: 'MOV-101',
      title: 'Interstellar',
      genre: 'Sci-Fi',
      language: 'English',
      format: 'IMAX',
      certificate: 'UA',
      rating: '8.9',
      duration: '2h 49m',
      basePrice: 14,
      tone: 'indigo',
      poster: 'images/interstellar.jpg',
      director: 'Christopher Nolan',
      description: 'A team of explorers travels through a wormhole in space in an attempt to ensure humanity\'s survival.'
    },
    {
      id: 'MOV-102',
      title: 'Dune: Part Two',
      genre: 'Sci-Fi',
      language: 'English',
      format: 'IMAX',
      certificate: 'UA',
      rating: '8.7',
      duration: '2h 46m',
      basePrice: 15,
      tone: 'amber',
      poster: 'images/dune2.jpg',
      director: 'Denis Villeneuve',
      description: 'Paul Atreides unites with the Fremen while on a warpath of revenge against the conspirators who destroyed his family.'
    },
    {
      id: 'MOV-103',
      title: 'The Dark Knight',
      genre: 'Action',
      language: 'English',
      format: '4DX',
      certificate: 'UA',
      rating: '9.0',
      duration: '2h 32m',
      basePrice: 13,
      tone: 'rose',
      poster: 'images/dark-knight.jpg',
      director: 'Christopher Nolan',
      description: 'Batman raises the stakes in his war on crime as the Joker unleashes chaos across Gotham City.'
    },
    {
      id: 'MOV-104',
      title: 'Drishyam',
      genre: 'Thriller',
      language: 'Hindi',
      format: '2D',
      certificate: 'UA',
      rating: '8.6',
      duration: '2h 43m',
      basePrice: 10,
      tone: 'emerald',
      poster: 'images/drishyam.jpg',
      director: 'Nishikant Kamat',
      description: 'A devoted father goes to extraordinary lengths to shield his family after an unexpected crisis.'
    },
    {
      id: 'MOV-105',
      title: 'Spider-Man: Across the Spider-Verse',
      genre: 'Action',
      language: 'English',
      format: '2D',
      certificate: 'U',
      rating: '8.8',
      duration: '2h 20m',
      basePrice: 12,
      tone: 'violet',
      poster: 'images/spiderverse.jpg',
      director: 'Joaquim Dos Santos',
      description: 'Miles Morales catapults across the Multiverse, encountering a team of Spider-People charged with protecting its existence.'
    },
    {
      id: 'MOV-106',
      title: '3 Idiots',
      genre: 'Comedy',
      language: 'Hindi',
      format: '2D',
      certificate: 'U',
      rating: '8.5',
      duration: '2h 50m',
      basePrice: 10,
      tone: 'sky',
      poster: 'images/3-idiots.jpg',
      director: 'Rajkumar Hirani',
      description: 'Two friends embark on a quest for a lost college companion while recalling the lessons that changed their lives.'
    }
  ];

  var DEFAULT_SHOWTIMES = [
    { id: 'SHW-101-1', movieId: 'MOV-101', theatre: 'PVR Luxe Screen 1', time: '10:30 AM', date: 'Today', bookedSeats: ['C4', 'C5', 'D5', 'D6'] },
    { id: 'SHW-101-2', movieId: 'MOV-101', theatre: 'INOX IMAX Screen 2', time: '06:45 PM', date: 'Today', bookedSeats: ['D4', 'D5', 'E5', 'E6'] },
    { id: 'SHW-102-1', movieId: 'MOV-102', theatre: 'INOX IMAX Screen 2', time: '02:15 PM', date: 'Today', bookedSeats: ['C3', 'C4'] },
    { id: 'SHW-102-2', movieId: 'MOV-102', theatre: 'PVR Luxe Screen 1', time: '09:30 PM', date: 'Today', bookedSeats: ['E4', 'E5'] },
    { id: 'SHW-103-1', movieId: 'MOV-103', theatre: 'Cinepolis 4DX Arena', time: '05:00 PM', date: 'Today', bookedSeats: ['B4', 'B5'] },
    { id: 'SHW-103-2', movieId: 'MOV-103', theatre: 'Cinepolis 4DX Arena', time: '09:15 PM', date: 'Today', bookedSeats: ['D6', 'D7'] },
    { id: 'SHW-104-1', movieId: 'MOV-104', theatre: 'PVR Icon Screen 3', time: '01:00 PM', date: 'Today', bookedSeats: ['C5', 'C6'] },
    { id: 'SHW-104-2', movieId: 'MOV-104', theatre: 'PVR Icon Screen 3', time: '07:30 PM', date: 'Today', bookedSeats: ['F4', 'F5'] },
    { id: 'SHW-105-1', movieId: 'MOV-105', theatre: 'INOX Screen 4', time: '11:45 AM', date: 'Today', bookedSeats: ['A3', 'A4'] },
    { id: 'SHW-105-2', movieId: 'MOV-105', theatre: 'INOX Screen 4', time: '04:30 PM', date: 'Today', bookedSeats: ['C7', 'C8'] },
    { id: 'SHW-106-1', movieId: 'MOV-106', theatre: 'Cinepolis Classic 2', time: '03:00 PM', date: 'Today', bookedSeats: ['B6', 'B7'] },
    { id: 'SHW-106-2', movieId: 'MOV-106', theatre: 'Cinepolis Classic 2', time: '08:00 PM', date: 'Today', bookedSeats: ['E3', 'E4'] }
  ];

  var DEFAULT_USERS = [
    {
      id: 'ADM-001',
      name: 'Theatre Admin',
      email: 'admin@cinereserve.com',
      phone: '9000000001',
      password: 'Admin@123',
      role: 'admin',
      city: 'Bengaluru',
      createdAt: '2026-01-10T09:00:00.000Z'
    },
    {
      id: 'USR-1001',
      name: 'Rohan Nair',
      email: 'rohan@cinemail.com',
      phone: '9876543210',
      password: 'User@123',
      role: 'customer',
      city: 'Bengaluru',
      createdAt: '2026-02-01T10:00:00.000Z'
    },
    {
      id: 'USR-1002',
      name: 'Meera Iyer',
      email: 'meera@cinemail.com',
      phone: '9822334455',
      password: 'User@123',
      role: 'customer',
      city: 'Mumbai',
      createdAt: '2026-02-08T14:20:00.000Z'
    }
  ];

  var DEFAULT_BOOKINGS = [
    {
      id: 'BKG-7001',
      ticketId: 'TKT-884120',
      userId: 'USR-1001',
      movieId: 'MOV-101',
      showId: 'SHW-101-1',
      seats: ['C4', 'C5'],
      seatTotal: 36,
      convenienceFee: 4,
      totalAmount: 40,
      status: 'Confirmed',
      paymentStatus: 'Paid',
      createdAt: '2026-02-20T11:15:00.000Z'
    },
    {
      id: 'BKG-7002',
      ticketId: 'TKT-773905',
      userId: 'USR-1002',
      movieId: 'MOV-102',
      showId: 'SHW-102-1',
      seats: ['C3', 'C4'],
      seatTotal: 38,
      convenienceFee: 4,
      totalAmount: 42,
      status: 'Confirmed',
      paymentStatus: 'Paid',
      createdAt: '2026-02-21T15:30:00.000Z'
    }
  ];

  var DEFAULT_PAYMENTS = [
    {
      id: 'PAY-8001',
      transactionId: 'TXN-CR-551920',
      bookingId: 'BKG-7001',
      userId: 'USR-1001',
      movieTitle: 'Interstellar',
      seats: ['C4', 'C5'],
      amount: 40,
      method: 'Simulated UPI',
      status: 'Completed',
      createdAt: '2026-02-20T11:16:00.000Z'
    },
    {
      id: 'PAY-8002',
      transactionId: 'TXN-CR-662814',
      bookingId: 'BKG-7002',
      userId: 'USR-1002',
      movieTitle: 'Dune: Part Two',
      seats: ['C3', 'C4'],
      amount: 42,
      method: 'Simulated Card',
      status: 'Completed',
      createdAt: '2026-02-21T15:31:00.000Z'
    }
  ];

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJSON(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }

  function initStorage(forceReset) {
    if (forceReset || !localStorage.getItem(KEYS.INITIALIZED)) {
      writeJSON(KEYS.MOVIES, clone(DEFAULT_MOVIES));
      writeJSON(KEYS.SHOWTIMES, clone(DEFAULT_SHOWTIMES));
      writeJSON(KEYS.USERS, clone(DEFAULT_USERS));
      writeJSON(KEYS.BOOKINGS, clone(DEFAULT_BOOKINGS));
      writeJSON(KEYS.PAYMENTS, clone(DEFAULT_PAYMENTS));
      writeJSON(KEYS.LOCKS, []);
      localStorage.setItem(KEYS.INITIALIZED, 'true');
      if (localStorage.getItem(KEYS.BUG_MODE) === null) {
        localStorage.setItem(KEYS.BUG_MODE, 'true');
      }
      if (forceReset) {
        localStorage.removeItem(KEYS.SESSION);
      }
    }
  }

  function isBugMode() {
    initStorage(false);
    return localStorage.getItem(KEYS.BUG_MODE) !== 'false';
  }

  function setBugMode(enabled) {
    localStorage.setItem(KEYS.BUG_MODE, enabled ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('cinereserve:bugmodechange', {
      detail: { bugMode: enabled }
    }));
  }

  function toggleBugMode() {
    var next = !isBugMode();
    setBugMode(next);
    return next;
  }

  function getUsers() { initStorage(false); return readJSON(KEYS.USERS, []); }
  function saveUsers(users) { writeJSON(KEYS.USERS, users); }

  function getMovies() { initStorage(false); return readJSON(KEYS.MOVIES, []); }
  function saveMovies(movies) { writeJSON(KEYS.MOVIES, movies); }

  function getShowtimes() { initStorage(false); return readJSON(KEYS.SHOWTIMES, []); }
  function saveShowtimes(showtimes) { writeJSON(KEYS.SHOWTIMES, showtimes); }

  function getBookings() { initStorage(false); return readJSON(KEYS.BOOKINGS, []); }
  function saveBookings(bookings) { writeJSON(KEYS.BOOKINGS, bookings); }

  function getPayments() { initStorage(false); return readJSON(KEYS.PAYMENTS, []); }
  function savePayments(payments) { writeJSON(KEYS.PAYMENTS, payments); }

  function getActiveLocks() {
    initStorage(false);
    var now = Date.now();
    var locks = readJSON(KEYS.LOCKS, []);
    var valid = locks.filter(function (l) { return Number(l.expiresAt) > now; });
    if (valid.length !== locks.length) {
      writeJSON(KEYS.LOCKS, valid);
    }
    return valid;
  }

  function saveLocks(locks) {
    writeJSON(KEYS.LOCKS, locks);
  }

  function releaseLocksForBooking(bookingId) {
    var locks = getActiveLocks().filter(function (l) {
      return l.bookingId !== bookingId;
    });
    saveLocks(locks);
  }

  function getSeatPrice(basePrice, seatCode) {
    var row = String(seatCode || '').charAt(0).toUpperCase();
    var base = Number(basePrice) || 12;
    if (row === 'E' || row === 'F') return base + 10; // Recliner
    if (row === 'C' || row === 'D') return base + 4;  // Prime
    return base;                                       // Classic (A, B)
  }

  function getSeatTierName(seatCode) {
    var row = String(seatCode || '').charAt(0).toUpperCase();
    if (row === 'E' || row === 'F') return 'Recliner';
    if (row === 'C' || row === 'D') return 'Prime';
    return 'Classic';
  }

  function getSession() {
    initStorage(false);
    var sess = readJSON(KEYS.SESSION, null);
    if (!sess || !sess.userId) return null;
    var users = getUsers();
    return users.find(function (u) { return u.id === sess.userId; }) || null;
  }

  function setSession(user) {
    if (!user) {
      localStorage.removeItem(KEYS.SESSION);
      return;
    }
    writeJSON(KEYS.SESSION, {
      userId: user.id,
      role: user.role,
      loggedInAt: new Date().toISOString()
    });
  }

  function clearSession() {
    localStorage.removeItem(KEYS.SESSION);
  }

  function generateId(prefix) {
    return prefix + '-' + Math.floor(100000 + Math.random() * 900000);
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCurrency(amount) {
    var num = Number(amount) || 0;
    return '$' + num.toFixed(2).replace(/\.00$/, '');
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    } catch (e) {
      return iso;
    }
  }

  function resetDemoData() {
    var bug = isBugMode();
    initStorage(true);
    localStorage.setItem(KEYS.BUG_MODE, bug ? 'true' : 'false');
  }

  initStorage(false);

  global.CineReserve = global.CineReserve || {};
  global.CineReserve.Storage = {
    KEYS: KEYS,
    LOCK_DURATION_MS: LOCK_DURATION_MS,
    isBugMode: isBugMode,
    setBugMode: setBugMode,
    toggleBugMode: toggleBugMode,
    getUsers: getUsers,
    saveUsers: saveUsers,
    getMovies: getMovies,
    saveMovies: saveMovies,
    getShowtimes: getShowtimes,
    saveShowtimes: saveShowtimes,
    getBookings: getBookings,
    saveBookings: saveBookings,
    getPayments: getPayments,
    savePayments: savePayments,
    getActiveLocks: getActiveLocks,
    saveLocks: saveLocks,
    releaseLocksForBooking: releaseLocksForBooking,
    getSeatPrice: getSeatPrice,
    getSeatTierName: getSeatTierName,
    getSession: getSession,
    setSession: setSession,
    clearSession: clearSession,
    generateId: generateId,
    escapeHtml: escapeHtml,
    formatCurrency: formatCurrency,
    formatDateTime: formatDateTime,
    resetDemoData: resetDemoData
  };
})(window);
