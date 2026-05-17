# Skyline Records Book — Build Plan

A role-based shop management app (barbing saloon + extensible services) with offline-first auth, commission tracking, and transaction records.

## Roles & seed admin

- **Admin (high)** — full control: create users, manage services/tools/styles, see all accounts, set commission rules, log purchases.
- **Management (lower admin)** — view shop totals + staff commissions, add purchased tools, mark tools finished, add work records.
- **Staff (worker)** — view own commission + own transactions, add work records.

Seeded admin on first run: email `nasir@skyline.local`, password `09032125761`, display name "Nasir Shehu Hicut". (Email login chosen by user; admin can change later.)

## Onboarding flow

1. **First-launch only** 3 intro slides (stored in `localStorage` flag):
   - Slide 1: your picture + shop picture (placeholders, swappable from admin)
   - Slide 2: app features
   - Slide 3: who can access (3 roles explained)
2. **Auth screen** — shop logo top-center, email + password, sign in.
3. **Loading screen** 2–3 s (measured by a tiny network probe to vary speed).
4. **Dashboard**.

## Offline-first auth (chosen: full offline login)

- On successful online login we store: user id, email, display name, role, and a **bcrypt hash of the password** in `localStorage` (encrypted with a per-device key derived from the email).
- Offline sign-in compares entered password against the local hash.
- All data mutations (records, tools, etc.) are queued in IndexedDB when offline and flushed to Lovable Cloud when the browser regains connectivity.
- Sync indicator in header (online / syncing / offline-with-N-pending).

Security note will be shown to admin: cached hashes mean a stolen device gives an offline-only attack surface.

## Dashboard

- "Welcome, {staff name}" header.
- Total commission accumulated (all-time), with **Today** and **Yesterday** tiles.
- **Shop services** strip — icon + name (Barbing Saloon by default; admin can add). Clicking a service opens the service screen.
- **Recent transactions** list (most recent 10 paid work records the user can see per role).

## Service screen

`[Service name]` → two actions: **Add record** / **View your recent records**.

### Add record (slide-up modal)

- Service name (prefilled)
- Staff name (prefilled with current user; admin/management can switch)
- Customer type: child / juvenile / adult
- Price charged with role-based minimum (child ≥100, juvenile ≥200, adult ≥300)
- Payment status: Paid or Pending (single-select)
  - If Pending → customer remark (for tracking)
  - If Paid → method: Transfer or Cash
- Style picker (fetched from DB, cached locally, refreshed when online)
- Tools used (multi-select, fetched the same way)
- Submit → success toast → routed to records page

### View recent records

- List of records submitted via current user's account
- Filter by date range + search; grouped by day with totals

## Commission engine

Per record: `commission = floor((price / 3) / 100) * 100` (so 88→0, 99→0, 288→200, 900→300). Admin can later change the divisor and rounding step from a settings screen.

## Admin screens

- Users (create staff / management, reset password, deactivate)
- Services (CRUD + icon picker)
- Styles (CRUD, price hints)
- Tools (CRUD, current stock, mark finished, purchase log with cost)
- Shop accounts: total shop revenue, total commissions paid, net to shop
- Tools statistics: per-tool usage count, per-tool revenue, "how long each tool lasts" (uses span between purchase and finished date)
- Commission settings (divisor + rounding step)

## Management screens

- Shop total account (read-only)
- Staff commission + accounts (read-only)
- Add purchased tools / indicate tool finished
- Add work records

## Staff screens

- My commission (today / yesterday / week / month / all-time)
- My transactions (with filter + search)

## Technical structure

```text
src/
  pages/
    Intro.tsx               (3 slides, first-launch gate)
    Auth.tsx                (login)
    Loading.tsx
    Dashboard.tsx
    ServiceView.tsx
    AddRecord.tsx           (slide-up)
    RecentRecords.tsx
    admin/Users.tsx, Services.tsx, Styles.tsx, Tools.tsx,
          ShopAccount.tsx, ToolsStats.tsx, CommissionSettings.tsx
    management/...
    staff/MyCommission.tsx, MyTransactions.tsx
  lib/
    offline/db.ts           (IndexedDB via idb)
    offline/sync.ts         (queue + replay)
    offline/auth-cache.ts   (cached creds + bcrypt verify)
    commission.ts
    supabase.ts
  hooks/
    useAuth.ts, useOnline.ts, useRole.ts
```

### Database (Lovable Cloud)

- `profiles` (id ↔ auth.users, display_name, active)
- `user_roles` (user_id, role enum: admin/management/staff) — separate table per security rules
- `services` (id, name, icon, active)
- `styles` (id, name, default_price)
- `tools` (id, name, status: in_use/finished, purchased_at, finished_at, cost)
- `tool_purchases` (tool_id, qty, unit_cost, purchased_at, recorded_by)
- `records` (id, service_id, staff_id, customer_type, price, paid, payment_method, pending_remark, style_id, created_at, commission, client_uuid for idempotent sync)
- `record_tools` (record_id, tool_id)
- `settings` (key, value) — commission divisor + step

RLS: staff sees own records only; management sees all reads + insert; admin full. `has_role()` security-definer function used in policies.

## Build order (single pass)

1. Enable Lovable Cloud, create schema + RLS + `has_role()` + seed admin.
2. Auth + offline auth cache + loading screen + intro slides gate.
3. Dashboard shell + role-based routing.
4. Services / styles / tools admin CRUD (so dashboard has data).
5. Add record + commission engine + recent records.
6. Admin shop accounts, tool stats, commission settings.
7. Management screens.
8. Staff screens.
9. Offline mutation queue + sync.

This will produce a large diff. After the build I'll verify the auth flow and one end-to-end "add record" path in preview before handing back.
