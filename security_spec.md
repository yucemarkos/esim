# YÜCE MARKOS — Security Specification & Dirty Dozen Invariants

## 1. Data Invariants
1. **Self-Assigned Role Escalation Blocked**: A customer creating `/users/{uid}` MUST set `role == 'customer'` and `balanceTry == 0`. Only an Admin can elevate `role` or modify `balanceTry` outside an atomic order debit.
2. **PII Isolation (KVKK)**: Email, phone, and KVKK consent live strictly in `/users/{uid}/private/info`, readable/writable only by the owner (`uid == request.auth.uid`) or Admin.
3. **Payment Approval Integrity**: Customers creating `/payments/{paymentId}` MUST set `status == 'pending'`, `confirmations == 0`, and `userId == request.auth.uid`. Customers cannot approve or reject their own payment or mutate `amountTry`.
4. **Immutable Ledger & Double-Spend Prevention**: `/transactions/{txId}` records are append-only (`allow delete: if false`, `allow update: if false`). Orders and payments enforce unique deterministic `idempotencyKey` document IDs and atomic batch balance checks (`getAfter`).
5. **Verified Email Requirement**: All authenticated writes require `request.auth.token.email_verified == true`.
6. **Admin Bootstrap**: Runtime owner email (`figankerim@gmail.com` with `email_verified == true`) or documents in `/admins/{uid}` have Admin privileges.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Role Escalation on Registration**: `create /users/u1` with `{ role: 'admin', balanceTry: 5000 }`.
2. **Direct Balance Injection**: `update /users/u1` as owner `u1` with `{ balanceTry: 99999 }`.
3. **Self-Approve Bank Payment**: `create /payments/p1` with `{ status: 'approved', amountTry: 1000 }`.
4. **Update Payment Status as Customer**: `update /payments/p1` as `u1` changing `status: 'pending'` -> `'approved'`.
5. **Cross-User PII Read**: `get /users/u2/private/info` signed in as `u1`.
6. **Shadow Field Injection**: `create /payments/p2` including `{ isVerified: true }` extra field not in `hasOnly`.
7. **ID Poisoning (1.5KB ID)**: `create /payments/<200-char-id>` -> blocked by `isValidId()`.
8. **Client Timestamp Spoofing**: `create /orders/o1` with backdated `createdAt` != `request.time`.
9. **Blanket List Scraping**: `list /payments` as customer `u1` without `where('userId', '==', 'u1')`.
10. **Ledger Tampering**: `update` or `delete` on `/transactions/tx1` by any non-admin or even admin.
11. **Supplier Cost Manipulation**: `update /suppliers/s1` as customer `u1` lowering `costTry` to `0.01`.
12. **Unverified Email Spoof**: `create /orders/o2` with `email == 'figankerim@gmail.com'` and `email_verified == false`.
