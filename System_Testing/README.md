# CineReserve — Movie Ticket Booking Web Application

A client-side Movie Ticket Booking platform built with HTML5, CSS3, and Vanilla JavaScript using LocalStorage persistence for System Testing practicals.

## Core End-to-End Flow
`Pick Movie` → `Select Seats` → `Seats Lock (5 min)` → `Simulated Payment` → `Digital Ticket Generated` → `Seats Marked Booked & Unavailable for Next User`

## Running Locally
Open `index.html` directly in a browser or serve the folder with VS Code Live Server.

## Demo Accounts
- **Customer 1:** `rohan@cinemail.com` / `User@123`
- **Customer 2:** `meera@cinemail.com` / `User@123` *(use to verify locked/booked seats are unavailable to other users)*
- **Admin:** `admin@cinereserve.com` / `Admin@123`

## Folder Structure
```
System_Testing/
├── index.html      # Landing & Now Showing highlights
├── movies.html     # Movie listings, search & filters
├── seats.html      # Interactive 60-seat map & seat locking
├── payment.html    # Simulated checkout, lock countdown & ticket stub
├── tickets.html    # Customer My Tickets, history & profile settings
├── auth.html       # Login, Registration & Forgot Password simulation
├── admin.html      # Admin console (Movies, Locks, Customers, Payments, Reset)
├── css/styles.css  # Design system & responsive styles
└── js/             # Modular Vanilla JS (storage, ui, auth, movies, seats, payment, tickets, admin, app)
```
