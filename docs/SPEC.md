# Logistics Management SaaS — Product Specification

**Status:** Draft 2 for review · **Date:** 2026-12-03
**Working name:** *Masar* (placeholder — rename freely; it is used below only so the document reads naturally)

This document describes the whole application: who uses it, every module, and every function inside each module. Nothing is implemented yet. Implementation starts only after this document is approved.

Each function has an ID (for example `SHP-07`) so you can comment on it precisely ("drop SHP-07", "move WMS-12 to phase 1").

---

## Contents

1. [Product summary](#1-product-summary)
2. [Decisions made in this draft](#2-decisions-made-in-this-draft)
3. [Customers and operating modes](#3-customers-and-operating-modes)
4. [Applications](#4-applications)
5. [Roles and permissions](#5-roles-and-permissions)
6. [Core concepts](#6-core-concepts)
7. [Shipment lifecycle](#7-shipment-lifecycle)
8. [Functional modules](#8-functional-modules)
9. [Data model](#9-data-model)
10. [Non-functional requirements](#10-non-functional-requirements)
11. [Architecture and technology](#11-architecture-and-technology)
12. [Delivery phases](#12-delivery-phases)
13. [Assumptions and open questions](#13-assumptions-and-open-questions)

---

## 1. Product summary

Masar is a cloud platform that runs the day-to-day operations of a business that moves parcels. It replaces spreadsheets, WhatsApp groups and paper manifests with one system covering:

- **Orders** coming in from merchants, online stores and an API.
- **Delivery**: pickup, hub sorting, dispatch to drivers, proof of delivery, failed attempts and returns.
- **Money**: delivery fees, cash on delivery (COD) collected by drivers, settlement to merchants, invoices.
- **Fleet**: vehicles, documents, maintenance, driver performance.
- **Warehouse and fulfillment**: stock held on behalf of merchants, pick/pack/ship, storage billing.
- **Reporting** across all of the above.

It is inspired by the feature set of delivery-and-warehouse platforms sold in the MENA region, but it is an original product: its own name, design, data model and code.

### Goals

- One tenant can go from sign-up to delivering its first shipment in under one hour without help.
- Every riyal of COD is traceable from the consignee's hand to the merchant's bank account.
- A driver can complete a delivery in the app in under 30 seconds, including offline.
- Arabic and English are equal first-class languages.

### Non-goals (for the first year)

- Freight forwarding, customs clearance, sea/air cargo.
- A consumer marketplace where the public books couriers.
- Payroll and full general-ledger accounting (we export to accounting systems instead).
- Hardware (handhelds, sorters). The apps use phone cameras and standard Bluetooth printers.

---

## 2. Decisions made in this draft

You asked me to decide the market and the phasing. These are the choices; everything else in the document follows from them.

| Decision | Choice | Why |
|---|---|---|
| **Customer** | Both delivery companies and merchants with their own fleet (your decision) | Handled with one data model and two operating modes — see section 3 |
| **First market** | **Saudi Arabia**, built to extend to the rest of the GCC, then Jordan, Egypt and Iraq | Largest e-commerce and COD market in the region; clear local standards (National Address, VAT e-invoicing, Salla/Zid store platforms). Other GCC countries need little more than a currency and tax profile |
| **Languages** | Arabic (default, right-to-left) and English | Operations staff and drivers are frequently non-Arabic speakers, so both are required from day one. Driver app also designed to accept Urdu/Hindi/Bengali later |
| **What ships first** | **Phase 1 = delivery core + COD money trail + Salla and Zid store connections** for both operating modes | It is the smallest product a customer will pay for; store connections were moved into phase 1 at your request because first customers are online stores |
| **Technology** | Stack in section 11, confirmed by you | |
| **Pilot** | A pilot customer is available and will test phase 1 | Their real workflows take priority over assumptions in this document |
| **Warehouse** | Phase 4 | It is effectively a second product; building it first would delay revenue by months |
| **Billing model for Masar itself** | Monthly subscription with a per-shipment allowance and overage | Matches how tenants themselves earn |

---

## 3. Customers and operating modes

A **tenant** is one company that subscribes to Masar. At sign-up the tenant picks a mode. The mode only switches features and wording on or off; the underlying data is the same, and a tenant can change mode later.

### Mode A — Delivery company (courier, last-mile, 3PL)

Delivers on behalf of many **merchants**. Needs a merchant portal, per-merchant pricing, COD settlement to merchants, merchant invoices.

### Mode B — Merchant with own fleet (retailer, restaurant group, pharmacy chain, distributor)

Delivers its own orders with its own drivers. There are no external merchants: the tenant is its own single "internal merchant". Settlement-to-merchant and merchant invoicing are hidden; COD is reconciled only between drivers and the company. Branches or brands can be modelled as internal merchants if the company wants per-branch reporting.

### What differs between modes

| Area | Mode A | Mode B |
|---|---|---|
| Merchant portal | Yes | Hidden (optional per-branch logins) |
| Pricing rules and merchant invoices | Yes | Hidden (optional internal cost allocation) |
| COD: driver → company | Yes | Yes |
| COD: company → merchant settlement | Yes | Hidden |
| Store integrations | Each merchant connects their own store | The tenant connects its own stores |
| Third-party carrier handoff | Optional | Common (overflow to couriers) |
| Wording | "Merchant", "Shipment" | "Branch", "Order" |

---

## 4. Applications

| # | Application | Users | Platform |
|---|---|---|---|
| 1 | **Operations console** | Tenant staff: admin, dispatcher, hub staff, accountant, support, fleet and warehouse managers | Web (desktop-first, usable on tablet) |
| 2 | **Merchant portal** | Merchants of a Mode A tenant | Web (responsive) — carries the tenant's logo and colours |
| 3 | **Driver app** | Drivers | Android first, then iOS; works offline |
| 4 | **Hub/warehouse app** | Hub sorters, warehouse pickers | Android (phone camera or handheld scanner) — phase 2 for hub, phase 4 for warehouse |
| 5 | **Public tracking page** | Consignees (end customers) | Mobile web, no login, tenant-branded |
| 6 | **Platform admin** | Masar's own team | Web, internal |
| 7 | **Public API and webhooks** | Merchants' and tenants' developers | REST + webhooks |

---

## 5. Roles and permissions

Permissions are granular (per function: view / create / edit / delete / export). Roles are bundles of permissions. The roles below ship as defaults; a tenant admin can clone and edit them.

| Role | Scope | Typical permissions |
|---|---|---|
| **Owner** | Whole tenant | Everything, including subscription and deleting the account |
| **Admin** | Whole tenant | Everything except subscription ownership |
| **Operations manager** | All hubs or selected hubs | Shipments, dispatch, zones, drivers, returns, reports |
| **Dispatcher** | Selected hubs | Assign and reassign shipments, manage runs, live map |
| **Hub staff** | One hub | Receive, sort, bag, transfer, hand over to drivers |
| **Accountant** | Whole tenant | COD, settlements, invoices, expenses, finance reports. Cannot change shipment status |
| **Customer support** | Whole tenant | View shipments, edit consignee details, tickets, reschedule |
| **Fleet manager** | Whole tenant | Vehicles, documents, maintenance, fuel |
| **Warehouse manager / Picker** | One warehouse | Inventory, receiving, picking, packing |
| **Driver** | Own tasks | Driver app only |
| **Merchant admin / Merchant staff** | One merchant | Merchant portal; staff cannot see finance unless granted |
| **Platform admin** | All tenants | Platform admin app only, every action audited |

Rules that apply everywhere:

- A user sees only data inside their scope (tenant → hub → merchant). This is enforced in the database, not only in the interface.
- Sensitive actions (cancel a delivered shipment, edit a COD amount, void a settlement) require a specific permission and a written reason, and are written to the audit log.
- Consignee phone numbers and addresses can be masked for roles that do not need them.

---

## 6. Core concepts

| Term | Meaning |
|---|---|
| **Tenant** | A company subscribed to Masar |
| **Merchant** | A business whose goods the tenant delivers (in Mode B, the tenant itself) |
| **Consignee** | The person receiving a shipment |
| **Order** | What the consignee bought: line items, value. Comes from a store or is typed in |
| **Shipment** | One physical movement of one or more parcels to one consignee, identified by a tracking number (waybill). An order usually produces one shipment; it can produce several |
| **Parcel (piece)** | One box with its own barcode inside a shipment |
| **Hub** | A building where parcels are sorted (also called branch or station) |
| **Warehouse** | A building where merchants' stock is stored |
| **Zone** | A geographic area drawn on the map or defined as a list of cities/districts. Used for pricing and routing |
| **Line** | A delivery route covering one or more zones, with a default driver. This is how dispatchers think: "the North Riyadh line" |
| **Run (manifest)** | A driver's list of stops for one trip out of the hub |
| **Task** | One stop for a driver: a pickup, a delivery, or a return |
| **Attempt** | One try at a task, with a result (delivered, no answer, refused…) |
| **POD** | Proof of delivery: signature, photo, PIN code, GPS position, time |
| **COD** | Cash on delivery: money the driver collects from the consignee on behalf of the merchant |
| **Settlement** | A payment from the tenant to a merchant: COD collected minus fees |
| **Driver cash handover** | The driver giving collected COD to the hub cashier |
| **Bag** | A sealed container of parcels moving between hubs under one barcode |
| **Transfer (linehaul)** | A trip moving bags/parcels between hubs |

---

## 7. Shipment lifecycle

### 7.1 Statuses

Statuses are fixed in the system so reports and integrations stay consistent. Tenants can add their own **sub-statuses** and **reasons** underneath them and can rename the labels shown to merchants and consignees.

| Status | Meaning | Who/what sets it |
|---|---|---|
| `DRAFT` | Created but not confirmed | Merchant, API |
| `PENDING_PICKUP` | Confirmed, waiting to be collected from the merchant | Merchant confirms |
| `PICKUP_ASSIGNED` | A driver is assigned to collect it | Dispatcher, auto-assign |
| `PICKED_UP` | Driver has collected it | Driver scan |
| `AT_HUB` | Received and scanned at a hub | Hub scan |
| `IN_TRANSFER` | On a vehicle between two hubs | Transfer dispatch |
| `OUT_FOR_DELIVERY` | On a driver's run | Hub hands over to driver |
| `DELIVERED` | Handed to consignee, POD captured | Driver |
| `PARTIALLY_DELIVERED` | Some items accepted, some refused | Driver |
| `FAILED_ATTEMPT` | Tried, not delivered; will be retried | Driver, with reason |
| `ON_HOLD` | Stopped by support or the merchant (address problem, consignee asked to wait) | Support, merchant |
| `RETURN_REQUESTED` | Will go back to the merchant | Rule (max attempts), support, merchant |
| `RETURN_IN_TRANSIT` | On the way back | Hub/driver scan |
| `RETURNED_TO_MERCHANT` | Merchant received it back, POD captured | Driver |
| `CANCELLED` | Cancelled before pickup | Merchant, support |
| `LOST` / `DAMAGED` | Exception, triggers a claim | Operations manager |

### 7.2 Allowed transitions

```
DRAFT → PENDING_PICKUP → PICKUP_ASSIGNED → PICKED_UP → AT_HUB
AT_HUB → IN_TRANSFER → AT_HUB                      (hub to hub, repeatable)
AT_HUB → OUT_FOR_DELIVERY → DELIVERED | PARTIALLY_DELIVERED | FAILED_ATTEMPT
FAILED_ATTEMPT → AT_HUB → OUT_FOR_DELIVERY         (retry, up to the tenant's limit)
FAILED_ATTEMPT | AT_HUB | ON_HOLD → RETURN_REQUESTED → RETURN_IN_TRANSIT → RETURNED_TO_MERCHANT
any status before PICKED_UP → CANCELLED
any status → ON_HOLD → previous status
any status after PICKED_UP → LOST | DAMAGED
```

- Shipments dropped at the hub by the merchant skip pickup and start at `AT_HUB`.
- Mode B shipments that start at the tenant's own store/warehouse also start at `AT_HUB`.
- Every change is stored as an event: old status, new status, who, when, where (GPS), which device, reason, note, photo. Events are never edited or deleted.
- A manual override ("force status") exists for operations managers, requires a reason, and is flagged in reports.

---

## 8. Functional modules

Phase numbers refer to [section 12](#12-delivery-phases).

### 8.1 Account, sign-up and subscription (`ACC`)

| ID | Function | Description | Phase |
|---|---|---|---|
| ACC-01 | Self sign-up | Company name, country, owner's name, email, mobile (verified by one-time code), operating mode (A or B). Creates the tenant with a 14-day trial | 1 |
| ACC-02 | Setup wizard | Guided steps: company profile → first hub → zones (start from a city template) → first driver → first merchant (Mode A) → create a test shipment | 1 |
| ACC-03 | Login | Email or mobile + password; optional one-time code as a second factor; "forgot password" | 1 |
| ACC-04 | Single sign-on | Sign in with Google or Microsoft for staff | 3 |
| ACC-05 | Company profile | Legal name, commercial registration number, VAT number, address, logo, brand colour, default language, time zone, currency | 1 |
| ACC-06 | Subscription | See current plan, usage against allowance (shipments, users, drivers), upgrade/downgrade, pay by card, download Masar's invoices | 1 |
| ACC-07 | Users | Invite by email or mobile, assign role and scope (hubs, merchants), deactivate, reset password, see last login | 1 |
| ACC-08 | Roles | Clone a default role and edit its permission grid | 2 |
| ACC-09 | Audit log | Searchable record of who did what and when, with before/after values; exportable | 1 |
| ACC-10 | Custom domain and branding | Merchant portal and tracking page on the tenant's own domain with its logo and colours | 2 |
| ACC-11 | Data export and account closure | Owner can export all data and request deletion | 2 |

### 8.2 Network setup (`NET`)

| ID | Function | Description | Phase |
|---|---|---|---|
| NET-01 | Hubs | Create hubs with name, address, map position, working hours, the hub's cashier and manager | 1 |
| NET-02 | Geography library | Preloaded countries → regions → cities → districts for Saudi Arabia (then other GCC). Tenants can add missing places and aliases (spelling variants in Arabic and English) | 1 |
| NET-03 | Zones | Define a zone by picking cities/districts from the library or by drawing a polygon on the map. A zone belongs to a hub. Overlaps are detected and warned | 1 |
| NET-04 | Lines | Group one or more zones into a line; set a default driver, a default vehicle and working days. Dispatch uses lines to auto-assign | 1 |
| NET-05 | Service types | Define what the tenant sells: same-day, next-day, standard, scheduled time-slot, bulky, cold-chain. Each has a cut-off time and a promised delivery time | 1 |
| NET-06 | Reasons and sub-statuses | Editable lists: failed-delivery reasons, return reasons, hold reasons, cancellation reasons — each in Arabic and English, each flagged as "counts as an attempt" or not | 1 |
| NET-07 | Operating rules | Maximum delivery attempts before automatic return; days a shipment may sit at the hub; whether POD needs signature / photo / PIN; whether consignee can open the parcel before paying; whether partial delivery is allowed | 1 |
| NET-08 | Coverage check | Type an address or district and see whether it is covered, by which hub and line, and at what price. Also offered on the merchant portal and API | 1 |
| NET-09 | Number sequences | Tracking number format (prefix, length, check digit), ranges reserved for API merchants | 1 |
| NET-10 | Holidays and capacity | Non-working days per hub; daily capacity per line so that over-booking is warned | 3 |

### 8.3 Merchants (`MER`) — Mode A; internal branches in Mode B

| ID | Function | Description | Phase |
|---|---|---|---|
| MER-01 | Merchant record | Trade name, legal name, commercial registration, VAT number, contact people, bank account (IBAN), contract file, status (active / suspended) | 1 |
| MER-02 | Pickup addresses | Several per merchant, each with a map pin, contact and preferred pickup window | 1 |
| MER-03 | Merchant onboarding | Staff create the merchant, or the merchant applies through a public sign-up link and staff approve | 1 |
| MER-04 | Merchant users | Merchant admin invites their own staff with limited roles | 1 |
| MER-05 | Price plan assignment | Attach a price plan (see `PRC`) and settlement terms (frequency, minimum payout, who pays return fees) | 1 |
| MER-06 | Merchant settings | Default service type, default parcel size, whether the consignee may open the parcel, return address, label format, notification templates and sender name | 1 |
| MER-07 | Credit control | Credit limit for prepaid/postpaid merchants; automatic suspension of new shipments when exceeded | 2 |
| MER-08 | Account manager | Assign a staff member; that person sees the merchant's performance dashboard | 2 |
| MER-09 | Sub-accounts | A merchant with several brands or branches under one legal entity, with consolidated or separate settlement | 3 |

### 8.4 Orders (`ORD`)

Order management is the entry point. In phase 1 an order and a shipment are created together; from phase 3 an order can exist before it is shipped (waiting for stock, approval or a store event).

| ID | Function | Description | Phase |
|---|---|---|---|
| ORD-01 | Create single shipment | Form: consignee name, mobile (validated for the country), second phone, address (city → district → free text, or National Address short code, or map pin), service type, number of parcels, weight and dimensions, description, COD amount, declared value, merchant's own reference, notes, allowed-to-open flag, preferred date/time-slot. Shows price and coverage before saving | 1 |
| ORD-02 | Bulk upload | Upload Excel/CSV using a downloadable template. Rows are validated; errors are shown per row and can be fixed on screen before importing. Column mapping is remembered per merchant | 1 |
| ORD-03 | Address assistance | As the user types, suggest city/district; detect the zone automatically; flag addresses outside coverage; remember a consignee's previous addresses by phone number | 1 |
| ORD-04 | Duplicate detection | Warn when the same merchant reference, or the same phone + COD amount on the same day, already exists | 1 |
| ORD-05 | Labels | Print waybill labels (10×15 cm thermal, or A4 sheets of 4/6) as PDF, one or many. Label shows barcode and QR code, hub and zone code in large type, consignee, COD amount, piece count "1/3", merchant name, tenant logo. Direct thermal printing (ZPL) | 1 (PDF) / 2 (ZPL) |
| ORD-06 | Edit and cancel | Merchant can edit freely before pickup; after pickup, edits (address, phone, COD amount) become **change requests** that staff approve. Cancel before pickup is free; after pickup it becomes a return | 1 |
| ORD-07 | Pickup request | Merchant asks for a pickup: address, number of parcels, time window. Or selects confirmed shipments and "request pickup". Recurring daily pickups can be scheduled | 1 |
| ORD-08 | Order list | Search by tracking number, reference, phone, name; filter by status, date, merchant, hub, zone, driver, service, COD/non-COD; saved filters; bulk actions (print, cancel, export, assign) | 1 |
| ORD-09 | Order from store | Orders arrive automatically from connected stores (see `INT`). Rules decide whether they are auto-confirmed or wait for the merchant's click | 1 |
| ORD-10 | Order without shipment | Hold an order until stock is available or payment is confirmed; split into several shipments; merge several orders to one consignee | 3 |
| ORD-11 | Customer directory | Consignees per merchant with order history, delivery success rate, refusal count, saved addresses. Flag or block consignees who repeatedly refuse | 2 |
| ORD-12 | Exchange order | One task that delivers a new item and collects the old one | 2 |
| ORD-13 | Order confirmation calls | Queue of new COD orders for the support team to confirm by phone/WhatsApp before dispatch, to cut refusals | 3 |

### 8.5 Pricing (`PRC`)

| ID | Function | Description | Phase |
|---|---|---|---|
| PRC-01 | Price plans | Named plans. A default plan plus merchant-specific plans | 1 |
| PRC-02 | Zone-to-zone rates | Price matrix by origin zone group × destination zone group × service type | 1 |
| PRC-03 | Weight and size | Included weight, price per extra kilogram, volumetric weight (L×W×H ÷ divisor), size tiers (S/M/L/bulky) | 1 |
| PRC-04 | COD fee | Flat amount and/or percentage of COD, with minimum and maximum | 1 |
| PRC-05 | Return and failed-attempt fees | Free, flat, or a percentage of the delivery fee; fee for each extra attempt | 1 |
| PRC-06 | Surcharges | Remote area, fuel, peak season (date range), insurance as a percentage of declared value, exchange, same-day | 2 |
| PRC-07 | Volume discounts | Tiers by monthly shipment count, applied automatically at invoicing | 2 |
| PRC-08 | Price calculator | Shows the breakdown for a hypothetical shipment; exposed in portal and API | 1 |
| PRC-09 | Tax | VAT rate per country (15% in Saudi Arabia), inclusive or exclusive pricing | 1 |
| PRC-10 | Plan versions | A plan change takes effect from a date; shipments keep the price they were created with | 2 |
| PRC-11 | Driver pay rules | Commission per delivered shipment / per pickup / per kilometre, by zone and service, with bonuses and penalties. Used for freelance drivers | 2 |

### 8.6 Pickup and first mile (`PKP`)

| ID | Function | Description | Phase |
|---|---|---|---|
| PKP-01 | Pickup board | List and map of open pickup requests, grouped by zone and time window | 1 |
| PKP-02 | Assign pickup | Assign to a driver manually or automatically by the line that covers the pickup address | 1 |
| PKP-03 | Collect | Driver scans each parcel at the merchant; unscanned parcels are flagged; merchant signs for the count handed over | 1 |
| PKP-04 | Unlabelled pickup | Driver attaches pre-printed blank labels and links each to a shipment by scanning | 2 |
| PKP-05 | Pickup failed | Reasons: merchant closed, parcels not ready; automatic reschedule | 1 |
| PKP-06 | Drop-off at hub | Merchant brings parcels to the hub; hub staff scan them in | 1 |

### 8.7 Hub operations (`HUB`)

| ID | Function | Description | Phase |
|---|---|---|---|
| HUB-01 | Receive | Scan parcels arriving from pickups, transfers or failed runs. Each scan shows the destination zone/line in large type and plays a sound for exceptions (wrong hub, on hold, cancelled) | 1 |
| HUB-02 | Weigh and measure | Record actual weight and dimensions; if they differ from the declared values, the price is recalculated and the merchant is notified | 2 |
| HUB-03 | Sort | Scan a parcel and the system says which line or which next hub it belongs to | 1 |
| HUB-04 | Bagging | Scan parcels into a bag for another hub, seal with a bag barcode; receiving hub scans the bag then (optionally) each parcel | 2 |
| HUB-05 | Transfers | Create a transfer between hubs with vehicle and driver; dispatch; receive; report missing and extra pieces | 2 |
| HUB-06 | Hub inventory | What is physically in the hub right now, by status and age; daily stock-take by scanning everything; discrepancy report | 1 |
| HUB-07 | Ageing alerts | Parcels in the hub longer than the tenant's limit are highlighted and reported | 2 |
| HUB-08 | Exception desk | Queue of problem parcels: damaged, no label, address unknown, on hold. Each has an owner and a resolution | 2 |
| HUB-09 | Cross-docking | Receive a parcel and move it straight to an outgoing run without storing it | 3 |

### 8.8 Dispatch and last mile (`DSP`)

| ID | Function | Description | Phase |
|---|---|---|---|
| DSP-01 | Dispatch board | For a hub and a day: parcels ready to go, grouped by line; drivers with their current load, capacity and status | 1 |
| DSP-02 | Auto-assign by line | One click assigns every ready parcel to the default driver of its line. This is the default way of working | 1 |
| DSP-03 | Manual assign | Select parcels (or scan them) and assign to a driver; drag between drivers; reassign mid-run | 1 |
| DSP-04 | Runs | Create a run for a driver: list of stops in order. Print or view the manifest. Driver must scan every parcel onto the run before leaving; mismatches block departure | 1 |
| DSP-05 | Stop ordering | Order stops by nearest-neighbour from the hub; dispatcher or driver can reorder | 1 |
| DSP-06 | Route optimisation | Compute the best order considering time-slots, traffic, vehicle capacity and driver shift; balance load across drivers | 3 |
| DSP-07 | Live map | Drivers' positions, their route so far, remaining stops coloured by status; click a driver to see the run | 2 |
| DSP-08 | Run close-out | When the driver returns: every parcel on the run must be accounted for — delivered (with POD), or physically scanned back into the hub. Cash due is calculated (see `COD`) | 1 |
| DSP-09 | Time-slot delivery | Consignee or merchant picks a slot; dispatch respects it; lateness alerts | 3 |
| DSP-10 | Third-party carrier handoff | Assign shipments to an external carrier instead of an own driver; send them through the carrier's API; receive status updates back; keep one tracking number for the consignee | 3 |
| DSP-11 | Alerts | Driver idle too long, off route, many failures in a row, parcel out for delivery over N hours | 3 |
| DSP-12 | Auto-dispatch | System builds and assigns runs without a dispatcher, using history to predict load | 5 |

### 8.9 Driver app (`DRV`)

| ID | Function | Description | Phase |
|---|---|---|---|
| DRV-01 | Login | Mobile number + PIN or one-time code; one active device per driver | 1 |
| DRV-02 | Start of day | Go online; vehicle checklist (photos, odometer) if the tenant requires it | 1 (online) / 3 (checklist) |
| DRV-03 | Load run | Scan parcels onto the run; the app shows what is still missing | 1 |
| DRV-04 | Task list and map | Today's stops as a list and on a map, with search by tracking number or phone. Colours for pickup / delivery / return | 1 |
| DRV-05 | Stop detail | Consignee name, address, notes, COD amount, pieces. Buttons: call, WhatsApp, navigate (opens Google Maps or Waze). Calls can go through a masked number (phase 3) | 1 |
| DRV-06 | "On my way" | Notifies the consignee with a live tracking link and estimated arrival | 2 |
| DRV-07 | Deliver | Scan parcel(s) → collect COD (method: cash, card, payment link, split across methods) → capture POD (signature and/or photo and/or 4-digit PIN sent to consignee, per tenant rule) → done. GPS and time are recorded automatically | 1 |
| DRV-08 | Partial delivery | Mark which items were accepted; the COD amount is recalculated; the rest becomes a return | 2 |
| DRV-09 | Failed attempt | Choose a reason; photo of the door/building optional or required; log a call attempt. The app checks the driver is near the address (configurable distance) to prevent fake attempts | 1 |
| DRV-10 | Reschedule | Consignee asks for another day/time; driver records it | 1 |
| DRV-11 | Pickup | Scan parcels at the merchant, capture count and signature | 1 |
| DRV-12 | Return to merchant | Hand returns to the merchant with signature | 1 |
| DRV-13 | Cash summary | Running total of cash, card and link payments collected today; amount to hand over; history of handovers | 1 |
| DRV-14 | Offline mode | Everything except payment links works without signal; data syncs when connection returns; conflicts resolved on the server | 1 |
| DRV-15 | Location tracking | Background GPS while online, with battery-friendly intervals | 2 |
| DRV-16 | Earnings | Freelance drivers see what they earned per day and per shipment | 2 |
| DRV-17 | Messages | Receive announcements and task changes from dispatch; push notifications | 2 |
| DRV-18 | Expenses | Submit fuel/toll/parking receipts with photo for approval | 3 |
| DRV-19 | Languages | Arabic, English; Urdu, Hindi, Bengali added later | 1 / 3 |

### 8.10 Tracking and notifications (`TRK`)

| ID | Function | Description | Phase |
|---|---|---|---|
| TRK-01 | Public tracking page | Enter a tracking number, or open a link: timeline of events in plain language, expected date, tenant's branding, support contact | 1 |
| TRK-02 | Live tracking | When out for delivery: driver's position on a map and estimated arrival | 2 |
| TRK-03 | Consignee self-service | From the tracking link: correct the address / drop a map pin, choose another day or slot, leave delivery instructions, or refuse the shipment in advance. Each option can be switched off by the tenant or merchant | 2 |
| TRK-04 | Notifications | Messages at chosen events (picked up, out for delivery, failed, delivered, returned) by SMS, WhatsApp Business, email. Templates per language with variables; sender name per merchant; per-message cost shown | 1 (SMS) / 2 (WhatsApp, email) |
| TRK-05 | Delivery PIN | 4-digit code sent to the consignee, typed by the driver as proof | 2 |
| TRK-06 | Rating | After delivery the consignee rates the driver and experience (1–5 and a comment) | 2 |
| TRK-07 | Merchant notifications | Daily summary email; instant alert on failed/returned; in-portal notification centre | 2 |
| TRK-08 | Embeddable tracking | A widget and an API so merchants show tracking on their own site | 3 |

### 8.11 COD and finance (`COD`, `FIN`)

This is the most sensitive part of the product. The principle: **money is a ledger, not a field.** Every amount is a pair of ledger entries that can be traced and never edited; corrections are new entries.

#### Money flow

```
Consignee → Driver → Hub cashier → Tenant bank → Merchant
                                      │
                                      └─ minus delivery fees, COD fees, return fees, VAT
```

| ID | Function | Description | Phase |
|---|---|---|---|
| COD-01 | Collection record | At delivery the driver records the amount and method(s). Split payment supported: part cash, part card, part link. Under- or over-collection needs a reason and creates an exception | 1 |
| COD-02 | Driver wallet | For each driver: cash in hand right now, built from delivered shipments not yet handed over. Visible to driver, dispatcher and cashier | 1 |
| COD-03 | Cash handover | Cashier selects the driver; system lists shipments and the expected amount; cashier enters the amount counted. Any difference is recorded as a shortage (a debt on the driver) or surplus. Both sides confirm; a receipt is produced | 1 |
| COD-04 | Driver cash limit | Maximum cash a driver may hold; exceeding it blocks new runs until a handover | 2 |
| COD-05 | Bank deposit | Cashier records a deposit of hub cash to the bank with slip photo; the accountant confirms against the bank statement | 2 |
| COD-06 | Card and link payments | Payments by card terminal or payment link are matched to the gateway's report automatically; gateway fees recorded | 3 |
| COD-07 | Merchant balance | For each merchant: COD collected and received by the tenant, minus fees = amount payable. Shows what is "collected but still with the driver" separately | 1 |
| COD-08 | Settlement | Create a settlement for a merchant for a period or a selection of shipments: line per shipment (COD, delivery fee, COD fee, return fee, VAT, net). Approve → mark paid with bank reference → statement PDF/Excel sent to the merchant. Automatic schedule (daily / weekly / twice a month) with a minimum payout amount | 1 |
| COD-09 | Settlement payout file | Export a bank transfer file for bulk payouts | 2 |
| COD-10 | Disputes | A merchant disputes a line in a settlement; accountant resolves with an adjustment entry | 2 |
| COD-11 | COD reconciliation report | For any period: COD expected = collected by drivers = handed to cashiers = deposited = settled to merchants, with every gap listed by shipment | 1 |
| FIN-01 | Invoices to merchants | Tax invoice for the tenant's services for a period (or per settlement). Sequential numbering, VAT breakdown, bilingual, QR code. Credit notes for corrections | 2 |
| FIN-02 | Saudi e-invoicing | Invoices generated in the format and with the reporting/clearance integration required by the Saudi tax authority (ZATCA). Exact requirements to be confirmed with a compliance advisor before build | 2 |
| FIN-03 | Prepaid wallet | Merchants without COD pay in advance into a wallet; shipments deduct from it; low-balance alerts; top-up by card or bank transfer | 3 |
| FIN-04 | Driver payouts | Calculate freelance drivers' earnings from pay rules, minus shortages and advances; approve and mark paid | 2 |
| FIN-05 | Expenses | Record operating expenses by category, hub, vehicle; attach receipts | 3 |
| FIN-06 | Claims | Lost or damaged shipment → claim → compensation to the merchant according to declared value and contract cap → posted to the next settlement | 2 |
| FIN-07 | Accounting export | Export invoices, settlements and expenses to Excel and to common accounting systems (Zoho Books, Qoyod, QuickBooks, Odoo) | 3 |
| FIN-08 | Finance dashboard | Revenue, COD in the field, COD at hubs, payable to merchants, receivable from merchants, driver shortages, ageing | 2 |

### 8.12 Returns (`RET`)

| ID | Function | Description | Phase |
|---|---|---|---|
| RET-01 | Automatic return | When the maximum number of attempts is reached, or a consignee refuses, the shipment becomes a return. The merchant is notified and has a configurable window to ask for one more attempt | 1 |
| RET-02 | Return processing at hub | Scan returns in, check condition (intact / opened / damaged) with photo, sort by merchant | 1 |
| RET-03 | Return run | Returns for a merchant are grouped into a return manifest and delivered back; merchant signs; each piece scanned | 1 |
| RET-04 | Return fees | Charged according to the price plan and shown on the settlement | 1 |
| RET-05 | Customer-initiated return (reverse pickup) | A merchant, or the consignee through a merchant-branded return page, requests collection of an item already delivered. Creates a reverse shipment with its own tracking number linked to the original. Reason and photos captured | 2 |
| RET-06 | Return options | Collection by driver, drop-off at a hub or partner point, return to a store | 3 |
| RET-07 | Refund reconciliation | When a return is confirmed, record the refund owed to the consignee and offset it in the merchant's settlement if the tenant paid it | 3 |
| RET-08 | Return to stock | For fulfillment merchants: inspect the returned item and put it back into stock, quarantine or write off | 4 |
| RET-09 | Returns dashboard | Return rate by merchant, zone, driver, product, reason; average time to return | 2 |

### 8.13 Fleet and transport (`FLT`)

| ID | Function | Description | Phase |
|---|---|---|---|
| FLT-01 | Driver records | Personal details, ID/residency, driving licence, employment type (employee / freelance / contractor company), hub, line, documents with expiry dates, status | 1 |
| FLT-02 | Vehicle records | Plate, type, make/model/year, capacity (weight, volume, parcel count), owner (company / driver / rented), assigned driver, photos | 1 (basic) / 3 (full) |
| FLT-03 | Document expiry | Registration, insurance, periodic inspection, operating card, driver licence, residency: alerts 30/14/7 days before expiry; expired documents can block assignment | 3 |
| FLT-04 | Maintenance | Service schedule by date or odometer, work orders, costs, downtime, history per vehicle | 3 |
| FLT-05 | Fuel and odometer | Log fill-ups and readings; consumption per vehicle; anomalies flagged | 3 |
| FLT-06 | Daily inspection | Checklist the driver completes in the app before the first run, with photos; defects create maintenance requests | 3 |
| FLT-07 | Load view | What is on each vehicle right now: parcels, weight, value, COD | 2 |
| FLT-08 | Driver performance | Deliveries per day, first-attempt success rate, failed-attempt reasons, on-time rate, cash shortages, rating, distance, hours online | 2 |
| FLT-09 | Shifts and attendance | Planned shifts, actual online/offline times, absence | 3 |
| FLT-10 | Vehicle GPS devices | Read positions from installed trackers (via provider APIs) in addition to the phone | 5 |
| FLT-11 | Fleet KPIs | Cost per delivery, cost per kilometre, utilisation, idle time, maintenance cost per vehicle | 3 |

### 8.14 Warehouse and inventory (`WMS`)

For tenants that store goods for merchants (Mode A) or their own goods (Mode B).

| ID | Function | Description | Phase |
|---|---|---|---|
| WMS-01 | Warehouses and locations | Warehouse → zone → aisle → rack → shelf → bin, each with a barcode, type (pick, bulk, cold, quarantine, returns) and capacity | 4 |
| WMS-02 | Product catalogue | Per merchant: SKU, name (Arabic/English), barcode(s), photo, dimensions, weight, unit of measure and pack sizes (piece / box / pallet), whether tracked by batch, expiry date or serial number, storage conditions | 4 |
| WMS-03 | Inbound notice | Merchant announces a delivery of stock: products, quantities, expected date. Printable labels | 4 |
| WMS-04 | Receiving | Scan and count against the notice; record differences, damages, batch and expiry; photos | 4 |
| WMS-05 | Put-away | System suggests a bin (by product type, free space, pick frequency); worker scans bin and item to confirm | 4 |
| WMS-06 | Stock view | On hand, reserved, available, quarantined, in transit — by SKU, bin, batch, merchant, warehouse; full movement history for any item | 4 |
| WMS-07 | Low-stock alerts | Reorder point per SKU; alerts to merchant and warehouse; suggested reorder quantity from sales history | 4 |
| WMS-08 | Stock moves | Bin to bin, warehouse to warehouse (with a transfer shipment), replenishment from bulk to pick bins | 4 |
| WMS-09 | Stock counts | Full count or cycle count by zone/SKU; blind count; variance approval; adjustment entries | 4 |
| WMS-10 | Adjustments and write-offs | Damage, loss, expiry, found stock — with reason, approval and audit trail | 4 |
| WMS-11 | Expiry control | First-expired-first-out picking; near-expiry report; block expired stock | 4 |
| WMS-12 | Slotting suggestions | Recommend moving fast-selling items nearer to packing and grouping items often ordered together, based on order history | 5 |
| WMS-13 | Bundles and kits | A sellable product made of several SKUs; assemble and break down | 4 |
| WMS-14 | Merchant stock portal | Merchants see their stock, movements, inbound status and alerts, and download reports | 4 |

### 8.15 Fulfillment (`FUL`)

| ID | Function | Description | Phase |
|---|---|---|---|
| FUL-01 | Stock reservation | An incoming order reserves stock immediately. Orders with no stock are held as back-orders and released when stock arrives | 4 |
| FUL-02 | Multi-channel stock sync | Available quantity is pushed to every connected store in near real time so the last piece cannot be sold twice. Optional safety buffer per channel | 4 |
| FUL-03 | Warehouse choice | When stock is in several warehouses, pick the one nearest the consignee or with complete stock | 4 |
| FUL-04 | Pick lists | Single-order picking, batch picking (many orders, one walk), and wave picking by cut-off time or line. Paper or on the warehouse app, in walking order | 4 |
| FUL-05 | Pick confirmation | Scan bin and item; shortages reported on the spot and re-allocated | 4 |
| FUL-06 | Packing station | Scan order → scan each item to verify → choose packaging → weigh → label prints automatically → shipment is created and enters the delivery flow at `AT_HUB` | 4 |
| FUL-07 | Packing materials | Stock and consumption of boxes, bags and fillers; charged to merchant if configured | 4 |
| FUL-08 | Fulfillment billing | Storage fees (per bin, per pallet, per cubic metre, per item — per day), receiving fees, pick fees (per order + per item), packing fees, material fees, return-to-stock fees. Rated per warehouse, merchant or product category; added to the merchant's invoice | 4 |
| FUL-09 | Fulfillment performance | Order-to-ship time, pick accuracy, orders shipped by cut-off, picker productivity | 4 |

### 8.16 Integrations and API (`INT`)

| ID | Function | Description | Phase |
|---|---|---|---|
| INT-01 | Public REST API | Create/cancel/track shipments, price and coverage check, labels, pickup requests, merchants, settlements. Key-based authentication per merchant or tenant, rate limits, sandbox environment, interactive documentation | 2 |
| INT-02 | Webhooks | Tenants and merchants register URLs to receive status changes, COD collected, settlement paid. Signed payloads, automatic retries, delivery log | 2 |
| INT-03 | Salla | Connect a Salla store: import paid/COD orders, push tracking number and status back | 1 (shipping rates at checkout: 3) |
| INT-04 | Zid | Same for Zid | 1 |
| INT-05 | Shopify | Same for Shopify (public app) | 3 |
| INT-06 | WooCommerce | Plugin | 3 |
| INT-07 | SMS providers | Pluggable: tenant enters its own provider credentials (local Saudi providers and Twilio) or buys message credit from Masar | 1 |
| INT-08 | WhatsApp Business | Template messages through an official provider | 2 |
| INT-09 | Maps and geocoding | Google Maps for geocoding, routing and navigation hand-off; Saudi National Address lookup for short codes | 1 |
| INT-10 | Payment gateways | Payment links and card collection at the door (Moyasar, HyperPay, Tap, Tabby/Tamara for instalments); subscription billing for Masar itself | 3 (door) / 1 (subscription) |
| INT-11 | Third-party carriers | Connectors to hand shipments to external couriers (SMSA, Aramex, SPL, J&T, DHL and aggregators) | 3 |
| INT-12 | Accounting systems | See FIN-07 | 3 |
| INT-13 | Marketplace orders | Amazon.sa and Noon seller orders for fulfillment merchants | 5 |
| INT-14 | Excel/Google Sheets | Scheduled import from a shared sheet for small merchants | 3 |

### 8.17 Reports and analytics (`RPT`)

| ID | Function | Description | Phase |
|---|---|---|---|
| RPT-01 | Operations dashboard | Today: created, picked up, at hub, out for delivery, delivered, failed, returned; delivery success rate; first-attempt success rate; on-time rate; ageing | 1 |
| RPT-02 | Standard reports | Shipments (detailed and summary), by merchant, by zone, by driver, by hub, by service; failed-attempt reasons; returns; ageing; pickups | 1 |
| RPT-03 | Finance reports | COD reconciliation, merchant balances, settlements, invoices, driver shortages, revenue by merchant/zone/service | 1 (COD) / 2 (rest) |
| RPT-04 | Driver reports | Productivity, success rate, cash, distance, rating | 2 |
| RPT-05 | Merchant dashboard | In the portal: the merchant's own volumes, success and return rates, average delivery time, COD pending and paid, top cities | 2 |
| RPT-06 | Inventory reports | Stock on hand, movements, ageing, expiry, turnover, count variances | 4 |
| RPT-07 | Export and schedule | Every report exports to Excel/CSV/PDF and can be emailed on a schedule | 1 (export) / 2 (schedule) |
| RPT-08 | Report builder | Choose columns, filters and grouping; save and share | 5 |
| RPT-09 | SLA monitoring | Define targets per service type; breaches listed with cause | 3 |
| RPT-10 | Forecasting | Predict volume by zone and day to plan drivers; flag merchants and consignees with high refusal risk | 5 |

### 8.18 Support (`SUP`)

| ID | Function | Description | Phase |
|---|---|---|---|
| SUP-01 | Tickets | Merchant or staff opens a ticket on a shipment (where is it, change address, complaint, claim); assignment, priority, internal notes, attachments, response-time targets | 2 |
| SUP-02 | Shipment 360 view | One page for support: timeline, every scan, map of where each event happened, POD, calls made by the driver, messages sent to the consignee, money entries, tickets | 1 |
| SUP-03 | Change requests | Merchant-requested edits after pickup (address, phone, COD amount, reschedule, cancel) queue for approval | 1 |
| SUP-04 | Announcements | Tenant posts notices to merchants and drivers | 2 |

### 8.19 Platform administration (`PLT`) — Masar's own team

| ID | Function | Description | Phase |
|---|---|---|---|
| PLT-01 | Tenants | List, search, status (trial / active / past due / suspended), usage, plan | 1 |
| PLT-02 | Plans and pricing | Define plans: price, included shipments, users, drivers, modules; overage rates; trials; coupons | 1 |
| PLT-03 | Subscription billing | Recurring card charges, invoices, failed-payment retries, suspension after grace period | 1 |
| PLT-04 | Feature flags | Enable modules per tenant or plan | 1 |
| PLT-05 | Support access | Enter a tenant's account to help, only with the tenant's time-limited consent, fully audited | 2 |
| PLT-06 | Geography library maintenance | Maintain the shared countries/cities/districts data | 1 |
| PLT-07 | Platform health | Usage, errors, queue backlogs, message delivery rates | 2 |

---

## 9. Data model

Every table except the platform tables carries `tenant_id`. Main entities and how they relate:

```
tenant ─┬─ user ── role ── permission
        ├─ hub ─┬─ zone ── line ── (default driver, vehicle)
        │       └─ cash_handover, bank_deposit
        ├─ merchant ─┬─ merchant_user
        │            ├─ pickup_address
        │            ├─ price_plan ── rate, surcharge
        │            ├─ settlement ── settlement_line
        │            ├─ invoice ── invoice_line
        │            └─ product (SKU) ── stock_item ── stock_movement
        ├─ consignee ── address
        ├─ order ── order_line
        │     └─ shipment ─┬─ parcel
        │                  ├─ shipment_event      (immutable status history)
        │                  ├─ task ── attempt ── proof_of_delivery
        │                  ├─ charge              (delivery fee, COD fee, …)
        │                  ├─ cod_collection ── payment (cash / card / link)
        │                  └─ return_of → shipment (link to original)
        ├─ driver ── vehicle
        │     └─ run ── run_stop → task
        ├─ transfer ── bag ── parcel
        ├─ ledger_account ── ledger_entry        (double entry; all money)
        ├─ warehouse ── location (bin)
        │     ├─ inbound_notice ── receipt
        │     └─ pick_list ── pick_line ── pack
        ├─ notification_template ── notification_log
        ├─ integration_connection ── webhook_endpoint ── webhook_delivery
        ├─ ticket ── ticket_message
        └─ audit_log
platform: plan, subscription, platform_invoice, feature_flag, geo_country/region/city/district
```

Key design rules:

- **Shipment events and ledger entries are append-only.** The current status and current balances are derived from them (and cached for speed).
- **Money is stored as integers in the smallest currency unit** with a currency code; never floating point.
- **Ledger accounts** exist per driver (cash in hand), per hub (cash at cashier), per merchant (payable), plus revenue, tax and bank accounts. COD collection, handover, deposit and settlement are each a balanced pair of entries.
- **Addresses** store the raw text typed, the structured parts (city, district, National Address code), coordinates, and the zone resolved at creation.
- **Prices are snapshotted** on the shipment as individual charge lines, so later plan changes never alter history.
- **Soft deletion** only; nothing a tenant has transacted on is physically removed.

---

## 10. Non-functional requirements

| Area | Requirement |
|---|---|
| **Tenant isolation** | Enforced by row-level security in the database plus application checks; automated tests try to read across tenants on every release |
| **Security** | Passwords hashed with a modern algorithm; optional two-step login; sessions revocable; API keys hashed and scoped; all traffic encrypted; uploads virus-scanned; rate limiting on login and public endpoints |
| **Privacy** | Consignee data is personal data. Hosting inside Saudi Arabia (or a region permitted for the tenant), retention periods configurable, masking of phone numbers by role, data-subject export and deletion. Requirements of the Saudi Personal Data Protection Law to be confirmed with legal counsel |
| **Languages** | Arabic and English for every screen, label, message template and PDF. Full right-to-left layout. Names of places, reasons and products stored in both languages. Hijri dates shown optionally beside Gregorian |
| **Numbers and money** | Multi-currency per tenant country (SAR, AED, KWD, BHD, OMR, QAR, JOD, EGP…) with correct decimal places; Western or Arabic-Indic digits by preference |
| **Performance** | Lists of 100,000+ shipments filter in under 2 seconds; a hub scan responds in under 300 ms; a bulk upload of 5,000 rows completes in under 1 minute; the driver app opens to the task list in under 2 seconds |
| **Scale target (year 1)** | 500 tenants, 5,000 drivers online, 300,000 shipments a day, location pings every 10–15 seconds per online driver |
| **Availability** | 99.9% monthly; no planned downtime during 08:00–23:00 Riyadh time; peak-season load tests before Ramadan and White Friday |
| **Offline** | Driver and hub apps queue actions for at least a full shift without signal |
| **Auditability** | Every create/update/delete on business data logged with user, time, device, before and after |
| **Backups** | Continuous database backup with point-in-time recovery; restore tested monthly |
| **Accessibility** | Keyboard-operable console; scan-first workflows usable without a mouse; colour is never the only indicator; large touch targets in the driver app |
| **Devices** | Console: current Chrome, Edge, Safari, Firefox. Driver app: Android 8+ including low-end phones; iOS 15+ |

---

## 11. Architecture and technology

Confirmed on 2026-12-03.

| Layer | Choice | Reason |
|---|---|---|
| Structure | One codebase (monorepo), one backend application organised into modules matching section 8 | Simple to build and deploy with a small team; modules can be split out later if scale demands |
| Backend | TypeScript on Node.js (NestJS) | Same language across backend, web and mobile; strong typing for the money logic |
| Database | PostgreSQL with PostGIS | Row-level security for tenants; geographic queries for zones and coverage |
| Cache, queues | Redis with a job queue (BullMQ) | Notifications, bulk imports, webhooks, settlements, report generation |
| Location stream | Driver positions written to Redis for the live map and batched into a time-partitioned table for history | Keeps high-frequency writes off the main tables |
| Web apps | Next.js + React, component library with built-in right-to-left support | Console, merchant portal, tracking page and platform admin share components |
| Mobile | React Native (Expo) with a local database for offline | One codebase for Android and iOS; shared types with the backend |
| Real time | WebSockets for dispatch board, live map and notifications | |
| Files | Object storage for POD photos, signatures, labels, documents, with expiring links | |
| Search | PostgreSQL full-text and trigram indexes first; dedicated search engine only if needed | |
| PDFs | Server-rendered HTML to PDF for labels, manifests, invoices; ZPL for thermal printers | |
| Hosting | A cloud region inside Saudi Arabia, containerised, infrastructure as code | Data residency |
| Quality | Automated tests weighted towards the status machine, pricing and the ledger; staging environment; error tracking and metrics from day one | |

---

## 12. Delivery phases

Each phase ends with something a customer can use. Durations assume a small dedicated team and are estimates, not commitments.

### Phase 1 — Delivery core, COD and store connections (the product people pay for) · about 15–17 weeks

**Included:** ACC-01–03, 05–07, 09 · NET-01–09 · MER-01–06 · ORD-01–09 · PRC-01–05, 08, 09 · PKP-01–03, 05, 06 · HUB-01, 03, 06 · DSP-01–05, 08 · DRV-01, 03–05, 07, 09–14, 19 (Arabic/English) · TRK-01, 04 (SMS) · COD-01–03, 07, 08, 11 · RET-01–04 · FLT-01, 02 (basic) · RPT-01, 02, 03 (COD), 07 (export) · SUP-02, 03 · INT-03, 04 (order import and status push-back), 07, 09, 10 (subscription) · PLT-01–04, 06

**A tenant can:** sign up, set up hubs/zones/lines/prices, onboard merchants, receive shipments singly, by Excel, or automatically from merchants' Salla and Zid stores, print labels, pick up, sort, dispatch by line, deliver with proof, handle failures and returns, collect COD, reconcile drivers' cash, settle merchants, and see operational and COD reports. Works for both Mode A and Mode B.

**Done when:** the pilot customer runs one full week of real deliveries with the COD reconciliation report balancing to zero unexplained difference.

### Phase 2 — Control, communication and compliance · about 8–10 weeks

Roles editor, branding and custom domain; public API and webhooks; WhatsApp and email; live tracking, consignee self-service, PIN, ratings; live map; bagging and hub-to-hub transfers; weighing; exception desk; surcharges, discounts, plan versions, driver pay; invoices and Saudi e-invoicing; deposits, disputes, claims, driver payouts, finance dashboard; reverse pickups and exchanges; partial delivery; tickets; driver performance; scheduled reports; hub app.

### Phase 3 — Integrations, fleet and smarter dispatch · about 8–10 weeks

Shopify, WooCommerce, shipping rates at Salla/Zid checkout; orders without shipments, confirmation calls; route optimisation, time-slots, alerts; third-party carriers; payment at the door (card, link, instalments) and prepaid wallet; full fleet module (documents, maintenance, fuel, inspections, shifts); accounting exports; SLA monitoring; single sign-on; more driver-app languages.

### Phase 4 — Warehouse and fulfillment · about 12–14 weeks

All `WMS` (except slotting) and `FUL` functions, return-to-stock, inventory reports, merchant stock portal, warehouse app.

### Phase 5 — Intelligence and reach · ongoing

Slotting suggestions, auto-dispatch, forecasting and refusal-risk scoring, report builder, marketplace integrations, vehicle GPS devices, additional countries.

---

## 13. Assumptions and open questions

### Assumptions I made (tell me if any is wrong)

1. The first paying customers are small-to-medium delivery companies (5–100 drivers) and merchants with 3–50 drivers, in Saudi Arabia.
2. Most shipments are COD, and cash is still the main method at the door.
3. Drivers use their own or company Android phones; no dedicated scanners in phase 1.
4. You will sell by subscription, self-service sign-up plus assisted onboarding.
5. One company (yours) operates the platform; no white-label resale of Masar itself to other software vendors.

### Questions that need your answer before or during phase 1

| # | Question | Why it matters |
|---|---|---|
| 1 | **Product name and domain?** | Branding, app store listings, email sender |
| 2 | **Pilot customer (you have one):** is it a delivery company (Mode A) or a merchant with its own fleet (Mode B)? Roughly how many drivers, hubs and shipments a day? Which store platform do its merchants use? | Sets which mode is polished first and what the first test week looks like |
| 3 | **Team and budget:** will I be building this with you alone in this repository, or is there a development team? | Decides how the work is sliced and how fast phases can run |
| 4 | **Hosting account:** do you already use a cloud provider? | Data residency in Saudi Arabia narrows the choice |
| 5 | **Subscription pricing** for Masar (plans and amounts)? | Needed for PLT-02; can be placeholder values at first |
| 6 | **Salla and Zid partner accounts:** publishing a connector requires a developer/partner account with each platform, in your company's name | I cannot register these; approval can take time, so it should start early |
| 7 | **Legal/compliance advisor** for e-invoicing and data protection? | I have specified these at a functional level only; the exact rules must be confirmed by a qualified person |

### Risks

- **COD accuracy** is where products like this lose customer trust. Mitigation: ledger design, reconciliation report in phase 1, heavy automated testing.
- **Address quality** in the region is poor. Mitigation: district library with aliases, map pins, consignee self-correction link, National Address codes.
- **Scope**: the full specification is roughly a year of work for a small team. Mitigation: phase 1 is deliberately narrow, and each phase is independently sellable.
- **Driver adoption**: if the app is slower than paper, drivers will not use it. Mitigation: scan-first design, offline mode, field testing with real drivers before launch.
