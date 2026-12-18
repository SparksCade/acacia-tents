# Acacia Tents & Events — booking and hire system

Back-office system for Acacia Tents & Event Planners, Garissa: quotes, bookings with live stock availability, deposits and M-Pesa payments, dispatch and returns.

Built on the MERN stack: **MongoDB, Express, React (Vite), Node 20+**.

## Public website

- `/` home page: services, packages, how booking works, gallery, contact
- `/hire`: clients pick a date and guests, see availability words (Available / Few left / Call us) that account for every booking that day, and build an event list. No prices are shown
- `/request`: send the list with name, phone, venue and notes; it arrives as a Website enquiry in *Call back*
- `/q/<link>`: the client's private quote page: view, download PDF, accept (holds items for 3 days)
- Staff app is at `/admin`. Owner manages gallery photos and packages on *Website*, item photos and *Show online* on *Prices & stock*
- Branded PDF quotation, booking confirmation and receipt, each with a QR code to the client's online page, the chosen look's reference photos, and a DEPOSIT RECEIVED / PAID IN FULL stamp when it applies. Staff-only crew **job sheet** (Print job sheet in the booking): venue, crew, look, item checklist with Loaded / Set up boxes, Back / Damaged columns, and handover and return signatures; *Share PDF on WhatsApp* uses the phone's share sheet
- Business details and terms for documents: `server/src/config/business.js` (placeholders marked)

### Looks and media

- Home page: short muted video at the top (phones: full background), *Choose a look* gallery with tap-to-play clips, *Trusted for big events* strip
- *I want this look* adds the look and its package to the client's request; staff see the look and reference photos on the booking and can set it in the quote builder
- Media from the business's own videos is in `client/public/media` (clips compressed to under 1.3 MB each; client names on welcome boards blurred or cut out)
- Décor items from the videos (red carpet, grass floor, chandeliers, flower stands, arches, sofa, gold/ghost/cross-back chairs, draping, fans) can be hired alone or in the look packages. New catalogue entries are added on server start, insert-only, so owner edits are never overwritten

### Running safely

- **Settings** (owner): business name, phones, WhatsApp, location, how clients pay (Paybill/Till) and terms. PDFs, the website and quote pages use them straight away
- **Backup** (owner): *Settings → Download backup* (with or without photos). The Today screen reminds the owner after 7 days. Restore into a database with `npm run restore --prefix server -- backup.json --yes` (add `--replace` to wipe first)
- **Sign-in**: 5 wrong passwords lock that phone and device for 15 minutes; everyone can change their own password in Settings
- **New-request alerts**: the staff app checks every minute and shows a badge on Today, a sound and a pop-up. Optional SMS through Africa's Talking: set `AT_USERNAME`, `AT_API_KEY` and `ALERT_PHONES` (comma-separated) in Render; `AT_SENDER_ID` if you have one
- **Packages**: owner creates packages and edits their contents (quantity, or per guest) on the Website screen

### Brand

- Logo: an acacia tree spreading over two pagoda tents with a gold scalloped valance. Files in `client/public/brand/` (SVG mark, 512 px PNG, horizontal light and dark). Colours: acacia green `#0f3f2e`, gold `#f2b705`, white, sage `#5c9e79`. Type: Inter Tight 700 + Inter
- The same mark is drawn into every PDF, the website and staff headers, icons and the link-preview image. An uploaded logo in Settings replaces it

## What works now (Phase 1 core)

- Staff sign-in with roles: owner, booking, store, crew_lead, catering, accountant
- Catalogue of tents, chairs, tables, sound, TVs, podiums, decor, generators and catering, with packages
- Quote builder: live price and stock check as you type, packages, transport, discount, WhatsApp message
- Booking workflow: enquiry → quoted → tentative (3-day hold) → confirmed → dispatched → set up → returned → closed, plus lost and released
- No double-booking: availability counts every holding booking per day, including the setup day before
- Confirming needs a 50% deposit, an LPO number, or an owner override
- Payments: M-Pesa (code checked, no duplicates), cash, bank, cheque; never deleted, only reversed
- Load-out checklist, damage and missing items charged at replacement cost
- Dashboard: today's jobs, call-backs, money received this month, balances owed
- Stock view for any date
- Month calendar of bookings
- Prices & stock screen: owner edits names, prices, quantities, replacement costs and minimum levels, adds items and hides old ones; store keeper updates counts only; warning when a count drops below what is already booked
- Edit a quote or held booking (owner can edit confirmed ones), with the same live stock check
- Staff screen (owner): add logins with roles, switch them off, reset passwords; keep the crew list with daily rates
- Assign crew to a job, mark the lead and attendance, with a warning when someone is already on another job those dates
- Expired tentative holds are released automatically

