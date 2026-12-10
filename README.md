# WARETRACK - Warehouse Management System

WARETRACK is a MERN warehouse and barcode tracking application with role-based access, product and category management, stock transactions, dashboard charts, barcode generation/scanning, alerts, and CSV reports.

## Project structure

```text
waretrack/
  client/
    src/
      App.jsx
      App.css
      main.jsx
  server/
    config/
    controllers/
    middleware/
    models/
    routes/
    services/
    utils/
    server.js
    seed.js
    .env
    .env.example
  package.json
  README.md
```

## MongoDB setup

1. Install MongoDB Community Server.
2. Start MongoDB with `net start MongoDB`.
3. The default database is `mongodb://127.0.0.1:27017/waretrack_db`.
4. Copy `server/.env.example` to `server/.env` if you change configuration.

## Run the project

Open separate PowerShell terminals from the project root:

```powershell
npm run seed
npm run server
npm run client
```

Open `http://localhost:5173`.

## Demo accounts

- Admin: `admin@waretrack.com` / `admin123`
- Staff: `staff@waretrack.com` / `staff123`

Staff can view products and scan barcodes and record stock. Product/category deletion is restricted to administrators.
