# RGB Library — Security Spec (Auth & User Profiles)

## 1. Data Invariants
1. Every `/users/{userId}` document contains PII (`email`) and MUST only be readable (`get`) and writable by `request.auth.uid == userId` (or verified admin). Blanket `list` is forbidden.
2. `role` on `/users/{userId}` MUST be `'reader'` on creation and immutable on client updates (prevents self-assigned privilege escalation).
3. `email` on `/users/{userId}` MUST match `request.auth.token.email`.
4. `uid` and `createdAt` are immutable on all documents; `createdAt` and `updatedAt` MUST equal `request.time`.
5. `/usernames/{username}` guarantees global uniqueness: document ID must match `^[a-z0-9_]{3,24}$`, creation fails if document already exists, updates are denied, and only owner can delete.
6. `/publicProfiles/{userId}` contains ZERO PII (no `email`). Single-doc `get` allowed for signed-in users; `list` is denied.
7. `/userPreferences/{userId}` is strictly owner-only; `list` is denied.
8. Passwords are NEVER stored in Firestore — managed exclusively by Firebase Auth.

## 2. The Dirty Dozen Payloads (All Must Yield PERMISSION_DENIED)
1. **Identity Spoofing on Create**: User A writes `/users/userB` with `uid: "userB"`.
2. **Role Self-Escalation**: User A creates `/users/userA` with `role: "admin"`.
3. **Ghost / Shadow Field Injection**: User A creates `/users/userA` with extra field `isVerified: true`.
4. **Email Spoofing**: User A creates `/users/userA` with `email: "victim@gmail.com"` differing from `request.auth.token.email`.
5. **PII Leak (`get`)**: User B tries `get /users/userA`.
6. **Collection Scraping (`list`)**: User B tries `list /users` or `list /usernames` or `list /publicProfiles`.
7. **Username Hijacking**: User B tries to overwrite existing `/usernames/mahan`.
8. **Username Path Poisoning**: User A tries to create `/usernames/UPPERCASE!BAD` or 500-char ID.
9. **Client Timestamp Tampering**: User A creates `/users/userA` with `createdAt` set to a forged past date.
10. **Immutable Field Modification**: User A updates `/users/userA` changing `uid`, `role`, or `createdAt`.
11. **Value Poisoning on Update**: User A updates `/users/userA` with `dailyGoalMinutes: 99999` or 5KB `bio`.
12. **Unverified Admin Spoof**: Token carries admin email string but `email_verified: false`.

## 3. Verification
Rule logic is linted with `@firebase/eslint-plugin-security-rules` and audited against every invariant above before writing final `firestore.rules` and deploying via `DeployRules`.
