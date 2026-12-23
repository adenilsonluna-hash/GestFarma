# Security Specification — FarmaGrupo ERP (Multi-Company Firestore)

## 1. Data Invariants
1. Every document in `companies`, `financialEntries`, `employees`, `suppliers`, `documents`, and `accessProfiles` MUST carry an immutable `ownerId` matching `request.auth.uid` (or validated admin override) to guarantee strict tenant/account isolation.
2. Every `financialEntries`, `employees`, and `documents` record MUST reference an existing `companyId` in `/companies/{companyId}` belonging to the same `ownerId` (relational integrity on create, immutable `companyId` on update).
3. Closed companies (`status == 'encerrada'`) preserve their full historical records; their `status` is terminal for non-admin updates and deletion of companies with historical records is denied (or strictly admin-only).
4. All string fields enforce explicit `.size()` bounds and regex patterns (`CNPJ`, `YYYY-MM-DD`, `UF`, `isValidId`).
5. All arrays (`servedCompanyIds`, `authorizedCompanyIds`) are bounded (`.size() <= 100`) and element-type guarded on index 0 when non-empty.
6. All `createdAt` and `updatedAt` timestamps must match `request.time` on creation/update; `createdAt` and `ownerId` are immutable on update.
7. All writes require verified authentication (`request.auth != null && request.auth.token.email_verified == true`).
8. All `allow list` rules explicitly evaluate `resource.data.ownerId == request.auth.uid` (never delegating filtering to client queries).
9. Adding a new company never grants automatic access to other `accessProfiles`; `authorizedCompanyIds` is explicitly managed.
10. PII (`employees`, `accessProfiles`) is strictly restricted to `ownerId == request.auth.uid || isAdmin()`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated List**: Listing `/companies` without `request.auth`.
2. **Unverified Email Write**: Creating `/companies/c1` with `email_verified: false`.
3. **Cross-Tenant Identity Spoofing**: Creating `/companies/c1` where `ownerId != request.auth.uid`.
4. **Shadow Field Injection**: Creating `/companies/c1` with extra ghost key `isSuperVerified: true`.
5. **ID Poisoning**: Writing `/companies/bad$id..with..1500chars` failing `isValidId()`.
6. **Orphaned Financial Entry**: Creating `/financialEntries/f1` with non-existent `companyId`.
7. **Cross-Tenant Reference**: Creating `/employees/e1` referencing a `companyId` owned by another UID.
8. **Timestamp Forgery**: Creating `/documents/d1` with client-supplied `createdAt != request.time`.
9. **Immutable Field Tampering**: Updating `/companies/c1` attempting to mutate `ownerId` or `createdAt`.
10. **Terminal State Bypass**: Updating a company whose existing `status == 'encerrada'` as non-admin.
11. **Value Poisoning on Update**: Updating `amount` in `/financialEntries/f1` to negative `-500` or a string.
12. **PII Blanket Read**: Reading `/employees/e1` or `/accessProfiles/p1` belonging to another `ownerId`.