All prices and quantities start as **placeholders** from the spec. The owner changes them on the *Prices & stock* screen. The business rules (deposit %, extra-day rate, hold days, transport per km) live in `server/src/lib/pricing.js`.

## Run it locally

You need Node 20+ and MongoDB (local, or a free MongoDB Atlas cluster).

```bash
# API
cd server
cp .env.example .env        # set MONGODB_URI, JWT_SECRET, owner phone and password
npm install
npm run seed                # loads the catalogue, packages and the owner login
npm run dev                 # http://localhost:4000

# Web app (second terminal)
cd client
npm install
npm run dev                 # http://localhost:5173, proxies /api to the server
```

Sign in with the owner phone and password from `.env`, then add staff with `POST /api/users`.

## Put it online (Render + MongoDB Atlas)

One Render web service runs the API and serves the web app.

1. **MongoDB Atlas:** in your cluster, open *Database Access* and make a user with a password. Open *Network Access* and add `0.0.0.0/0` (Render's free plan has no fixed IP). Copy the connection string from *Connect → Drivers*, put the password in it, and add the database name before the `?`, for example `...mongodb.net/acacia?retryWrites=true&w=majority`.
2. **Render:** *New → Blueprint*, pick this repo. Render reads `render.yaml`. Fill in:
   - `MONGODB_URI`: the Atlas connection string
   - `SEED_OWNER_PHONE`: the owner's phone, used to sign in
   - `SEED_OWNER_PASSWORD`: the owner's first password (8+ characters)
   
   Or, with an existing web service: Build command `npm run build`, Start command `npm start`, and the same environment variables plus `JWT_SECRET` (any long random text) and `TZ=Africa/Nairobi`.
3. Auto-deploy: Render rebuilds on every push to `main` once its GitHub app can see this repo (Render → Account settings → GitHub → Configure → Repository access).
4. Open the service's `.onrender.com` link and sign in with the owner phone and password. On first start the server loads the catalogue and creates the owner login by itself.

If the page doesn't open, check the service's *Logs* on Render: `Connected to MongoDB` means the database link works; an `authentication failed` or `timed out` error points to the Atlas user/password or Network Access. The free plan sleeps after 15 minutes idle, so the first visit can take about a minute.

## Tests

```bash
cd server && npm test
```

The tests cover the stock availability, pricing and workflow rules.

## Project layout

```
server/
  src/lib/          dates, pricing, availability, workflow (pure, tested)
  src/models/       Mongoose models: User, Staff, Item, Package, Client, Booking, Payment, Expense
  src/routes/       REST API
  src/services/     booking helpers that talk to the database
  src/jobs/         background job: release expired holds
  test/             node:test unit tests
client/
  src/pages/        Dashboard, Calendar, Bookings (+ detail, crew), QuoteBuilder (new + edit), Stock, Payments, Staff
```

## API summary

| Method | Path | Who |
| --- | --- | --- |
| POST | /api/auth/login | anyone |
| GET | /api/dashboard | staff |
| GET, POST, PATCH | /api/items | read: staff · edit: owner (store keeper: counts only) |
| GET, POST | /api/packages | read: staff · create: owner |
| GET, PATCH | /api/clients | staff |
| GET, POST | /api/bookings | read: staff · create: booking |
| POST | /api/bookings/check | staff: price and stock check without saving |
| PATCH | /api/bookings/:id | booking (owner once confirmed) |
| POST | /api/bookings/:id/status | staff, rules enforced |
| POST | /api/bookings/:id/lines/:lineId | store, crew_lead: loaded, returned, damaged |
| POST | /api/bookings/:id/crew | booking, crew_lead: crew, lead, attendance |
| GET, POST, PATCH | /api/users | owner |
| GET, POST, PATCH | /api/staff | read: staff · edit: owner |
| GET, POST | /api/payments | booking, accountant |
| POST | /api/payments/:id/reverse | accountant |
| GET | /api/stock?date=YYYY-MM-DD | staff |

## Next (from the spec roadmap)

- Phase 2: M-Pesa Daraja STK push and auto-matching, automatic WhatsApp/SMS receipts and reminders, invoices and LPOs
- Phase 3: catering shopping lists, crew pay, profit per event, portfolio gallery, public date-check page
- Offline checklists (PWA), crew pay report from attendance
