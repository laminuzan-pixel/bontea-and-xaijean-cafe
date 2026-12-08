# Neon Postgres with polling for live updates, not Firestore

The Order board, the Customer's order page and the POS need to reflect order changes without a refresh. We keep Neon Postgres and poll (Order board ~5s, order page ~5s, stopping when the tab is hidden or the Order is Completed) instead of switching to Firestore for its built-in realtime. Admin reporting (sales by hour, top Drinks, cash vs QR transfer, shift totals) is aggregate SQL that Postgres does in one query and Firestore handles poorly and bills per read; a few seconds of delay is invisible for a milk tea queue.

## Consequences

- All live-update code sits behind one client hook, so moving to a push service (Pusher/Ably) later changes only that hook.
- Polling keeps the Neon compute awake during Opening hours (outside them the board waits until opening, even with Orders still open, so it can sleep; a tap or a Staff action refreshes it); check the plan's compute limits before launch.
