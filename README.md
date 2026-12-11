# Vendra — AutoCommerce (AI Inventory & DM Automation)

> **Your Business. Your Inventory. Your AI Assistant.**

Vendra (AutoCommerce) is a full-stack AI inventory management, DM sales automation, order fulfillment, daily restocking tracker, and analytics platform built for local businesses (thrift shops, cafes, boutiques, and clothing stores).

## Project Structure

- `frontend/` — React.js, Vite, Tailwind CSS, Recharts, Lucide React, Axios
- `backend/` — Node.js, Express.js, Mongoose/MongoDB, JWT + bcryptjs, atomic inventory & order APIs
- `ai-integration/` — Standalone Google Gemini (`@google/genai`) + deterministic DM sales assistant microservice (never writes to MongoDB directly; communicates strictly through backend tool APIs)

## Quick Start

1. Copy `.env.example` to `.env` and fill in optional keys (`MONGODB_URI`, `GEMINI_API_KEY`, `CLOUDINARY_*`).
2. Start Backend (`:5000`), AI Integration (`:5001`), and Frontend (`:5173`) together:
   ```bash
   npm run dev
   ```
3. Run tests across `ai-integration/` and `backend/`:
   ```bash
   npm test
   ```
4. Build the frontend production bundle:
   ```bash
   npm run build
   ```

## Demo Credentials (Auto-seeded on first start)

- **Manager:** `owner@vendra.shop` / `password123`
- **Employee (Packing Staff):** `staff@vendra.shop` / `password123`
