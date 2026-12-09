# ONE ROOF — Hostel Management System

A complete, production-ready Hostel Management System for **ONE ROOF Men's Hostel**, built with **React.js, Vite, Tailwind CSS, Node.js, Express.js, Prisma ORM, and PostgreSQL**.

---

## 1. Tech Stack

- **Frontend:** React.js, Vite, Tailwind CSS, React Router, Axios, React Hook Form, Recharts, Lucide React, Day.js, React Hot Toast, jsPDF, SheetJS (`xlsx`)
- **Backend:** Node.js, Express.js, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, Multer, Helmet, Express Rate Limit, Morgan
- **Database:** PostgreSQL + Prisma ORM

---

## 2. Project Structure

```text
hostel-mngmt-system/
├── docker-compose.yml          # PostgreSQL 16 service
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # Normalised PostgreSQL schema
│   │   ├── migrations/         # Prisma SQL migrations
│   │   └── seed.js             # Production-safe bootstrap (roles, initial admin, categories)
│   ├── src/
│   │   ├── controllers/        # Route handlers for all 12 modules
│   │   ├── middleware/         # JWT auth, RBAC, validation, Multer uploads, rate limiter, error handler
│   │   ├── prisma/             # Prisma client singleton
│   │   ├── routes/             # REST API route definitions
│   │   ├── services/           # Transactional business logic (bed allocation/transfer)
│   │   ├── utils/              # API response helpers, ID generators, pagination, audit logger
│   │   ├── validators/         # express-validator request rules
│   │   ├── app.js              # Express app setup
│   │   └── server.js           # Production-hardened server entry point
│   └── tests/                  # Node.js unit tests
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── layout/         # Sidebar, Navbar, MainLayout
    │   │   └── ui/             # Reusable DataTable, Modal, ConfirmDialog, StatusBadge, ReceiptModal, etc.
    │   ├── context/            # AuthContext (JWT session)
    │   ├── pages/              # Dashboard, Residents, Rooms, Enquiries, Payments, Expenses, Complaints, Visitors, Notifications, Inventory, Reports, Settings
    │   ├── services/           # Axios instance with auth interceptors
    │   └── utils/              # Currency, date, and error formatters
    └── vite.config.js          # Vite build + dev /api proxy
```

---

## 3. Local Development Setup

### Database (PostgreSQL)
Either start PostgreSQL with Docker:
```bash
docker compose up -d
```
Or use a local PostgreSQL 14+ / Neon / Supabase connection string in `backend/.env`.

### Backend (`http://localhost:5000`)
```bash
cd backend
cp .env.example .env    # Configure DATABASE_URL and JWT_SECRET
npm install
npx prisma migrate dev --name init
npm run prisma:seed
npm run dev
```

### Frontend (`http://localhost:5173`)
```bash
cd frontend
npm install
npm run dev
```

---

## 4. Production Deployment Guide

### 1. Managed PostgreSQL (Neon / Supabase / RDS)
- Create a PostgreSQL database and copy its connection string (`?sslmode=require`).
- Apply schema migrations:
  ```bash
  cd backend
  npx prisma migrate deploy
  npm run prisma:seed   # One-time bootstrap for roles, owner account & categories
  ```
- **Immediately change the default Owner password** after logging in!

### 2. Backend Hosting (Render / Railway / VPS)
- Set Environment Variables on your host:
  - `NODE_ENV=production`
  - `PORT=5000`
  - `DATABASE_URL=<production-postgresql-url>`
  - `JWT_SECRET=<strong-random-64-char-secret>`
  - `CORS_ORIGIN=<https://your-frontend-domain.com>`
- Start command:
  ```bash
  npm start
  ```
- Health check endpoint: `GET /api/health` (verifies API + PostgreSQL connectivity).

### 3. Frontend Hosting (Vercel / Netlify / Nginx)
- Set Environment Variable:
  - `VITE_API_URL=<https://your-backend-domain.com/api>`
- Build command: `npm run build`
- Output directory: `dist`

---

## 5. Security & Backup Strategy

- **Authentication & RBAC:** JWT Bearer tokens with `OWNER` and `ADMIN` roles; production startup enforces strong `JWT_SECRET`.
- **Document Protection:** Sensitive resident ID proof files (photos/PDFs) are stored outside public static serving and served exclusively via authenticated `GET /api/residents/:id/documents/:docId`.
- **Financial Integrity:** Immutable payment ledger, duplicate monthly invoice prevention via composite unique index, and separation of security deposit liability from rental income.
- **Database Backups:**
  ```bash
  pg_dump -U postgres -d one_roof_hms -F c -f backup_$(date +%Y%m%d).dump
  ```
