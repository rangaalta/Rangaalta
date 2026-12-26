# Ranga Alta — Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Identity Isolation**: An order document in `/orders/{orderId}` can only be read (`get`/`list`) by its owner (`resource.data.userId == request.auth.uid`) or a verified store administrator (`isAdmin()`).
2. **PII Isolation**: Shipping addresses, phone numbers, and emails never appear in public collections. User profile docs in `/users/{userId}` are restricted to `isOwner(userId) || isAdmin()`.
3. **Strict Ownership on Create**: On creation, `/orders/{orderId}` must satisfy `incoming().userId == request.auth.uid` and `request.auth.token.email_verified == true`.
4. **Initial Status Integrity**: Every new order must start at `status == 'placed'` and `paymentStatus` in `['pending', 'verification_submitted']`.
5. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation; `updatedAt` must equal `request.time` on update; `createdAt` and `userId` and `orderNumber` are immutable after creation.
6. **Master Gate on Subcollections**: Every read/write on `/orders/{orderId}/timeline/{eventId}` validates against the parent `/orders/{orderId}` document using `get()`.
7. **Terminal State Locking**: Once an order reaches `delivered` or `cancelled`, customers cannot mutate it.
8. **Admin Verification**: Bootstrapped admin check strictly enforces `request.auth.token.email == 'daskushan1@gmail.com' && request.auth.token.email_verified == true` OR membership in `/admins/{request.auth.uid}`.
9. **Path Hardening**: All single-document operations enforce `isValidId()` matching `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
10. **Bounded Payloads**: All strings enforce explicit `.size()` ceilings and `items` array is strictly bounded to `1..20` entries.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)

1. **Identity Spoofing on Order Create**: Authenticated as `alice`, creating `/orders/ord_1` with `{ userId: "bob", ... }`.
2. **Unverified Admin Email Spoof**: Authenticated with `email: "daskushan1@gmail.com"` and `email_verified: false`, attempting `list /orders`.
3. **Status Shortcutting on Create**: Creating `/orders/ord_2` with `{ status: "delivered", paymentStatus: "paid", ... }`.
4. **Shadow Field Injection on Create**: Creating `/orders/ord_3` with extra ghost field `{ isAdminOverride: true }`.
5. **Customer Self-Approval on Update**: Owner `alice` updating `/orders/ord_1` with `{ paymentStatus: "paid", status: "dispatched" }`.
6. **Cross-User PII Read**: Authenticated as `bob`, attempting `get /orders/ord_alice`.
7. **Blanket List Scraping**: Authenticated as `alice`, attempting `list /orders` without `where("userId", "==", "alice")`.
8. **Timestamp Forgery**: Creating `/orders/ord_4` with client timestamp `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`.
9. **Resource Poisoning via Oversized ID**: Creating `/orders/<200-char-invalid-id!@#>` or injecting a 5KB `customerName`.
10. **Unbounded Items Array**: Creating `/orders/ord_5` with 50 items (exceeds `items.size() <= 20`).
11. **Mutating Terminal Order**: Customer attempting to reopen or cancel an order whose `status == "delivered"`.
12. **Self-Assigned Admin Role**: Authenticated as `alice`, attempting `set /admins/alice { role: "admin" }`.
