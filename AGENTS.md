# Architecture rules

- New DB schema/function changes go through drizzle migrations (`drizzle/migrations`); `supabase/migrations` is historical only. — Why: avoid two divergent migration paths.
- Region comparisons in SQL must use `public.region_key()`. — Why: user prefs store slugs, listings store Arabic names.
- Recommendations: scoring lives in the `get_recommendations` RPC; diversity and labels live in `src/lib/recommendations.ts`, not in pages. — Why: keeps the algorithm reusable and out of `Index.tsx`.
- Deal state transitions are enforced by DB triggers; `src/lib/deals.ts` only mirrors them for UI. — Why: never trust client role checks.
- Lazy routes use `lazyWithRetry`. — Why: recover from stale deployment chunks.
- Sensitive account columns (seller verified/trust_score/user_id, profile points/referrals/role) are guarded by BEFORE triggers; only admins or SECURITY DEFINER code may change them. — Why: RLS row checks alone let owners edit their own trust fields.
- `sellers.whatsapp` has no column SELECT grant for anon/authenticated; read it only via `get_seller_whatsapp`. — Why: phone privacy.
- Private pages are wrapped in `ProtectedRoute` in `App.tsx`; AuthContext releases `loading` only after role is fetched and clears query cache/realtime/local private keys on sign-out or account switch. — Why: no flash redirects or cross-account data leaks.
- Column-guard trigger functions must be SECURITY INVOKER; inside SECURITY DEFINER `current_user` is the owner and the guard silently never fires. — Why: proven bypass fixed in migration 0009.
- The inquiry cart is stored per account (`cartStorageKey(userId)`); the guest cart is wiped on sign-out/account switch. — Why: no cart leakage between people sharing a device.
- Identity requests are revision-gated and private routes stay loading during session changes; cart values are hidden until their account key is loaded. — Why: delayed responses and pre-effect renders must not expose an earlier account.
- AI endpoint authentication uses the shared fail-closed bearer verifier with Auth getUser. — Why: pinned edge SDK versions may not implement getClaims; verification errors must never bypass or crash access checks.

- Listing content creation and editing use the shared submission form; only the atomic approve_submission RPC publishes reviewed content. — Why: avoids duplicate upload pipelines and moderation bypasses.
- Listing drafts are account- and edit-target-scoped; field saves flush on page exit and image writes are serialized. — Why: navigation and delayed saves must not lose or resurrect drafts.
- Seller dashboard is available to signed-in submitters, while store operations remain trader/admin-only. — Why: ordinary sellers must recover and manage their own pending submissions.
- Conversation creation, offer decisions and accepted-offer handoff use the shared authorized RPCs; messaging queries are account-scoped and cursor-paginated. — Why: concurrent requests must not duplicate conversations/deals or expose private history.
