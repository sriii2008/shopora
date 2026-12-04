# SHOPORA Firestore Security Specification (Phase 0)

## Data Invariants
1. Private shopper collections (`/users/{userId}`, `cart`, `wishlist`, `addresses`, `orders`) are readable ONLY when `request.auth != null && request.auth.uid == userId`.
2. Verification trust is NEVER stored in client-writable Firestore fields; Gmail verification (`email_verified == true` + `@gmail.com`) and phone verification (`phone_number` present) are read solely from the signed Firebase Auth ID token on the trusted backend.
3. Server-owned collections (`/catalog/{productId}`, `/users/{userId}/orders/{orderId}`, `/reviews/{reviewId}`) strictly reject all client writes (`allow write: if false;`), enforcing server-owned INR prices, delivery fees, idempotency, and review eligibility.
4. All client-writable user documents enforce strict key allowlists (`hasAll` + `hasOnly`), type & size bounds, `isValidId()`, `request.time` timestamp validation, and immutable owner/ID fields on update.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/users/{uid}` -> DENIED (`request.auth == null`).
2. Cross-user read of `/users/userB/cart/8901207052804` by `userA` -> DENIED (`uid != userB`).
3. Cross-user list of `/users/userB/addresses` by `userA` -> DENIED (`uid != userB`).
4. Shadow field injection on `/users/userA`: `{ uid: "userA", displayName: "Asha", appearanceMode: "light", emailVerified: true, updatedAt: request.time }` -> DENIED (`hasOnly` rejects ghost key `emailVerified`).
5. Identity spoofing on `/users/userA`: `{ uid: "userB", displayName: "Asha", appearanceMode: "light", updatedAt: request.time }` -> DENIED (`uid != request.auth.uid`).
6. Client-forged order creation on `/users/userA/orders/ord1` -> DENIED (`orders` are server-only writes).
7. Client price tampering on `/catalog/8901207052804` -> DENIED (`catalog` is server-only writes).
8. Client-forged product review on `/reviews/userA_8901207052804` bypassing eligibility -> DENIED (`reviews` are server-only writes).
9. Invalid cart quantity (`quantity: 0` or `quantity: 999` or `quantity: "5"`) on `/users/userA/cart/8901207052804` -> DENIED (`is int && >= 1 && <= 50`).
10. Invalid Indian PIN code (`pinCode: "012345"` or `"12345"` or `"56000A"`) on `/users/userA/addresses/addr1` -> DENIED (`matches('^[1-9][0-9]{5}$')`).
11. Timestamp spoofing (`updatedAt: "2020-01-01T00:00:00Z"`) on `/users/userA/cart/8901207052804` -> DENIED (`updatedAt == request.time`).
12. Path ID poisoning (`/users/userA/addresses/../../admin` or 1.5KB ID string) -> DENIED (`isValidId(addressId)` fails).
