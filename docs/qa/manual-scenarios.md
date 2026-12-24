# Manual QA — real tablets and a phone

Run before launch (TASKLIST Phase 13) on the real devices: the counter tablet (POS), the bar tablet (Order board) and
a Customer phone (Kiosk), against a staging deploy with real object storage. Tick each line; note the device and what went wrong.

## Setup

- [ ] Owner signs in to the Admin, adds two Staff (PINs), sets Opening hours, a Delivery zone with a minimum, and two payment QR codes
- [ ] Each tablet activated with a one-time code from Shop devices; Staff sign in with their PIN
- [ ] Bar tablet on the Order board: tap once to turn on the new-order sound

## Prototype scenarios

- [ ] **Cash Kiosk Order paid at the counter** — phone orders Pickup + Cash; it appears on the board (flash + ding-dong); "Mark paid · cash" → Brewing; phone updates by itself
- [ ] **QR transfer approved** — phone pays by QR transfer and uploads a Payment proof; board shows "Proof to check"; View Payment proof shows the image; Approve → Brewing
- [ ] **Proof rejected, then re-uploaded** — Reject with a reason; phone shows the reason and lets the Customer upload again; board shows "Proof to check" again; Approve
- [ ] **30-minute auto-cancel** — leave a cash Kiosk Order unpaid for 30 minutes; it cancels ("Unpaid after 30 minutes") on the board and the phone
- [ ] **Customer cancel only while Unpaid** — Cancel works on an Unpaid cash Order; the button is gone once Paid or while a proof is being checked
- [ ] **Staff cancel of a Paid QR Order** — Cancel with a reason → Refund due in Done today; Mark Refund sent; Admin › Refunds lists it, and it isn't in sales
- [ ] **Delivery** — forced to QR transfer; below the zone minimum the phone says what to add; Ready → Out for delivery asks for the Rider; the phone shows "On the way"
- [ ] **Closed / paused** — outside Opening hours the phone shows the next opening time; Pause Kiosk orders on a tablet shows the paused screen; the other tablet's bar follows
- [ ] **Sold out** — mark a Drink and an Add-on Sold out from the POS; the phone can't order them
- [ ] **Order numbers** — two phones place at the same moment and get different numbers; the next Manila day starts again at #001
- [ ] **POS 2 steps** — one tap adds a Drink with the usual choices, one tap on Cash or QR transfer → Brewing; edit a line; Take-out / Dine-in; Senior/PWD needs the holder's name and ID
- [ ] **End shift** — count the drawer, confirm, see the End-of-shift summary; Admin › End-of-shift summaries shows the same numbers

## Devices and conditions

- [ ] Phone: the cart survives switching to the e-wallet app and back
- [ ] Phone: airplane mode on the order page shows "Connection lost"; it recovers when back online
- [ ] Tablets in portrait and landscape: nothing cut off, every button easy to hit
- [ ] New Orders ring "ding-dong" on both tablets, from a phone and from the counter tablet's POS; with the tablets' media volume up, it's heard over the blender
- [ ] Print an Order slip from the board
- [ ] Printer settings (top bar) on the counter tablet: turn on "Print the Order slip when an order is placed" and choose the shop's Bluetooth printer. Ring up two Orders quickly: both slips print whole, one after the other. Turn the printer off and ring up another: the app says which slip didn't print, and Print again prints it
- [ ] **Kiosk tablet, set up:** Admin › Shop devices › generate a code; on the tablet open /staff/activate, enter it, tap "Use as Kiosk tablet"; install the Kiosk app, open it and pin it (Android's app pinning). Tap Connect printer and choose the tablet's own printer: the yellow bar goes away
- [ ] **Kiosk tablet, order:** order Dine-in; the slip prints whole, says "Dine-in" and "Pay at the counter - Unpaid", and the paper width is right; the order rings on the Staff tablets; mark one paid in cash and one by QR; End shift expects only the cash one
- [ ] **Kiosk tablet, next Customer:** after 20 seconds the menu is back with an empty cart; leave a cart untouched for 2 minutes and it empties
- [ ] **Kiosk tablet, trouble:** turn its printer off and order: the screen says to pay at the counter with the order number, and the yellow bar shows. Turn it on and order again: it prints without choosing the printer again. Turn the Wi-Fi off for 5 minutes: the menu stays up, and the printer still works once it's back
- [ ] Admin: dashboard figures match a hand count of the day; every CSV opens in a spreadsheet with ₱ amounts and Manila times
