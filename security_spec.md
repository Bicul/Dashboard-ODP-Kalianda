# Security Specification — ODP Biznet RBAC (Admin & Karyawan)

## 1. Data Invariants
1. Every document in `/users/{userId}` must have `uid == userId == request.auth.uid` on creation, verified Google email (`email_verified == true`), and `role` strictly in `['admin', 'karyawan']`.
2. Non-bootstrap users cannot self-assign `role: 'admin'` on creation (`role` must be `'karyawan'` unless email is the verified bootstrap admin `andreridho69@gmail.com`).
3. Karyawan users cannot elevate their own `role` or modify another user's document; only verified Admins can change `role` between `'admin'` and `'karyawan'`.
4. PII (`email`, `displayName`) in `/users/{userId}` is never readable by arbitrary signed-in non-admin users (`get` restricted to owner or Admin; `list` restricted to Admin).
5. `/appConfig/{configId}` can be read (`get`) by verified signed-in Admin/Karyawan, but created/updated/deleted strictly by verified Admin.
6. All string fields enforce explicit `.size()` bounds and ID fields enforce `^[a-zA-Z0-9_\-]+$`. All timestamps must equal `request.time`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/users/{uid}` -> DENIED.
2. Unverified email (`email_verified: false`) attempting bootstrap admin creation with `email: 'andreridho69@gmail.com'` -> DENIED.
3. Regular user creating `/users/{uid}` with `role: 'admin'` -> DENIED.
4. Regular user creating `/users/{otherUid}` (UID spoofing) -> DENIED.
5. Regular user creating `/users/{uid}` with extra shadow field `isSuperUser: true` -> DENIED.
6. Regular user updating `/users/{uid}` to change `role: 'admin'` -> DENIED.
7. Regular user updating `/users/{uid}` to tamper with `createdAt` or `email` -> DENIED.
8. Karyawan reading another user's `/users/{otherUid}` document -> DENIED.
9. Karyawan listing `/users` collection -> DENIED.
10. Karyawan writing `/appConfig/sync` -> DENIED.
11. Admin injecting 2KB string into `displayName` or `dataSourceUrl` -> DENIED.
12. Invalid document ID containing special characters (`user@evil.com`) -> DENIED.
