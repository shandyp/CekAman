# Security Specification — Perisai Keluarga Radar Komunitas

## 1. Data Invariants
1. **Strict Schema Integrity**: Every document in `/scam_reports/{reportId}` must contain strictly the 11 allowed keys (`targetNumber`, `targetType`, `providerName`, `category`, `description`, `confirmCount`, `status`, `reporterDeviceId`, `lastConfirmedByDevice`, `createdAt`, `updatedAt`) with exact types and length bounds (`description` 10–500 chars, `targetNumber` 4–64 chars).
2. **One Confirmation Per Device**: Confirming `"Saya Juga Menerima Ini"` must atomically write `/scam_reports/{reportId}/confirmations/{deviceId}` (which cannot be overwritten or deleted) while incrementing `confirmCount` by strictly `+1`.
3. **Immutable Report Metadata**: Once created, `targetNumber`, `targetType`, `providerName`, `category`, `description`, `reporterDeviceId`, `status`, and `createdAt` can never be mutated.
4. **No PII Storage**: Family safe words, protected member names, and media files stay strictly local on-device and are never stored in Firestore.

## 2. The "Dirty Dozen" Rejected Payloads
1. **Empty targetNumber**: `{ targetNumber: "", ... }` -> Rejected (`size() >= 4`).
2. **Short description (<10 chars)**: `{ description: "penipu", ... }` -> Rejected (`size() >= 10`).
3. **Ghost field injection**: `{ ..., isAdminVerified: true }` -> Rejected (`keys().hasOnly(...)`).
4. **Arbitrary confirmCount on create**: `{ ..., confirmCount: 999 }` -> Rejected (`confirmCount == 1`).
5. **Client-forged timestamp**: `{ ..., createdAt: "2020-01-01T00:00:00Z" }` -> Rejected (`createdAt == request.time`).
6. **Double increment on update**: `{ confirmCount: existing.confirmCount + 5, ... }` -> Rejected (`confirmCount == existing.confirmCount + 1`).
7. **Duplicate device confirmation**: Second batch write with same `deviceId` -> Rejected (`!exists(confirmations/deviceId)`).
8. **Mutating report description on update**: `{ description: "hacked", confirmCount: existing + 1 }` -> Rejected (`affectedKeys().hasOnly(['confirmCount', 'lastConfirmedByDevice', 'updatedAt'])`).
9. **Oversized document ID**: `reportId` > 128 chars or containing invalid symbols -> Rejected (`isValidId(reportId)`).
10. **Invalid modus category**: `{ category: "ArbitraryCategory" }` -> Rejected (`category in [...]`).
11. **Standalone orphan confirmation without parent update**: Writing `confirmations/{deviceId}` for a nonexistent `reportId` -> Rejected (`exists` or `existsAfter` parent check).
12. **Listing confirmations subcollection to scrape device IDs**: `list` on `confirmations` -> Rejected (`allow list: if false`).
