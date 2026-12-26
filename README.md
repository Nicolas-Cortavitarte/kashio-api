# SouCode Catalog API

RESTful backend API for **SouCode Catalog**, a clothing and sneakers retail store in Lima, Peru. Designed with a modular monolith architecture, strict role-based security, PostgreSQL integrity constraints, and atomic transactional workflows for inventory, cash registers, and orders.

![NestJS](https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase_RLS-4169E1?logo=postgresql&logoColor=white)
![Jest](https://img.shields.io/badge/Tests-25_suites_/_113_passed-2EA44F?logo=jest&logoColor=white)

---

## Overview

The API powers both a **public storefront** (catalog browsing, variant lookup, checkout, and order tracking without login) and an **internal backoffice** for `ADMIN` and `SELLER` staff (product/catalog management, Kardex inventory movements, cash register shifts, and order fulfillment).

Built specifically for local Peruvian retail operations, it supports **Yape, Plin, Cash, Bank Transfer, and POS** payment methods, **store pickup and Lima delivery zones**, and exact `Decimal(10, 2)` financial calculations.

---

## Tech Stack

- **Framework:** NestJS 12 (`@nestjs/core`, `@nestjs/platform-express`, `@nestjs/config`)
- **Language:** TypeScript 6
- **Database & ORM:** PostgreSQL (Supabase with **Row Level Security** enabled on all tables) + Prisma ORM 6
- **Authentication & Authorization:** `@nestjs/authentication` (dual `Bearer` + `HttpOnly` cookie providers) & `@nestjs/authorization` (deny-by-default policy guards)
- **Password Hashing:** `argon2` (with dummy-hash timing-attack mitigation)
- **Security & Validation:** `@nestjs/throttler` (global + stricter per-endpoint rate limits), `class-validator`, `class-transformer`
- **API Documentation:** OpenAPI / Swagger (`@nestjs/swagger`) at `/api/docs`
- **Quality & Testing:** Jest, Supertest, `oxlint --type-aware`, Prettier

---

## Architecture & Key Engineering Decisions

- **Modular Monolith in Layers:** Each domain module separates responsibilities into `Controller → Service → Repository → Policy / DTOs`.
- **Dual Authentication (`Bearer` + `HttpOnly` Cookie):**
  - `JwtAuthProvider` (`order: 0`) authenticates `Authorization: Bearer <jwt>` headers for Swagger, Postman, and mobile clients.
  - `CookieAuthProvider` (`order: 1`) authenticates `HttpOnly` cookies for web browsers, with configurable `SameSite` (`lax` locally, `none` + forced `Secure=true` for cross-site HTTPS deployments) and `POST /api/v1/auth/logout`.
- **Strict Data Exposure Protection:**
  - Public endpoints use explicit Prisma `select` projections and dedicated response DTOs so internal fields (`costPrice`, `minStock`, `deletedAt`, `customerPhone`, `confirmedById`, `cashRegisterId`) are never fetched or leaked.
- **Database Integrity & Concurrency Safety:**
  - **Soft deletes with partial unique indexes** (`WHERE deleted_at IS NULL`) for `products.slug`, `product_variants.sku`, and `(product_id, size, color)`.
  - **Single primary image** per product enforced via both `$transaction` and a partial unique index (`WHERE is_primary = true`).
  - **Single open cash register** enforced via `idx_single_open_cash_register` (`WHERE status = 'OPEN'`) and `P2002` conflict handling.
  - **PostgreSQL `CHECK` constraints** preventing negative stock, negative prices/amounts, or zero/negative inventory movement quantities.
  - **Atomic `SELECT ... FOR UPDATE` row locking** on manual stock movements, cash register closing, and order confirm/deliver/cancel transitions (locking order variants in sorted UUID order to prevent deadlocks).
- **Server-Side Pricing & Anti-Tampering:**
  - Public `POST /api/v1/orders` rejects client-supplied prices, totals, or shipping costs (`whitelist: true`, `forbidNonWhitelisted: true`). Prices and `DEFAULT_DELIVERY_SHIPPING_COST` are calculated server-side using `Prisma.Decimal`.
- **Standardized Error Handling:**
  - Global `PrismaExceptionFilter` translates `P2002` → `409 Conflict`, `P2003` → `400 Bad Request`, `P2025` → `404 Not Found`, and unknown errors → generic `500` without leaking schema internals.

---

## Domain Modules & Main Endpoints

All routes are prefixed with **`/api/v1`**. Interactive OpenAPI documentation is available at **`/api/docs`**.

| Module | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /health` | Public | Service & database health check |
| **Auth** | `POST /auth/login` | Public (5/min) | Authenticate, set `HttpOnly` cookie, and return JWT |
| | `POST /auth/logout` | Public | Clear `HttpOnly` authentication cookie |
| | `GET /auth/me` | Authenticated | Get authenticated user profile |
| **Users** | `/users` | `ADMIN` | Staff user management (`ADMIN` / `SELLER`) |
| **Categories** | `GET /categories` | Public | List product categories |
| | `POST / PATCH / DELETE /categories` | `ADMIN` | Manage categories with automatic slug generation |
| **Products** | `GET /products`, `GET /products/:slug` | Public | Paginated catalog with filters (no `costPrice`) |
| | `GET /products/admin`, `GET /products/admin/:id` | `ADMIN` | Backoffice listing including inactive & `costPrice` |
| | `POST / PATCH / DELETE /products` | `ADMIN` | Create, update, and soft delete products |
| **Product Images** | `GET /products/:productId/images` | Public | Ordered product gallery |
| | `POST / PATCH / DELETE /products/:productId/images` | `ADMIN` | Manage HTTPS image URLs & transactional primary flag |
| **Product Variants** | `GET /products/:productId/variants` | Public | Active variants with computed `effectivePrice` (no `minStock`) |
| | `GET /products/:productId/variants/admin` | `ADMIN` | Variants including internal `minStock` threshold |
| | `POST / PATCH / DELETE /products/:productId/variants` | `ADMIN` | Create (logs `IN` movement if `initialStock > 0`), edit metadata (no direct `stock` edit), soft delete |
| **Inventory** | `GET /inventory/movements` | `ADMIN` / `SELLER` | Paginated Kardex movement history |
| | `GET /inventory/low-stock` | `ADMIN` / `SELLER` | Variants where `stock <= minStock` (uses partial index) |
| | `POST /inventory/movements` | `ADMIN` | Atomic `IN`, `OUT`, or `ADJUSTMENT` with `FOR UPDATE` |
| **Cash Registers** | `GET /cash-registers/current` | `ADMIN` / `SELLER` | Open shift register with live payment breakdown & `expectedCash` |
| | `POST /cash-registers/open`, `POST /cash-registers/:id/close` | `ADMIN` / `SELLER` | Open/close register atomically with difference calculation |
| | `GET /cash-registers`, `GET /cash-registers/:id` | `ADMIN` | Paginated history and audit summary |
| **Orders** | `POST /orders` | Public (10/min) | Checkout creating a `PENDING` order without reserving stock |
| | `GET /orders/track/:orderCode?phone=...` | Public (20/min) | Track order publicly (verifies code + phone, hides staff fields) |
| | `GET /orders`, `GET /orders/:id` | `ADMIN` / `SELLER` | Paginated order management with filters |
| | `POST /orders/:id/confirm` | `ADMIN` / `SELLER` | Atomic confirm: requires open register, deducts stock, logs `OUT` |
| | `POST /orders/:id/deliver` | `ADMIN` / `SELLER` | Transition `CONFIRMED` → `DELIVERED` |
| | `POST /orders/:id/cancel` | `ADMIN` / `SELLER` | Cancel `PENDING`/`CONFIRMED` (restores stock + `IN` if confirmed) |

---

## Getting Started

### 1. Prerequisites
- Node.js 20.19+ (or 22.12+)
- PostgreSQL database (Supabase recommended)

### 2. Install & Configure Environment
```bash
npm install
cp .env.example .env
```

Key environment variables (see [`.env.example`](./.env.example)):

| Variable | Description |
| :--- | :--- |
| `PORT` | HTTP server port (default `3000`) |
| `NODE_ENV` | `development` or `production` (forces `Secure=true` on cookies in production) |
| `DATABASE_URL` | Pooled PostgreSQL connection string (PgBouncer) |
| `DIRECT_URL` | Direct PostgreSQL connection string for Prisma migrations |
| `JWT_SECRET` | Random secret (minimum 32 characters) |
| `JWT_EXPIRES_IN` | Token lifetime (e.g. `1d`) |
| `COOKIE_SAME_SITE` | `lax` for local/same-site; `none` for cross-site HTTPS deployments |
| `CORS_ORIGIN` | Exact frontend origin (e.g. `http://localhost:3000`) |
| `DEFAULT_DELIVERY_SHIPPING_COST` | Server-side default shipping fee in PEN (default `10.00`) |

### 3. Database Migrations & Seed
```bash
npx prisma migrate dev
npx prisma generate
```

### 4. Run the API
```bash
# development (watch mode)
npm run start:dev

# production build & start
npm run build
npm run start:prod
```

Swagger UI will be available at `http://localhost:3000/api/docs`.

---

## Quality Checks & Testing

```bash
# type-aware lint
npm run lint

# unit & integration tests (25 suites / 113 tests)
npm test

# test coverage
npm run test:cov

# e2e tests
npm run test:e2e
```

---

## Project Structure

```text
src/
├── auth/             # Login/logout, JwtAuthProvider, CookieAuthProvider, cookie utils
├── users/            # Staff management & UserPolicy
├── categories/       # Category CRUD & CategoryPolicy
├── products/         # Products, ProductImages, ProductVariants & ProductPolicy
├── inventory/        # Kardex movements, low-stock alerts & atomic FOR UPDATE locking
├── cash-registers/   # Shift open/close, payment summary & expectedCash math
├── orders/           # Public checkout, tracking, confirm/deliver/cancel flows
├── common/           # Shared pagination DTOs, slugify helper & PrismaExceptionFilter
├── health/           # Health check endpoint
├── prisma/           # Global PrismaService module
├── app.module.ts
└── main.ts           # Prefix, CORS, ValidationPipe, PrismaExceptionFilter & Swagger
prisma/
├── schema.prisma
├── migrations/       # SQL migrations with CHECK constraints, partial indexes & RLS
└── seed.ts
```

---

## Roadmap

- Connect Next.js storefront & admin dashboard (using `HttpOnly` cookies with `credentials: 'include'`)
- Delivery zones table with dynamic shipping rates per district in Lima
- File upload integration with Supabase Storage signed URLs for product images
- Optional per-account login throttling / breached-password check for production scale

---

## Author

**Nicolas Cortavitarte** — Full-Stack Developer  
GitHub: [@Nicolas-Cortavitarte](https://github.com/Nicolas-Cortavitarte)
