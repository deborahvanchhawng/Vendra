# Vendra — Advanced Inventory Synchronization Spec

> **What this is:** an upgraded replacement for the original 10-requirement
> inventory-sync prompt. It is *adapted to this repository* (real file paths,
> real current behaviour, real verified gaps) and written as an **agent
> execution brief** rather than a wishlist, so OxCode can act on it directly.
>
> **How to use it:** paste the whole file as the prompt, or reference it —
> *"implement `docs/INVENTORY_SYNC_SPEC.md`, sections 3.1 → 3.4 only."*

---

## 0. Agent operating instructions

These are part of the requirement, not preamble.

1. **Read before writing.** Open `backend/src/services/inventoryService.js`,
   `backend/src/models/Product.js`, `backend/src/models/Order.js`,
   `backend/src/routes/orders.js` and `backend/tests/api.test.js` before
   changing anything. Section 1 lists what already works — **do not rebuild it.**
2. **Test-first.** For every requirement, write the failing test in
   `backend/tests/` *before* the implementation. A requirement is only "done"
   when a test that failed now passes.
3. **Never weaken a test to get green.** If an existing assertion looks wrong,
   say so explicitly and explain why; do not edit it to match broken behaviour.
4. **Pin the AI engine in tests.** `GEMINI_API_KEY` may be set in the
   environment, which makes `ai-integration` tests non-deterministic. Pass
   `geminiApiKey: ''` in AI tests, or the Definition of Done is unverifiable.
5. **Preserve the layering.** Business logic belongs in
   `services/inventoryService.js`. Routes stay thin. Errors are `AppError`
   from `middleware/errorHandler.js`. Every query is scoped by `businessId`.
6. **Smallest correct change.** Do not reformat, rename, or refactor files you
   were not asked to touch.
7. **Report honestly.** End with what you changed, what you ran, and what is
   still unverified. Never claim a pass you did not see in output.

---

## 1. Current state — already implemented (do not rebuild)

| Capability | Where | Status |
|---|---|---|
| 4 stock fields (`totalStock`, `reservedStock`, `availableStock`, `soldStock`) | `models/Product.js:24-27` | ✅ exists |
| `availableStock = totalStock − reservedStock` | `models/Product.js:48` | ✅ exists |
| Availability enum In/Low/Out vs `lowStockThreshold` | `models/Product.js:3-7` | ✅ exists |
| Atomic reserve with oversell guard (`availableStock: { $gte: qty }` + `$inc`) | `inventoryService.js:67-78` | ✅ exists |
| Compensating rollback on partial batch reserve | `inventoryService.js:95-108` | ✅ exists |
| Duplicate `productId` merging within one order | `inventoryService.js:52-60` | ✅ exists |
| Confirm deducts and sets `stockDeducted` once | `inventoryService.js:141-195` | ⚠️ partially |
| Cancel releases and sets `stockReleased` once | `inventoryService.js:236-318` | ⚠️ partially |
| Failed-payment rule (`auto_cancel` vs hold) | `inventoryService.js:323-346` | ✅ exists |
| Restock sync guarded by `inventorySynced` | `inventoryService.js:351-362` | ✅ exists |
| Low/Out-of-Stock ActivityLog alerts | `inventoryService.js:23-37` | ⚠️ noisy |
| Concurrent-oversell integration test | `tests/api.test.js` test 3 | ✅ exists |

**Consequence:** requirements 1, 2, 3, 4, 6, 8, 10 of the original prompt are
largely satisfied. Restating them is wasted effort. Sections 3.x below are the
*actual* delta.

---

## 2. Verified gaps

Each was confirmed by reading the code, not assumed.

| # | Gap | Evidence |
|---|---|---|
| G1 | **No immutable ledger.** Stock is mutable counters with no movement history, so "why is available 7?" is unanswerable and drift is undetectable. | No `StockLedger`/`InventoryMovement` model exists in `models/`. |
| G2 | **No variant-level stock.** `colours: [String]` and `sizes: [String]` are labels on a single pooled counter, so you can oversell Size M while total stock looks healthy. | `models/Product.js:34-35` + one `totalStock`. |
| G3 | **No transactions.** Every multi-item path is a `for` loop of independent writes. | Zero `startSession` / `withTransaction` matches in `backend/src`. |
| G4 | **Confirm is not atomic and can wedge.** The order flips to `Confirmed` + `stockDeducted: true` *before* items are deducted; if an item write fails, stock is half-deducted and re-confirm is blocked by the guard at `inventoryService.js:166`. | `inventoryService.js:142-195`. |
| G5 | **Expiry is dead code.** `expiresAt` is defined and never read; nothing ever releases an expired reservation. | Only match is `models/Order.js:73`. |
| G6 | **No idempotency.** A retried order create (AI timeout, network retry) reserves twice. | No idempotency key on `POST /api/orders`. |
| G7 | **No real-time propagation.** Requirement 7 is satisfied only by page refetch; the AI re-queries per turn. | No SSE/WebSocket/event bus. |
| G8 | **Alert spam.** The ActivityLog write sits *outside* the "value changed" guard, so every write on a low-stock product logs another alert. | `inventoryService.js:23-37` vs the guard at `:14`. |
| G9 | **Silent corruption masking.** `reservedStock > totalStock` is silently clamped instead of raising, hiding invariant violations. | `models/Product.js:45-47`. |
| G10 | **Untested races.** Only reserve-vs-reserve is tested; confirm-vs-cancel, double-confirm, and expiry-vs-confirm are not. | `tests/api.test.js`. |

