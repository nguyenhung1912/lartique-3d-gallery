![L'ARTIQUE — Art, a little closer.](./docs/images/readme-banner.svg)

<h1 align="center">L'ARTIQUE · 3D Art Gallery &amp; Print Shop</h1>

<p align="center">
  An immersive space for everyday beauty.<br>
  Walk through a curved 3D gallery, discover gouache artwork, and make a print your own.
</p>

<p align="center">
  <a href="#the-experience">Explore</a> &nbsp;·&nbsp;
  <a href="#getting-started">Getting started</a> &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
  <a href="#api-reference">API</a> &nbsp;·&nbsp;
  <a href="#deployment">Deployment</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-1A1726?style=flat-square&amp;logo=react&amp;logoColor=61DAFB" alt="React 19">
  <img src="https://img.shields.io/badge/Three.js-WebGL-1A1726?style=flat-square&amp;logo=threedotjs&amp;logoColor=white" alt="Three.js / WebGL">
  <img src="https://img.shields.io/badge/TypeScript-Full_stack-1A1726?style=flat-square&amp;logo=typescript&amp;logoColor=3178C6" alt="TypeScript throughout">
  <img src="https://img.shields.io/badge/PostgreSQL-Prisma-1A1726?style=flat-square&amp;logo=postgresql&amp;logoColor=white" alt="PostgreSQL / Prisma">
</p>

---

## The experience

L'ARTIQUE brings an art exhibition and a print shop into one flow. The current exhibition, **Mùa Nắng Hạ** (*Summer Sunshine*), celebrates color, warm light, and the quiet beauty of ordinary moments.

| Explore the space | Find your piece | Build your collection |
| :--- | :--- | :--- |
| A curved Three.js gallery with warm lighting, framed artwork, and smooth camera transitions. | Browse the list view, search the catalog, and choose paper, size, frame, and signature options. | Save favorites, manage your profile, place orders, and revisit your order history. |

### From the collection

<p align="center">
  <img src="./frontend/src/assets/prints/print-10.svg" width="28%" alt="Peach still life in a blue-and-white ceramic bowl">
  &nbsp;
  <img src="./frontend/src/assets/prints/print-11.svg" width="28%" alt="Gouache-style artwork from the local collection, print 11">
  &nbsp;
  <img src="./frontend/src/assets/prints/print-12.svg" width="28%" alt="Gouache-style artwork from the local collection, print 12">
</p>

<p align="center"><sub>Artwork assets included in the repository.</sub></p>

- **Gallery navigation** — scroll or drag to explore; select an artwork to move closer, then open its details. Use Escape or click outside to step back.
- **Shopping** — configurable prints, a shopping bag, and server-side calculation of totals, shipping, and tax.
- **Collector accounts** — JWT authentication, profile editing, saved prints, and order history.
- **Currencies** — VND, USD, and EUR using configured catalog rates.
- **Communication** — newsletter subscriptions and optional transactional email through Resend.

> **Payment status:** VietQR confirmation is a sandbox flow. The confirmation endpoint updates the order in the database; it does not verify a bank transaction.

## Technology

| Layer | Tools |
| :--- | :--- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, Motion, Lucide |
| 3D experience | Three.js, WebGL, custom scene and material modules |
| Backend | Express 4, TypeScript, JWT, Node.js `scrypt` password hashing |
| Persistence | PostgreSQL / Neon, Prisma ORM |
| Deployment configuration | Vercel frontend, Render backend |
| Checks | TypeScript, Node.js test runner via `tsx` |

## Getting started

### 1. Prerequisites

- **Node.js 22.12+ recommended**; Vite 8 requires Node.js 20.19+ or 22.12+.
- **npm** for the root workspace scripts.
- A **PostgreSQL database** for accounts, saved prints, persisted orders, and subscriptions. The templates use Neon connection strings.
- A browser with **WebGL** support for the 3D gallery.

Run the following commands from the repository root unless stated otherwise.

### 2. Install dependencies

```sh
npm install --legacy-peer-deps
```

### 3. Configure the environment

Copy the workspace templates to their local `.env` files. In PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

On macOS / Linux, use `cp` in place of `Copy-Item`. Edit `backend/.env` with your actual connection strings and a random JWT secret. Leave `frontend/.env` set to `VITE_API_URL=/api` for local development.

| Variable | Location | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | Backend | PostgreSQL runtime connection; pooled URL when using Neon |
| `DIRECT_URL` | Backend | Direct PostgreSQL connection for Prisma schema operations |
| `JWT_SECRET` | Backend | Secret for signing authentication tokens |
| `JWT_EXPIRES_IN` | Backend | Token lifetime; defaults to `7d` |
| `PORT` | Backend | API port; defaults to `5000` |
| `CORS_ORIGIN` | Backend | Comma-separated allowed frontend origins |
| `RESEND_API_KEY` | Backend, optional | Enables transactional email; otherwise previews are logged |
| `EMAIL_FROM` | Backend, optional | Sender address for transactional email |
| `VITE_API_URL` | Frontend | `/api` locally; deployed backend URL ending in `/api` in production |

Local `.env` files are ignored by Git. Keep database credentials and JWT secrets in the backend environment.

### 4. Prepare the database

Use an empty development database for the initial setup:

```sh
npm run db:generate --workspace=backend
npm run db:push --workspace=backend
npm run db:seed --workspace=backend
```

These commands generate Prisma Client, synchronize the schema, and seed the print catalog and currencies.

### 5. Start the app

```sh
npm run dev
```

| Service | Local address |
| :--- | :--- |
| Gallery & shop | [localhost:3000](http://localhost:3000) |
| Backend health | [localhost:5000/api/health](http://localhost:5000/api/health) |

Vite proxies `/api` requests to port `5000`. The health response reports database connectivity separately; look for `database: "connected"` when checking the full setup.

<details>
<summary><strong>Just exploring the frontend?</strong></summary>

Run `npm run dev:fe`. The frontend falls back to its bundled catalog if the API cannot be reached. Accounts, saved-print synchronization, and persisted orders need the backend and database. Some artwork textures are loaded from remote URLs, so the complete gallery still needs an internet connection.

</details>

## Development commands

| Command | Action |
| :--- | :--- |
| `npm run dev` | Run both workspaces with labeled logs |
| `npm run dev:fe` / `npm run dev:be` | Run one workspace |
| `npm run build` | Build the frontend, then the backend |
| `npm run build:fe` / `npm run build:be` | Build one workspace |
| `npm run lint` | Run TypeScript checks in both workspaces |
| `npm test` | Run frontend and backend tests |
| `npm run test:fe` / `npm run test:be` | Test one workspace |

`lint` currently performs type checking. Tests cover areas such as gallery math, API URL handling, authentication helpers, CORS, and order calculation.

## Architecture

```text
Browser · React UI + Three.js scene
                 │
                 │ /api · Vite proxy locally
                 ▼
Express routes → controllers → services → Prisma → PostgreSQL
                                   │
                                   └─ Transactional email · Resend (optional)
```

```text
.
├── frontend/src/
│   ├── api/             # Typed API clients
│   ├── components/      # Gallery, print, bag, layout, and modal UI
│   ├── context/         # Authentication, gallery, and shop state
│   ├── hooks/           # Data loading and scene integration
│   ├── scene/           # Three.js scene, materials, and lighting
│   ├── assets/          # Local artwork and gallery model
│   └── utils/           # Gallery math and supporting utilities
├── backend/
│   ├── prisma/          # Database schema and seed script
│   └── src/
│       ├── routes/      # Endpoint registration
│       ├── controllers/ # HTTP request / response handling
│       ├── services/    # Business logic and database access
│       ├── middleware/  # Authentication and error handling
│       └── config/      # Environment and Prisma configuration
├── docs/images/         # README visuals
└── render.yaml          # Backend deployment blueprint
```

The public-facing brand is **L'ARTIQUE**. Some package names, service identifiers, storage keys, and order codes retain the earlier **Zestwell** name.

## API reference

Base path: `/api`. Protected endpoints expect `Authorization: Bearer <token>`.

<details>
<summary><strong>View endpoints</strong></summary>

| Method | Endpoint | Purpose | Authentication |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Service and database status | Public |
| `POST` | `/auth/register` | Create a collector account | Public |
| `POST` | `/auth/login` | Sign in and receive a JWT | Public |
| `GET`, `PATCH` | `/auth/me` | Read or update the profile | Required |
| `POST` | `/auth/saved-prints/sync` | Sync saved prints | Required |
| `POST` | `/auth/saved-prints/:printId/toggle` | Toggle a saved print | Required |
| `GET` | `/prints` | Search, filter, and paginate the catalog | Public |
| `GET` | `/prints/options` | Print options and policies | Public |
| `GET` | `/prints/sheet-config` | Artwork sheet configuration | Public |
| `GET` | `/prints/:id` | Artwork details | Public |
| `GET` | `/currencies` | Configured currencies and rates | Public |
| `POST` | `/orders/calculate` | Calculate bag totals | Public |
| `POST` | `/orders` | Create an order; attach a user if signed in | Optional |
| `GET` | `/orders/my` | Current user's order history | Required |
| `GET` | `/orders/:orderCode` | Look up an order by code | Public |
| `POST` | `/orders/:orderCode/confirm-payment` | Confirm sandbox payment | Public |
| `POST` | `/subscribers` | Subscribe to the newsletter | Public |

Catalog query parameters: `search`, `artist`, `category`, `minPrice`, `maxPrice`, `page`, and `limit`.

See [route definitions](./backend/src/routes) and [controllers](./backend/src/controllers) for request handling. Most endpoints use the shared [response envelope](./backend/src/utils/response.ts); `/health` returns a standalone status object.

</details>

## Deployment

<details>
<summary><strong>Backend · Render + PostgreSQL</strong></summary>

Use the repository's [Render blueprint](./render.yaml), or configure a Node.js web service with:

| Setting | Value |
| :--- | :--- |
| Root directory | `backend` |
| Build command | `npm install --include=dev && npx prisma generate && npm run build` |
| Start command | `npx prisma db push --skip-generate && npm run start` |
| Health check | `/api/health` |

Set `NODE_ENV=production` and provide `DATABASE_URL`, `DIRECT_URL`, and `JWT_SECRET`. Set `CORS_ORIGIN` to the exact frontend origin, such as `https://your-gallery.vercel.app`. Add email variables if needed. The blueprint generates `JWT_SECRET` automatically.

Seed the target database once with `npm run db:seed` from `backend/`, using that database's environment variables. The start command synchronizes the schema with `db push`; this repository does not currently include a migration history.

</details>

<details>
<summary><strong>Frontend · Vercel</strong></summary>

Set the project root to `frontend`, choose the **Vite** preset, and use `npm run build` with output directory `dist`. See [frontend/vercel.json](./frontend/vercel.json) for the included routing and cache configuration.

Set `VITE_API_URL=https://your-backend.onrender.com/api` before building. Allow the resulting Vercel origin in the backend's `CORS_ORIGIN`. Frontend `VITE_` values are bundled into browser code.

</details>

## Credits & usage

**Original design source & credit:** [Motionsites Print Gallery](https://motionsites.ai/?prompt=print-gallery). L'ARTIQUE adapts this gallery design; credit for the original design belongs to its creator(s) on Motionsites.

**Copyright:** The original design and third-party artwork / 3D assets remain the property of their respective copyright holders.

Local artwork lives in [frontend/src/assets/prints](./frontend/src/assets/prints); the gallery model lives in [frontend/src/assets/models](./frontend/src/assets/models). Remote artwork sheet URLs are defined in [frontend/src/data/prints.ts](./frontend/src/data/prints.ts).

**Project purpose:** This is a personal, non-commercial learning project.

**License status:** No repository-wide open-source license (including MIT) is granted. Permissions for third-party materials have not yet been fully verified.

Third-party source code, designs, artwork, and 3D assets remain subject to their respective licenses and terms. This repository does not grant additional rights to those materials. Attribution and public availability are not a substitute for permission to use or redistribute them.

---

<p align="center"><sub>L'ARTIQUE · Art, a little closer.</sub><br><a href="./README.md">Back to top ↑</a></p>
