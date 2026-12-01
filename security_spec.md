# KRISHI SENSE AI — Firestore Security Rules Specification

## Access Control Matrix
- **Unauthenticated Users**: Denied all reads and writes across all collections (`default deny`).
- **Authenticated Standard Users (`request.auth.uid == userId`)**:
  - `/users/{userId}`: May read own profile; may create own profile ONLY with `role in ['farmer', 'consumer']` (privilege escalation to `'admin'` is strictly blocked unless `isAdmin()`); may update own profile ONLY if `uid` and `role` remain unchanged.
  - `/users/{userId}/portfolio/{itemId}`: Full CRUD strictly scoped to own `userId`, enforcing `request.resource.data.uid == userId`, positive finite `quantityQuintals`, and strict field allowlist.
  - `/users/{userId}/alerts/{alertId}`: Full CRUD strictly scoped to own `userId`, enforcing `targetPricePerQuintal > 0`, `direction in ['above', 'below']`, and strict field allowlist.
  - `/users/{userId}/scenarios/{scenarioId}`: Full CRUD strictly scoped to own `userId`, enforcing bounded strings and numeric profit fields.
  - `/users/{userId}/conversations/{convId}`: Full CRUD strictly scoped to own `userId`, enforcing bounded strings (`question <= 2000`, `answer <= 12000`) and allowed language codes.
- **Bootstrapped Admin (`request.auth.token.email == 'kishukishorsv123@gmail.com' && request.auth.token.email_verified == true`) or `/admins/{uid}` member**:
  - Read access across `/users/{userId}` and subcollections for governance and support.
  - Read/write access to `/admins/{adminId}`.

## Dirty Dozen Threat Mitigations
1. Self-escalation via `role: 'admin'` on `/users/{uid}` create/update -> Blocked.
2. Cross-tenant reads/writes (`/users/otherUid/...`) -> Blocked.
3. Unauthenticated enumeration of `/users` -> Blocked.
4. Extra unvalidated fields injected into documents -> Blocked via `.keys().hasOnly(...)`.
5. Oversized string payloads (>12KB DoS) -> Blocked via `.size()` caps.
6. Ownership hijacking (`uid` mismatch or mutated on update) -> Blocked.
7. Invalid negative quantities/prices -> Blocked (`> 0`).
8. Unverified email claiming admin email -> Blocked (`email_verified == true`).
