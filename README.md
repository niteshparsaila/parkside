# Parkside

Parkside is a short-stay parking demo for busy Indian markets. A driver chooses a market, an arrival time and a bay for a car or bike. The example reservations are free and have no effect on real street parking. Use fictional vehicle numbers such as `DEMO123`.

The React interface uses Vinext and a Cloudflare Worker with a D1 database. You can browse without signing in. The local preview simulates one signed-in driver. Hosted sign-in uses ChatGPT Sites.

## Run Parkside on macOS

Install Node.js 24.12 or newer with npm. Open the repository in VS Code, choose **Terminal → New Terminal** and run these commands from the repository root in zsh.

```zsh
npm ci
npm run db:local
npm run dev
```

If Wrangler asks to apply the local migration, confirm it. Running the migration command again skips previously applied migrations. The database persists in the ignored `.wrangler/state/` directory. No Docker, cloud login, API keys or environment files are required for the local preview.

Open [Parkside on localhost](http://127.0.0.1:5196/) and leave the terminal running. Use **Control-C** to stop the server.

## Try a reservation

1. Choose **Car** or **Bike**, a location, a date and an arrival time. Select a one- or two-hour stay.
2. Choose a free bay on the map. The check mark and booking summary show the selected bay. Use the expand button for a larger map.
3. Click **Sign in to book**. Local sign-in returns to your selection automatically. The page checks availability again before you book.
4. Enter a fictional vehicle number such as `DEMO123` and click **Book bay**. The new reservation appears in **My bookings**.
5. For an upcoming stay, select **Cancel booking** and confirm to release the bay. Select your profile in the header to sign out.

The map refreshes every ten seconds while the page is visible and when you return to it. If another driver takes your selected bay, choose a new one. The server checks availability when it receives a booking.

## Check the running app

In a second terminal in the same folder, run the following checks.

```zsh
curl -fsS http://127.0.0.1:5196/api/ready
npm run test:api
```

Readiness returns `{"ready":true}`. The API test signs in with the local demo identity, checks access controls, sends 12 concurrent requests for one bay, verifies the winner after a new sign-in, and cancels its reservations. Cancelled test records stay in local history.

For the optional browser tests, install Chromium once and run the test command while the server is running.

```zsh
npx playwright install chromium
npm run test:ui
```

These tests use local browser sessions at desktop and phone widths. They check the sign-in return page, selection of an overnight slot, saved bookings, cancellation and sign-out. The local preview shares one demo driver across tabs.

## Check the build and database rules

These commands run independently of the preview. The database tests apply the SQL migration to an isolated, temporary D1 database. They use two separate driver IDs to check booking ownership and cancellation.

```zsh
npm run typecheck
npm test
npm run build
```

## Parking rules

- The catalogue covers 16 locations in 11 cities.
- Cars use rows A and B. Bikes use C and D. Each row has eight bays.
- Arrivals fall on the hour or half-hour in India Standard Time. Choose today or any of the next seven calendar days. A stay can cross midnight.
- A reservation lasts one or two hours. The 15-minute grace period does not extend the reservation.
- A driver can hold up to ten active reservations. Cancellation is available until the scheduled start.

## API

| Method and path | Access | Result |
| --- | --- | --- |
| `GET /api/ready` | Public | Checks the local or hosted slot table |
| `GET /api/availability` | Public | Returns the price and availability of the 16 bays for one vehicle type |
| `GET /api/bookings` | Signed in | Lists the current driver’s 100 most recent bookings |
| `POST /api/bookings` | Signed in | Creates a reservation and returns HTTP 201 |
| `POST /api/bookings/{id}/cancel` | Signed in | Cancels an upcoming reservation owned by the current driver |

Availability accepts `site`, `kind`, `start` and `hours` as query parameters. Use a market ID, `car` or `bike`, a future UTC timestamp in milliseconds on a half-hour boundary, and a duration of 1 or 2. To reserve, send those fields in a JSON object with `bay` and `plate`. For cancellation send `{}`. POSTs require the same site origin, the signed-in cookie, `Content-Type: application/json` and `X-Parkside: booking-demo`. The server derives the driver ID from the session.

Each reservation claims two or four half-hour slots in a single D1 transaction. Unique keys prevent two drivers from holding the same bay at the same time and prevent a driver from booking one vehicle at overlapping times across markets. A conflict rolls back every slot in that request and returns HTTP 409. A stay can start at the exact time another ends. Cancellation releases the slots and preserves the booking history.

## Source guide

| Path | Purpose |
| --- | --- |
| `parking/shared/parking.ts` | Market catalogue, booking windows, durations and bay layout |
| `parking/shared/scenarios.ts`, `parking/src/types.ts` | Simulation labels and shared types |
| `app/page.tsx`, `app/layout.tsx` | Page, metadata and initial sign-in state |
| `parking/src/main.tsx` | Navigation, account, booking history and cancellation |
| `parking/src/Find.tsx`, `parking/src/Lot.tsx` | Location, date and duration controls, bay map and reservation form |
| `parking/src/ui.tsx`, `parking/src/BayArt.tsx` | Dialogs, India time formatting, API requests and vehicle illustrations |
| `parking/src/*.css`, `app/globals.css`, `public/` | Responsive styles, logo and bundled DM Sans font with its license |
| `parking/server.ts` | Validation, sample occupancy and transactional database operations |
| `app/api/[...path]/route.ts` | HTTP endpoints and request checks |
| `app/chatgpt-auth.ts` | Sites identity and sign-in helpers |
| `db/schema.ts`, `drizzle/` | Drizzle schema, migration metadata and SQL |
| `tests/` | Rule tests, D1 ownership checks, API and browser tests |

To add a market, append an entry with a unique permanent ID, name, road and city to `SITES` in `parking/shared/parking.ts`. Preserve existing IDs for earlier bookings. For database changes, run `npm run db:generate`, review the new migration, and apply it locally with `npm run db:local`. Preserve previously applied migrations.

The hosted Worker relies on ChatGPT Sites to authenticate visitors and supply trusted identity headers. Only run the local preview on loopback. Keep local credentials, databases and environment files out of Git.
