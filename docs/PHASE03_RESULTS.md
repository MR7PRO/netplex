# Phase 03 — Messaging & Offers V2

## Result

**Implementation delivered; live two-party verification incomplete.** Production build checks report `build OK`. Focused automated tests: **30 passed**. The isolated database authorization suite passed with buyer, trader and unrelated-user identities, and all its fixtures were rolled back.

No replacement messaging system, new offer states, payment flow, moderation bypass or unrelated page redesign was introduced.

## Delivered

- Listing context, linked product and existing complaint action remain in the conversation.
- Messages load in 40-row cursor pages with deterministic timestamp/ID ordering, overlap deduplication and older-history loading.
- Scoped, unique Realtime channels refetch after reconnect, focus and restored connectivity; invalidations are debounced.
- Inbox previews are bounded server-side; unread totals cover the full account, not only the loaded page.
- Outgoing messages show sending/failed/retry states. Retry reuses the same message ID, and successful insert responses populate the cache without depending on a successful subsequent fetch.
- Conversation creation uses a server-authorized, locked get-or-create operation, including general conversations without a listing.
- Relevant buyer/listing offers appear inside their conversation. Only the seller can decide pending offers; repeated identical decisions are idempotent.
- Accepted offers explicitly open or reuse a deal at the negotiated price. Existing listing-page deal creation also respects accepted offers. Direct duplicate deal inserts are rejected.
- Store offers and deal details link to the same contextual conversation. The existing Deals Center and lifecycle transitions remain in place.
- Offer notifications cover manual and automatic decisions and link to the conversation; repeated decisions do not generate repeated notifications.
- Notification unread counts and mark-all operations now cover all account notifications; failed writes do not falsely change the displayed count.
- Mobile composition supports newline entry, dynamic viewport height, collapsed offers on short screens and anchored history scrolling.

## Server verification actually performed

The diagnostic block in `0016_offer_status_invariant_and_phase03_checks.sql` created disposable records inside a subtransaction, switched to the authenticated role with the three disposable account identities, asserted the following, and rolled everything back:

- Listing and general conversations are reused; the seller can open the buyer's existing contextual conversation.
- Senders cannot rewrite messages or forge their own read receipts; recipients can mark incoming messages read but cannot rewrite their content.
- Conversation ownership changes, spoofed senders and oversized messages are refused.
- Buyers cannot force an accepted status on insert or decide their own offers through direct updates or the decision operation.
- Sellers cannot change an offer's price or erase its status; terminal decisions cannot be reversed.
- An unrelated user cannot read the private conversation, messages, offers or deal, or invoke their decision/handoff operations.
- Forty-five incoming messages produce an unread total of 45; reading one reduces it to 44.
- A repeated accepted decision sends one buyer notification with the correct conversation link.
- Repeated accepted-offer handoff returns one deal at **₪900**, not the **₪1,000** listing price; a direct duplicate insert fails.
- Buyer receipt before seller delivery is refused; the existing seller-delivery/buyer-receipt flow still completes the deal.
- Rejected offers cannot open deals; existing automatic acceptance/rejection thresholds still work and notify the buyer.

Read-back checks confirmed zero leftover test sellers, conversations, messages, offers, deals, notifications or trader roles. Three disposable profiles existed during the successful suite; no real user records were changed.

The offer-status check is `NOT VALID` for backward compatibility: it prevents newly written null statuses without silently rewriting historical records.

## Browser verification actually performed

- A real signed-in disposable account opened its live empty inbox successfully.
- Further browser checks used **intercepted conversation/offer responses**, not persisted private records: latest/older message pages, failed send and retry with the same ID, single rendered message, accepted-offer navigation, seller acceptance/rejection controls, global unread total and last-message preview.
- Screens were inspected at **390×844**, **1206×647** and **360×500**. The short mobile screen kept the composer within the viewport and collapsed the offer section. No page errors were observed in these checks.

These browser checks **do not establish real two-account message delivery, read receipts or WebSocket reconnection**. Those remain unverified. The app has no permitted deletion flow for private messaging fixtures, and disposable-account instructions forbid SQL cleanup. Persistent test messages were therefore not created.

## Automated checks

- `messaging.test.ts`: 6 passed (ordering/overlap, stable retry ID, length validation, seller decisions, participant handoff, page bound).
- Existing listing engine, edge authentication, account isolation, cart switching and cart storage tests: 24 passed.
- Messaging files, notification hook and chat button: targeted lint passed.
- Broader touched-file lint still reports two pre-existing `any` errors and one existing hook warning in `ListingDetails.tsx`; unrelated listing rendering was not changed to clear them.
- Automated production build/type checking: latest observed result `build OK`.

## Changed areas

- `src/lib/messaging.ts`, `src/hooks/useMessaging.ts`, `src/hooks/useNotifications.ts`
- `src/pages/Messages.tsx`, `src/pages/MessageThread.tsx`, `src/components/chat/ConversationOffers.tsx`, `src/components/chat/ChatWithSellerButton.tsx`
- Offer integration in `src/pages/ListingDetails.tsx` and `src/pages/seller/MyStore.tsx`
- Deal integration in `src/lib/deals.ts`, `src/pages/DealDetail.tsx`, `src/pages/Deals.tsx`, `src/components/listings/DealActions.tsx`
- `src/test/messaging.test.ts`, `AGENTS.md`, `roadmap.md`
- Forward migrations `0014_messaging_offers_v2.sql`, `0015_messaging_offer_handoff_guards.sql`, `0016_offer_status_invariant_and_phase03_checks.sql` (generated schema types/journal/snapshots accompanied these changes).