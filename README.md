# Form Builder Dashboard

Web application for building dynamic forms, with a multi-role dashboard, developed during my internship at EZZA Group (July–August 2025), with some contributions from a colleague.

A super admin builds forms by drag and drop (sections, fields, options, conditional logic), users fill them in, and the responses can be viewed and exported as PDF.

## After the internship

The project was delivered to EZZA Group at the end of the internship. This repository is my personal copy: in 2026, I picked it up again to secure the API, add Docker Compose, backend tests and a GitHub Actions CI, and redesign the PDF export and the interface.

## Features

- Form editor (sections, fields, options, conditional fields) with drag and drop
- Two-step authentication: password, then an OTP code sent by email, with a JWT session
- User and role management (super admin, etc.)
- Client and form response management
- PDF report generation
- Analytics dashboard: key metrics, submissions per day (7/30/90 days), breakdown by status, most active forms and clients
- Customization (logo, settings) and a support form sent by email
- First-time setup wizard (super admin creation)

## Screenshots

> Fictional demo data.

### Form editor (drag and drop)

![Form editor](docs/screenshots/form-builder.png)

### Analytics dashboard

![Analytics dashboard](docs/screenshots/analytics.png)

### Form library and filling in a form

| Forms (super admin) | Filling in a form for a client (sales) |
| --- | --- |
| ![Form library](docs/screenshots/forms-library.png) | ![Filling in a form](docs/screenshots/fill-form.png) |

### Submissions and review

| All submissions | Details and status change (assistance) |
| --- | --- |
| ![Submission list](docs/screenshots/responses.png) | ![Submission details](docs/screenshots/response-detail.png) |

### PDF export

<img src="docs/screenshots/pdf-export.png" alt="Purchase order exported as PDF" width="600">

### Clients, users and login

| Clients | Users and roles |
| --- | --- |
| ![Clients](docs/screenshots/clients.png) | ![User management](docs/screenshots/users.png) |

| Login (password, then OTP code) |
| --- |
| ![Login](docs/screenshots/login.png) |

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS, @hello-pangea/dnd, jsPDF, Recharts |
| Backend | Node.js, Express 5, JWT, bcrypt, Multer, Nodemailer, PDFKit |
| Database | MySQL 8 (10 tables, schema in `backend/database/schema.sql`) |
| DevOps | Docker, Docker Compose, GitHub Actions |

## Quick start (Docker)

```bash
cp backend/.env.example backend/.env   # then fill in JWT_SECRET, EMAIL_USER, EMAIL_PASS, DB_PASSWORD
docker compose up --build              # MySQL + API on http://localhost:3001
npm install && npm run dev             # frontend on http://localhost:3000
```

## Manual setup

1. Create the MySQL database and import `backend/database/schema.sql`.
2. `cd backend && cp .env.example .env`, fill in the variables, then run `npm install && npm start`.
3. From the project root: `npm install && npm run dev`.

## Security

- No secrets in the repository: configuration through environment variables (`backend/.env.example`).
- The server refuses to start without `JWT_SECRET`.
- All `/api/*` routes require a valid JWT (401 otherwise), except login, OTP verification, the support form and reading the settings.
- Role checks (403 otherwise): only the super admin can manage users and create, edit or delete forms; only the super admin and assistance roles can change the settings.
- On the frontend, `src/lib/api.ts` adds the token to every request and redirects to `/login` when the session expires. The API URL is set with `NEXT_PUBLIC_API_URL` (see `.env.example`).
- OTP codes are generated with `crypto.randomInt`, stored hashed (SHA-256), expire after 5 minutes, can be used only once and allow 5 attempts at most.

## Tests and CI

```bash
cd backend && npm test
```

The GitHub Actions pipeline runs the backend tests on every push to `main` and on every pull request; frontend type checking and linting are reported for information only.

## Known limitations

- OTP codes are stored in memory: they are lost when the server restarts and do not work with several server instances. Storing them in Redis with an expiry would fix this.

## Structure

```
backend/   Express API (routes, middleware, config, SQL schema, tests)
src/       Next.js application (pages, components, hooks)
```