---

## 3. Advanced requirements

### 3.1 Immutable stock ledger (foundation — do this first)

Create `models/StockLedger.js`. Append-only. Never updated, never deleted.

```
businessId, productId, variantKey (default ''), reason, refType, refId,
actorId, actorRole,
deltaTotal, deltaReserved, deltaSold,
balanceAfter { total, reserved, available, sold },
note, createdAt
```

`reason` enum: `order_reserve`, `order_confirm`, `order_cancel`,
`order_expire`, `restock_sync`, `manual_adjust`, `return`.

Rules:
- **Every** stock mutation writes exactly one ledger entry in the same
  operation as the counter change.
- Expose `GET /api/inventory/:productId/ledger?from=&to=&reason=` (manager only).
- Add `reconcileProduct(businessId, productId)`: replay the ledger from zero and
  return `{ ledgerTotal, storedTotal, drift }`.
- Add `GET /api/inventory/reconcile` returning drift for all products.

*Why it matters:* it turns every other requirement from "trust the counter" into
"provable from history", and it is the prerequisite for G9's real fix.

### 3.2 Variant-level (SKU) inventory

This is the highest-value domain fix for a boutique/thrift store.

- Add `models/ProductVariant.js`: `businessId, productId, sku, colour, size,
  totalStock, reservedStock, availableStock, soldStock, lowStockThreshold`.
- Product-level counters become **derived sums** of their variants, recomputed
  on write. `availableStock` per variant follows the same formula.
- `reserveStockForItems` must resolve `(productId, colour, size)` → variant and
  guard against **that variant's** `availableStock`.
- If an order omits colour/size, reject when the product has >1 variant rather
  than silently picking `variants[0]` (current behaviour at
  `inventoryService.js:118-119`).
- Migration: existing products get a single variant with `sku = ''`,
  `colour = ''`, `size = ''` carrying the current counters, so nothing breaks.
- Update seed data, the AI's `check_inventory` tool output, and
  `inventoryTrace` to report per-variant availability.

### 3.3 Real transactions

- Wrap every multi-item reserve / confirm / cancel in
  `session.withTransaction()`, passing `{ session }` to all writes.
- Configure tests with `MongoMemoryReplSet` (transactions need a replica set).
- The hand-rolled compensating rollback in `reserveStockForItems` becomes
  redundant — keep it only as a defence if a transaction is unavailable.
- **Fix G4:** inside the confirm transaction, deduct all items *then* flip the
  order status, so a mid-loop failure leaves the order Pending and re-confirmable.

### 3.4 Reservation expiry sweeper

- `releaseExpiredReservations(businessId?)`: find `orderStatus: 'Pending'`,
  `expiresAt < now`, `stockReleased: false`; release, set
  `orderStatus: 'Expired'`, write `order_expire` ledger entries + ActivityLog.
- Run on an interval (`setInterval`, ~60s) started in `server.js`, and expose
  `POST /api/inventory/sweep-expired` for manual/demo triggering.
- Make expiry configurable per business (`reservationTtlMinutes`, default 1440).
- Surface remaining time on the manager Orders UI.

### 3.5 Idempotent order creation

- Accept `Idempotency-Key` header on `POST /api/orders`.
- Unique index on `(businessId, idempotencyKey)`; a replay returns the original
  order with `200` instead of reserving again.
- The AI's `request_order_creation` tool must send a key derived from
  `conversationId + draftHash`.

### 3.6 Event-driven availability propagation

Closes original requirement 7 properly.

- Emit an `inventory.changed` event (in-process EventEmitter + a persisted
  `OutboxEvent` so it survives restarts) containing
  `{ businessId, productId, variantKey, availableStock, availability }`.
- `GET /api/stream/inventory` — SSE endpoint (manager-authenticated) that
  streams these to the dashboard.
- Frontend: subscribe in `DashboardLayout`, patch the affected product in
  Inventory/Overview state instead of polling.
- AI service: invalidate its cached catalog on the same event so a reply never
  quotes stale stock.

### 3.7 Alert transitions and reorder intelligence

- Fire Low/Out alerts **only on transition** (`In Stock → Low`,
  `Low → Out`, and back), with a per-product cooldown. Fixes G8.
