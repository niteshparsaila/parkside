# Parkside

Parkside is a short-stay parking demo for busy Indian markets. A driver chooses a market, an arrival time and a bay for a car or bike. Each reservation lasts one or two hours and is free. The locations and bays are illustrative. A booking does not reserve space on a real street.

## Parking rules

- The catalogue covers 16 locations in 11 cities.
- Cars use rows A and B. Bikes use C and D. Each row has eight bays.
- Arrivals fall on the hour or half-hour, in India Standard Time.
- Drivers can choose today or any of the next seven calendar days. A stay can cross midnight.
- The 15-minute grace period does not extend a reservation. Two hours is the maximum selectable duration.

## Run the rule tests

Use Node.js 24.12 or newer. Open the repository in VS Code and run the following command in its terminal. The tests use the built-in Node test runner and require no npm packages or keys.

```sh
node --test tests/parking.test.mjs
```

## Source guide

| Path | Purpose |
| --- | --- |
| `parking/shared/parking.ts` | Market catalogue, booking windows, durations and bay layout |
| `parking/shared/scenarios.ts` | Labels for simulated payment events |
| `parking/src/types.ts` | Types shared by the booking interface and API |
| `tests/parking.test.mjs` | Checks for market IDs, bay layout, pricing and time boundaries |

To add a market, append an entry with a unique permanent ID, name, road and city to `SITES` in `parking/shared/parking.ts`. Keep existing IDs stable so saved bookings still refer to the correct market.

## Release plan

The first release contains the shared rules and tests. The next releases add the booking API and database, then the React interface, followed by policy search, payment simulations and the hosted demo. Use fictional vehicle numbers when trying the demo. Keep private keys, local databases and environment files outside Git.
