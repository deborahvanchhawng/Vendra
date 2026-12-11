# Vendra — AutoCommerce (AI Inventory & DM Automation)

> **Your Business. Your Inventory. Your AI Assistant.**

Vendra (AutoCommerce) is a full-stack AI inventory management, social DM sales automation, order fulfillment, daily restocking tracker, and business analytics platform built for local businesses such as thrift shops, boutiques, cafes, and clothing stores.

It unifies customer conversations, live stock reservations, manager order approvals, packing-staff workflows, and wholesale restock expenditure tracking into a single multi-tenant workspace—with zero-config local fallbacks so you can run the entire stack out of the box.

---

## Table of Contents

- [Key Features](#key-features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [Demo Credentials & Auto-Seeding](#demo-credentials--auto-seeding)
- [API Overview](#api-overview)
- [Testing](#testing)

---

## Key Features

### 1. AI DM Sales Assistant (`ai-integration/`)
- **Multi-Channel DM Handling:** Simulates and ingests customer messages across Instagram DMs, Facebook Messenger, and Web DM Simulator (`instagram`, `facebook`, `web_sim`), plus Meta webhook verification/ingestion (`/api/webhooks/meta`).
- **Dual-Engine Design (Gemini + Deterministic Fallback):** Uses Google Gemini (`@google/genai`, default `gemini-2.5-flash`) with function-calling tools (`check_inventory`, `request_order_creation`) when `GEMINI_API_KEY` is configured. Automatically falls back to a deterministic, DB-backed NLP sales engine (`deterministicEngine.js`) if the API key is omitted or unavailable.
- **Strict Inventory Grounding:** Every AI response includes an `inventoryTrace` sourced live from the backend catalog (prices, colours, sizes, and available stock).
- **Conversational Order Collection & Human Takeover:** Collects variant details, quantity, customer name, phone, delivery address, delivery option, and payment method to create a `Pending` order. Managers can pause AI (`aiPaused`) and send manual replies at any time.

### 2. Atomic Inventory & Order Lifecycle (`backend/`)
- **Live Stock Accounting:** Tracks `totalStock`, `reservedStock`, `availableStock` (`totalStock - reservedStock`), `soldStock`, and automatically computes availability (`In Stock`, `Low Stock`, `Out of Stock`) against each product's `lowStockThreshold`.
- **Safe Reservation & Confirmation Flow:**
  1. **Order Created (`Pending`):** Atomically verifies and reserves `availableStock` (`reservedStock` increases, `availableStock` decreases).
  2. **Manager Confirms (`Confirmed`):** Deducts `totalStock` and `reservedStock`, increments `soldStock`, and prepares fulfillment.
  3. **Order Cancelled / Payment Failed:** Releases reserved stock back to `availableStock` without double-releasing.
- **Image Uploads:** Uploads product images to Cloudinary when `CLOUDINARY_*` credentials are provided, or falls back to local disk storage served at `/uploads`.

### 3. Role-Based Access & Packing Fulfillment (`frontend/` + `backend/`)
- **Manager (`role: 'manager'`):** Full access to Overview KPIs, Inventory CRUD, AI DM Assistant, Order confirmation/status/payment management, Packing Task assignment, Daily Shopping Tracker, Analytics, and Store/Team Settings.
- **Employee / Packing Staff (`role: 'employee'`):** Dedicated fulfillment view (`/dashboard/tasks`) to view assigned or unassigned packing tasks, claim unassigned tasks, check off collected items line-by-line, and mark orders `Packed` or `Ready for Dispatch`. Also has read access to Inventory and Account Settings.

### 4. Daily Shopping & Restocking Tracker
- Log wholesale/market restocking trips (`ShoppingRecord`) with supplier name, purchase date, item quantities, and unit purchase costs.
- Sync purchased items directly into live `Product` stock (`syncImmediately` or via `POST /api/shopping/:id/sync`), updating `totalStock` and expenditure metrics automatically.

### 5. Business Overview & Analytics
- **Overview Dashboard:** Product and stock totals, pending/completed orders, total revenue, 7-day sales chart, order status breakdown, low/out-of-stock alerts, and live `ActivityLog` feed.
- **Analytics Page:** 14-day daily, 4-week weekly, and 6-month monthly revenue vs. restock expenditure comparisons built from live `Order` and `ShoppingRecord` data.

---

## Architecture

Vendra is split into three decoupled services:

```text
+---------------------------+        HTTP /api/* & /uploads        +-------------------------------+
|  Frontend (Vite + React)  | -----------------------------------> |   Backend API (Express.js)    |
|  http://localhost:5173    |                                      |   http://localhost:5000       |
+---------------------------+                                      +-------------------------------+
                                                                      |             ^            |
                                                  POST /respond       |             | Tools API  | Mongoose
                                             (AI_SERVICE_URL set)     v             | (x-internal- |
                                                                   +-------------------+  secret)v
                                                                   | AI Microservice   |   +-----------+
                                                                   | (ai-integration)  |   |  MongoDB  |
                                                                   | localhost:5001    |   | (or in-mem|
                                                                   +-------------------+   |  fallback)|
                                                                           |               +-----------+
                                                                           v
                                                                   Google Gemini API
                                                                   (or deterministic fallback)
```

### Architectural Boundary
The `ai-integration` service **never writes to or reads from MongoDB directly**. All inventory lookups and order creation requests go strictly through authenticated backend internal endpoints (`/api/internal/inventory/search` and `/api/internal/orders`) protected by `x-internal-secret`. If `AI_SERVICE_URL` is unset or unreachable, the backend transparently invokes the local `ai-integration/src/agent.js` module with injected backend tool callbacks.

---

## Tech Stack

- **Frontend (`frontend/`):** React 18, React Router DOM 7, Vite 6, Tailwind CSS 3, Recharts, Lucide React, Axios
- **Backend (`backend/`):** Node.js (ESM), Express 4, Mongoose 8, MongoDB (`mongodb-memory-server` fallback), JWT (`jsonwebtoken`), `bcryptjs`, Multer, Cloudinary
- **AI Microservice (`ai-integration/`):** Node.js (ESM), Express 4, Google Gen AI SDK (`@google/genai`), custom deterministic sales engine
- **Tooling & Testing:** `concurrently` (root runner), Node.js built-in test runner (`node --test`) + `supertest`

---

## Project Structure

```text
Vendra/
├── .env.example                        # Shared environment configuration template
├── package.json                        # Root scripts to run/build/test all services
├── ai-integration/                     # Standalone AI DM sales assistant microservice (:5001)
│   ├── src/
│   │   ├── agent.js                    # Entry point: Gemini with automatic deterministic fallback
│   │   ├── deterministicEngine.js      # Rule-based DB-backed sales & draft-order engine
│   │   ├── geminiEngine.js             # @google/genai function-calling integration
│   │   ├── prompts.js                  # System prompts & inventory trace builders
│   │   └── server.js                   # Express server (/health, /respond)
│   └── tests/agent.test.js             # Unit tests for AI agent behavior
├── backend/                            # Core REST API & business logic (:5000)
│   ├── src/
│   │   ├── app.js                      # Express app & route mounting
│   │   ├── server.js                   # DB connection, demo seeding, HTTP listener
│   │   ├── config/                     # env.js & db.js (external MongoDB or memory-server)
│   │   ├── middleware/                 # JWT auth/RBAC, Multer upload, error handler
│   │   ├── models/                     # Business, User, Product, Order, PackingTask,
│   │   │                               # Conversation, ShoppingRecord, ActivityLog
│   │   ├── routes/                     # REST endpoints & webhooks
│   │   └── services/                   # aiAgentService, inventoryService, orderService,
│   │                                   # cloudinaryService, seedService
│   └── tests/api.test.js               # Integration tests using supertest
└── frontend/                           # React SPA (:5173)
    ├── vite.config.js                  # Proxies /api and /uploads to http://localhost:5000
    └── src/
        ├── api/client.js               # Axios API client
        ├── context/                    # AuthContext & ToastContext
        ├── components/                 # DashboardLayout, Modal, StatCard, StatusBadge
        └── pages/
            ├── LandingPage.jsx
            ├── auth/                   # Login, Register, ForgotPassword
            └── dashboard/              # Overview, Inventory, AiAssistant, Orders,
                                        # EmployeeTasks, ShoppingTracker, Analytics, Settings
```

---

## Getting Started

### Prerequisites
- **Node.js** 18+ (for native `fetch`, `node --watch`, and `node --test`)
- **npm** 9+
- *Optional:* MongoDB connection string (falls back automatically to `mongodb-memory-server`)
- *Optional:* Google Gemini API key (falls back automatically to the deterministic engine)
- *Optional:* Cloudinary credentials (falls back automatically to local `backend/uploads/`)

### 1. Install Dependencies
Install packages for the root runner and all three services:

```bash
npm install
npm --prefix backend install
npm --prefix ai-integration install
npm --prefix frontend install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` in the repository root:

```bash
cp .env.example .env
```
*(On Windows PowerShell: `Copy-Item .env.example .env`)*

All optional keys can be left blank for local development.

### 3. Run the Development Stack
Start the Backend (`:5000`), AI Integration Service (`:5001`), and Frontend (`:5173`) concurrently:

```bash
npm run dev
```

Open **http://localhost:5173** in your browser. On first boot with an empty database, the backend automatically seeds the demo store (**Velvet & Vine Boutique**), sample catalog items, conversations, orders, packing tasks, and restocking records.

---

## Environment Variables

| Variable | Default | Required | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | `5000` | No | Backend Express server port |
| `NODE_ENV` | `development` | No | Runtime environment |
| `AI_PORT` | `5001` | No | AI Integration microservice port |
| `AI_SERVICE_URL` | `http://localhost:5001` (in `.env.example`) | No | URL used by backend to call AI microservice; falls back to in-process module if unset/unreachable |
| `BACKEND_URL` | `http://localhost:5000` | No | Backend URL used by `ai-integration` for internal tool calls |
| `AI_INTERNAL_SECRET` | `vendra_internal_bridge_secret` | No | Shared secret header (`x-internal-secret`) for `/api/internal/*` |
| `MONGODB_URI` | *(empty)* | No | External MongoDB URI; uses `mongodb-memory-server` automatically when empty |
| `JWT_SECRET` | dev fallback key | Yes (prod) | Secret used to sign/verify JWT auth tokens |
| `JWT_EXPIRES_IN` | `7d` | No | JWT token lifetime |
| `GEMINI_API_KEY` | *(empty)* | No | Google Gemini API key; deterministic engine runs automatically if empty |
| `GEMINI_MODEL` | `gemini-2.5-flash` | No | Gemini model passed to `@google/genai` |
| `CLOUDINARY_CLOUD_NAME` | *(empty)* | No | Cloudinary cloud name for product image uploads |
| `CLOUDINARY_API_KEY` | *(empty)* | No | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | *(empty)* | No | Cloudinary API secret |
| `RAZORPAY_KEY_ID` | *(empty)* | No | Razorpay key ID (future/webhook verification support) |
| `RAZORPAY_KEY_SECRET` | *(empty)* | No | Razorpay key secret for HMAC webhook signature verification |
| `RAZORPAY_WEBHOOK_SECRET` | *(empty)* | No | Razorpay webhook secret |
| `META_WEBHOOK_VERIFY_TOKEN` | `vendra_meta_verify_token` | No | Verification token for Meta `GET /api/webhooks/meta` handshake |
| `META_APP_SECRET` | *(empty)* | Prod | Verifies the `X-Hub-Signature-256` header on `POST /api/webhooks/meta`. Unsigned calls are rejected in production. |
| `CORS_ORIGIN` | *(empty)* | No | Comma-separated browser origins. Empty allows all origins (local dev only). |

---

## Available Scripts

### Root (`package.json`)
- `npm run dev` — Starts Backend (`:5000`), AI Integration (`:5001`), and Frontend (`:5173`) concurrently with labeled logs.
- `npm start` — Starts Backend and AI Integration in production mode (`node src/server.js`).
- `npm run build` — Builds the production Vite bundle in `frontend/dist/`.
- `npm test` — Runs unit and API integration tests across `ai-integration/` and `backend/`.

### Per-Service Scripts
- **Backend:** `npm --prefix backend run dev` | `start` | `test`
- **AI Service:** `npm --prefix ai-integration run dev` | `start` | `test`
- **Frontend:** `npm --prefix frontend run dev` | `build` | `preview`

---

## Demo Credentials & Auto-Seeding

When the database has no users, `seedDemoBusinessIfEmpty()` creates **Velvet & Vine Boutique** (`INR`, Bandra West, Mumbai) with two ready-to-use accounts:

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Manager** | Aria Deshmukh | `owner@vendra.shop` | `password123` |
| **Employee (Packing Staff)** | Riya (Packing Staff) | `staff@vendra.shop` | `password123` |

You can also register a brand-new business at `/register` (with an option to seed sample catalog data for that new store).

---

## API Overview

### Backend REST API (`http://localhost:5000`)

| Prefix | Auth / Role | Key Endpoints |
| :--- | :--- | :--- |
| `/api/health` | Public | `GET /` — Service health check |
| `/api/auth` | Public / JWT | `POST /register`, `POST /login`, `POST /forgot-password`, `POST /reset-password`, `GET /me` |
| `/api/dashboard` | Authenticated | `GET /overview` — Store KPIs, 7-day sales chart, order status counts, alerts, activity logs |
| `/api/products` | Auth (writes: Manager) | `GET /`, `POST /upload`, `POST /`, `PUT /:id`, `DELETE /:id` |
| `/api/conversations` | Manager | `GET /`, `POST /`, `POST /:id/customer-message`, `POST /:id/manager-message`, `PATCH /:id` |
| `/api/orders` | Auth (writes: Manager) | `GET /`, `POST /`, `POST /:id/confirm`, `POST /:id/cancel`, `PATCH /:id/status`, `PATCH /:id/payment`, `POST /:id/assign-task` |
| `/api/tasks` | Authenticated | `GET /`, `PATCH /:id` (claim task, toggle checklist items, mark packed / ready for dispatch) |
| `/api/shopping` | Manager | `GET /`, `POST /`, `POST /:id/sync` |
| `/api/analytics` | Manager | `GET /` — Daily (14d), weekly (4w), monthly (6m) revenue vs. expenditure |
| `/api/settings` | Auth (store/team: Manager) | `GET /`, `PUT /business`, `POST /team`, `PATCH /team/:id`, `PUT /account` |
| `/api/webhooks` | Webhook | `GET /meta`, `POST /meta`, `POST /razorpay` |
| `/api/internal` | `x-internal-secret` | `POST /inventory/search`, `POST /orders` |

### AI Integration Microservice (`http://localhost:5001`)
- `GET /health` — Reports service status and whether `GEMINI_API_KEY` is configured.
- `POST /respond` — Accepts `{ business, conversation, customerText }` and returns `{ replyText, inventoryTrace, actionTaken, conversationPatch, createdOrder }`.

---

## Testing

Run the full automated test suite (AI agent tests + Express/Mongoose API tests via `supertest`):

```bash
npm test
```

Individual suites can also be run directly:

```bash
npm --prefix ai-integration test
npm --prefix backend test
```
