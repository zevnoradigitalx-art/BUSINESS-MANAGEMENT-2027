# Security Specification — Business Management

## 1. Data Invariants
1. **Strict Account Isolation**: Every business record (products, stock counts, purchases, expenses, sales, opening/closing values, net profits) belongs to exactly one authenticated, email-verified Google account (`userId == request.auth.uid` and `ownerId == request.auth.uid`).
2. **Master Gate Parent Existence**: Subcollection writes require the parent `/users/{userId}` workspace document to exist.
3. **PII Isolation**: User email and display name live only in `/users/{userId}/private/profile`, readable and writable solely by that `userId`.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be altered after creation; `createdAt == request.time` on create, and `updatedAt == request.time` on update.
5. **Bounded Arrays & Strings**: Every string field has strict `.size()` bounds; `bills` and `purchaseBills` arrays are capped at `<= 50` entries.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read/write**: `auth = null` attempting `get` or `create` on `/users/u1/products/p1`.
2. **Cross-user read**: `uid = "u2"` attempting `get` or `list` on `/users/u1/products`.
3. **Cross-user write**: `uid = "u2"` creating `/users/u1/expenses/e1` with `ownerId: "u2"`.
4. **Owner spoofing**: `uid = "u1"` creating `/users/u1/products/p1` with `ownerId: "u2"`.
5. **Shadow field injection**: `uid = "u1"` creating `/users/u1/products/p1` with extra `isAdmin: true`.
6. **Email unverified access**: `uid = "u1"` with `email_verified: false` creating `/users/u1/sales/s1`.
7. **ID poisoning**: `uid = "u1"` creating `/users/u1/products/` with document ID `"bad id with spaces and $chars!"` or `> 128` chars.
8. **Type poisoning**: `uid = "u1"` updating `/users/u1/expenses/e1` setting `amount: "1000"` (string instead of number).
9. **Negative numeric bypass**: `uid = "u1"` creating `/users/u1/openingStock/o1` with `qty: -5`.
10. **Timestamp spoofing**: `uid = "u1"` creating `/users/u1/sales/s1` with client-supplied past `createdAt`.
11. **Immutable field mutation**: `uid = "u1"` updating `/users/u1/products/p1` and changing `ownerId` or `createdAt`.
12. **Unbounded array / oversized string**: `uid = "u1"` creating `/users/u1/openingValueProducts/ov1` with 51 bills or a 500-char `name`.