- Add `reorderPoint` per product derived from 14-day sales velocity; when
  `availableStock <= reorderPoint`, show a **Reorder suggestion** on the manager
  dashboard with a one-click "create shopping record" action that pre-fills
  `ShoppingRecord`.

### 3.8 Reconciliation and self-healing

- Replace the silent clamp at `models/Product.js:45-47` with a thrown
  `AppError` (G9) — corruption must be loud.
- `reconcileAll(businessId)`: replay ledger, compare, and either repair with an
  explicit `manual_adjust` ledger entry or report drift with severity in
  `ActivityLog`. Never repair silently.
- Scheduled nightly + on-demand endpoint.

### 3.9 Concurrency and conservation tests

Add to `backend/tests/inventory.concurrency.test.js`:

1. 50 parallel reserves of 1 unit against `availableStock: 1` → exactly 1
   succeeds, 49 get `409`, final counters consistent.
2. Confirm vs cancel fired concurrently → exactly one wins, no double
   deduction/release.
3. Double-confirm → second rejected `409`, stock unchanged.
4. Expiry sweeper vs confirm race → exactly one outcome, ledger reconciles.
5. Restock sync replay → `409`, stock incremented once.
6. **Conservation property:** for a random sequence of reserve/confirm/cancel/
   expire/restock operations, assert
   `totalStock === reservedStock + availableStock + consumedStock`
   and `ledgerDelta === counterDelta` at every step.
7. Variant test: 2 variants (M:1, L:3); ordering 2×M fails while product total
   shows 4 — proves G2 is closed.

---

## 4. Invariants (must never break)

1. `availableStock = totalStock − reservedStock`, per variant and per product.
2. `reservedStock ≥ 0`, `totalStock ≥ 0`, `soldStock ≥ 0` — enforced in the data
   layer, not only in call sites.
3. An order transitions `Pending → Confirmed → Delivered` **or**
   `Pending/Confirmed → Cancelled/Expired`, never backwards.
4. `stockDeducted`, `stockReserved`, `stockReleased` are one-way flags; a second
   attempt returns `409` and mutates nothing.
5. Every mutation has exactly one ledger entry; sum of ledger deltas equals the
   stored counter.
6. Every query and every write is scoped by `businessId` (multi-tenant
   isolation is not optional).
7. Cancelling a confirmed order restores `totalStock` and decrements
   `soldStock`; cancelling a pending order restores only `availableStock`.
8. Restock sync is applied at most once per `ShoppingRecord`.

---

## 5. Definition of Done

A requirement is complete only when **all** of these hold, verified from real
output:

```bash
# 1. Whole suite green, with the AI engine pinned so it is deterministic
set GEMINI_API_KEY= && npm --prefix Vendra/backend test
npm --prefix Vendra/ai-integration test

# 2. No type/lint regressions
npm --prefix Vendra/frontend run build
```

- [ ] New tests written first and seen failing, then passing.
- [ ] `# pass` == `# tests`, `# fail 0` in both suites.
- [ ] Ledger reconciles to zero drift for every product after the suite.
- [ ] No existing assertion was edited to make it pass.
- [ ] `docs/INVENTORY_SYNC_SPEC.md` requirement IDs cited in the final report,
      each with the command that verified it.

---

## 6. Guardrails

- **Do not** move stock logic out of `services/inventoryService.js`.
- **Do not** let the AI service write to MongoDB — it must keep going through
  `/api/internal/*` with `x-internal-secret`.
- **Do not** drop or rewrite the existing concurrency test (test 3); extend it.
- **Do not** delete `ActivityLog` writes; add transition-dedupe instead.
- **Do not** introduce a second source of truth for stock. Variants + product
  sums must be derived, not independently written.
- **Do not** touch `Vendra/` files unrelated to inventory (auth, AI prompts,
  landing page) unless a change genuinely requires it.

---

## 7. Sequencing and a realistic cut line

Ordered by value ÷ risk:

| Phase | Items | Why this order |
|---|---|---|
| **P0** | 3.1 ledger → 3.9 conservation tests | Ledger makes everything else provable; tests protect the refactor. |
| **P1** | 3.4 expiry sweeper, 3.7 alert transitions, 3.5 idempotency | Small, self-contained, closes verified dead code and a real demo bug. |
| **P2** | 3.3 transactions + G4 confirm fix | Highest correctness value; needs `MongoMemoryReplSet` in tests. |
| **P3** | 3.2 variant inventory | Biggest domain win, biggest blast radius (schema, seed, AI, UI). |
| **P4** | 3.6 SSE, 3.8 self-healing | Polish and resilience. |

**If you have ~4 hours before judging, stop after P1.** P0 + P1 closes the two
gaps most likely to be found live (dead expiry, double-reserve on retry) and
leaves the suite green and provable. Attempting P3 without P0/P1 usually ends
with a broken demo.

**Never start P3 (variants) on demo day.** It touches seed data, the AI tool
contract, and every dashboard view.
