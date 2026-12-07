# Security closure

- [x] Inspect live guard execution context and account cleanup.
- [x] Verify nominated ordinary account cannot open admin pages.
- [x] Fix and regression-test delayed identity responses and cart switch frames.
- [x] Repair and live-test AI authentication for guests and signed-in users.
- [x] Verify legitimate seller edits with disposable records only.
- [x] Live protected-column mutation tests on disposable test accounts.
- [x] Two-account same-device live test (cart, saved items, messages, logout).
- [x] Record actual checks and remaining blockers.

# Phase 02 — Listing & Publishing Engine V2

- [x] Connect admin single/bulk approvals to atomic publishing.
- [x] Route trader additions and content edits through the shared moderated form.
- [x] Verify draft recovery, validation, image ordering/retry, and state visibility.
- [x] Run focused tests and desktop/mobile listing-flow checks.
- [x] Record verified results and blockers.

# Phase 03 — Messaging & Offers V2

- [x] Close conversation/message/offer ownership and mutation gaps.
- [x] Add reliable paginated messaging, unread previews and retry states.
- [x] Connect conversation offers to secure decisions and idempotent deals.
- [x] Verify rollback-only server rules, focused regressions and simulated mobile/desktop UI flows; record results.
- [ ] Verify persisted two-account messaging and Realtime reconnect end-to-end. Blocker: private test messages cannot be removed through the app, and test-account rules prohibit SQL cleanup; no persistent fixtures were left.
