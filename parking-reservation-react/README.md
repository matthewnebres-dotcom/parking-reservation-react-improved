# ParkEase — Parking Reservation System

A React + Vite frontend, Express API, and MySQL database for the DCIT 26 Parking Reservation System.

## Included features

### Customer
- Customer registration and login
- Dashboard with parking search
- Filter parking spaces by location, schedule, and vehicle type
- Visual available/reserved parking-space cards
- Reservation confirmation with plate number and reference code
- Reservation history and cancellation of eligible upcoming bookings
- Profile viewing and editing

### Administrator
- Separate role-based administrator access
- Dashboard statistics
- Add parking locations
- Add parking spaces and set their operational status
- View and update reservation statuses
- View customer accounts and enable/disable access

## Technologies
- React 18, React Hooks, React Router DOM
- Zustand for authentication state
- Axios for API requests
- Tailwind CSS 4 and responsive custom styling
- Node.js, Express, MySQL 8

## Project structure
- `client/` — React website
- `server/` — Express API
- `database/schema.sql` — database and sample parking location/space records

## Requirements
- Node.js 20 or newer
- MySQL Server 8 or newer

## 1. Database
The database name used by the project is `parking_reservation_system`.

If the schema has not been imported yet, run this from the project root in Windows Command Prompt:
```cmd
mysql -u root -p < database\schema.sql
```

The schema creates `users`, `parking_locations`, `parking_spaces`, and `reservations`.

## 2. Backend configuration
From the project root:
```cmd
cd server
copy .env.example .env
```
Edit `server/.env`:
```env
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=YOUR_MYSQL_PASSWORD
DB_NAME=parking_reservation_system
SESSION_SECRET=replace-with-a-long-random-secret
```
Use your own MySQL password. Do not share or commit the `.env` file.

Install and start the backend:
```cmd
npm install
npm run dev
```
The API runs at `http://localhost:4000`. Keep this terminal open.

## 3. Create an administrator account
Open another terminal in the `server` folder and run:
```cmd
npm run seed:admin -- "System Administrator" admin@example.com admin "ChangeThisPassword123!"
```
Use the username and password you supplied when logging in. Change the example password to a private demo password before running the command. The seed script creates an administrator account in the database.

## 4. Frontend
Open a second VS Code terminal:
```cmd
cd client
npm install
npm run dev
```
Open the local URL printed by Vite, normally `http://localhost:5173`.

## Suggested demonstration
1. Register a customer account.
2. Sign in as the customer.
3. Search for parking by location, vehicle type, and schedule.
4. Select an available space and confirm a reservation.
5. Open My Reservations and show the reference number and booking status.
6. Cancel an eligible upcoming reservation.
7. Sign out.
8. Sign in using the administrator account.
9. Show dashboard statistics, add a location/space, manage reservations, and enable/disable a customer account.

## Notes
- A parking space is considered unavailable when another confirmed reservation overlaps the requested time.
- The booking API uses a database transaction and row lock before creating a reservation.
- Customer and administrator pages are protected by role-based checks on the API.
- This is a classroom project starter. Test each flow with sample data before presenting.
- Local demonstration works without internet after dependencies have been installed, provided MySQL, the backend, and the frontend are running on the same computer.
- For deployment, the React frontend and Express API must be hosted separately (or configured through a suitable hosting setup), and the API must use a reachable hosted MySQL database. Configure `VITE_API_URL` for the deployed API.
