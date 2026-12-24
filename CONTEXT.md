# Milk Tea Shop

A web app for one milk tea shop: customers order from their phones, staff take and run orders at the counter, and the owner manages the menu, staff and sales.

## People

**Customer**:
A guest who orders through the Kiosk, identified only by first name (plus a phone number for delivery). Has no account.
_Avoid_: User, account, member

**Owner**:
The person who runs the shop and is the only one with access to the Admin.
_Avoid_: Admin user, manager

**Staff**:
A shop worker who uses the Staff app. Created by the Owner with a name and a PIN.
_Avoid_: Cashier, employee, crew

**PIN**:
The 4-digit code a Staff member enters to use the Staff app, so every action is tied to who did it. Works only on a Shop device that isn't the Kiosk tablet.

**Shop device**:
A tablet or phone the Owner has activated once from the Admin with a one-time code, either for the Staff app or as the Kiosk tablet. The Staff app only accepts PINs on Shop devices.
_Avoid_: Terminal, register

## Surfaces

**Kiosk**:
The customer-facing ordering site, opened on the customer's own phone from a link or QR code, or on the Kiosk tablet.
_Avoid_: Online store, customer app, website

**Kiosk tablet**:
The Shop device that Customers share to order in the shop. It asks Take-out or Dine-in, prints each Order slip on its own printer for the Customer to take to the counter and pay, then forgets that Customer. It never takes a PIN.
_Avoid_: Self-order machine, shop tablet

**Staff app**:
The counter-side app used by Staff. It has two parts: the POS and the Order board.

**POS**:
The part of the Staff app where Staff enter orders for walk-in customers.
_Avoid_: Cashier screen, register

**Order board**:
The part of the Staff app that shows every open Order grouped by Order status, where Staff confirm payments and move Orders forward.
_Avoid_: Queue screen, kitchen display

**Admin**:
The Owner's area for sales, menu, staff and shop settings.
_Avoid_: Dashboard (when meaning the whole area), back office

## Menu

**Menu item**:
Anything on the menu that a Customer can order: a Drink or Food. Has a photo, its own Sizes with a price each, and the Option groups that apply to it.
_Avoid_: Product, item, SKU

**Drink**:
A Menu item in a Drinks Category, such as a milk tea or coffee.

**Food**:
A Menu item in a Food Category, such as a pizza.
_Avoid_: Meal, dish

**Section**:
The top level of the menu: Drinks or Food. Every Category belongs to one, and the Kiosk shows Drinks first.

**Category**:
A group of Menu items in one Section, such as Regular Milktea or Pizza. Whether a Menu item is a Drink or Food comes from its Category.

**Category defaults**:
The Option groups and Size names a new Menu item in a Category starts with. A starting point only: each Menu item's own settings are what the Kiosk and POS use, until the Owner chooses to apply the defaults to the Category's existing Menu items.
_Avoid_: Template, preset

**Size**:
One way a Menu item is sold, with its own name and price, such as "500 ml" or '10" Whole'. Each Menu item has its own Sizes; renaming or repricing one never changes another Menu item.

**Option group**:
A set of choices defined once and switched on per Menu item, such as Sugar level, Ice level or Add-ons. Each is either pick-one or pick-any, and an Option may add to the price.
_Avoid_: Modifier group, variant

**Option**:
One choice inside an Option group, such as "50%" or "Less ice". An Option may add to the price.
_Avoid_: Modifier

**Add-on**:
An Option from an add-ons group that adds an ingredient for an extra price, such as cheese foam or pearls.
_Avoid_: Topping, extra

**Bestsellers**:
The Kiosk's top row: the four Menu items sold most in the last 7 days, plus any Featured ones.

**Featured**:
A switch on a Menu item that the Owner uses to put it in Bestsellers regardless of sales.
_Avoid_: Pinned, highlighted

**Sold out**:
A switch on a Menu item or Option that hides it from ordering until it is switched back. Staff or the Owner can flip it.
_Avoid_: Out of stock, unavailable

## Orders

**Branch**:
The physical shop an Order belongs to. There is one for now.
_Avoid_: Store, location, outlet

**Order**:
One Customer's purchase of one or more Menu items, placed through the Kiosk or the POS.
_Avoid_: Transaction, ticket, sale

**Channel**:
Where an Order was placed: Kiosk (a Customer's own phone), Kiosk tablet or Counter.
_Avoid_: Source, origin

**Fulfillment**:
How the Customer receives the Order: Pickup or Delivery.
_Avoid_: Order type, service mode

**Order number**:
The short number shown to the Customer and called out at the counter, restarting at 001 each day across all Channels.
_Avoid_: Order ID, ticket number

**Order status**:
Where an Order is in its life: New → Preparing → Ready → Completed, or Cancelled. "Preparing" covers Drinks and Food alike. Delivery Orders pass through Out for delivery between Ready and Completed.
_Avoid_: Stage, state (in UI copy), Brewing

**Payment status**:
Whether an Order has been paid: Unpaid or Paid. Tracked apart from Order status; a Kiosk Order stays New until it is Paid. An Unpaid Kiosk Order cancels itself after 30 minutes.

**Delivery Area**:
A barangay or area the Owner delivers to, each with its own Delivery fee and an optional minimum Order total. A Customer picks one at checkout.
_Avoid_: Delivery zone, coverage

**Delivery fee**:
The amount the shop charges to bring an Order to the Customer with its own rider, set per Delivery Area and added to the Order total. Delivery Orders are paid by QR transfer only.

**Rider**:
The shop's own person who carries Delivery Orders. Recorded by name on the Order; does not use the app.
_Avoid_: Driver, courier

**Cancellation**:
Ending an Order before Completed. A Customer can cancel only while the Order is Unpaid; after that only Staff can, with a reason.
_Avoid_: Void, delete

**Refund**:
Money sent back outside the app for a cancelled Order that was already Paid by QR transfer, marked by Staff once sent. Refunds are excluded from sales totals and reported separately.
_Avoid_: Return, reversal

**Order slip**:
The digital (optionally printed) summary of an Order. It is not an official BIR receipt.
_Avoid_: Receipt, invoice

**Senior/PWD discount**:
The legally required 20% discount applied by Staff at the POS, recorded with the holder's ID number.
_Avoid_: Promo, voucher

**Payment method**:
How an Order is paid: Cash at the counter, or QR transfer. An Order to be paid at the counter gets its final Payment method when Staff mark it paid.
_Avoid_: Payment type, tender

**QR transfer**:
A payment the Customer makes by scanning the shop's e-wallet QR code and sending the amount from their own app.
_Avoid_: GCash payment, online payment

**Payment proof**:
The screenshot of a QR transfer that the Customer uploads with the Order. Staff approve it (the Order becomes Paid) or reject it with a reason (the Customer can upload again). Only the latest upload is kept. Once reviewed, Staff and the Owner can still look at it (but not review it again) until it is deleted, 30 days after the Order is done.
_Avoid_: Receipt (in UI copy), screenshot

## Shop operations

**Opening hours**:
The times the Kiosk accepts Orders, set by the Owner.

**Kiosk pause**:
A switch Staff flip on the Order board to stop new Kiosk Orders for a while, without changing Opening hours.
_Avoid_: Closing, offline mode

**Shift**:
The period one Staff member runs the POS, from PIN sign-in to End shift.

**End-of-shift summary**:
The count at End shift comparing expected cash with the cash the Staff member counted, showing any difference.
_Avoid_: Z-report, cash-up
