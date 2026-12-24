import { type Vehicle, type Filters } from './src/types'
import {
  SITES,
  DURATIONS,
  TYPES,
  baysFor,
  HALF_HOUR,
  HOUR,
  lastSlot,
  firstSlot,
} from './shared/parking'

export class ParkingError extends Error {
  constructor(
    public code: number,
    message: string,
  ) {
    super(message)
  }
}
function validate({ site, kind, start, hours }: Filters, now: number) {
  if (!SITES.some((row) => row.id === site) || !TYPES.includes(kind))
    throw new ParkingError(400, 'Choose a location and vehicle type.')
  if (!DURATIONS.includes(hours) || hours > 2)
    throw new ParkingError(400, 'Choose a stay of 1 or 2 hours.')
  if (
    !Number.isSafeInteger(start) ||
    start < firstSlot(now) ||
    start > lastSlot(now) ||
    start % HALF_HOUR !== 0
  )
    throw new ParkingError(400, 'Choose a future half-hour arrival within seven days.')
}

// Match the local sample market maps, without creating synthetic accounts.
function occupied(site: string, kind: Vehicle) {
  const patterns = [
    [0, 2, 5, 6, 9, 12, 15],
    [1, 3, 6, 8, 9, 11, 14, 15],
    [1, 4, 7, 8, 10, 13],
  ]
  const hash = Array.from(site).reduce((h, c) => (31 * h + c.charCodeAt(0)) | 0, 0)
  const names = baysFor(kind)
  return new Set(patterns[((((hash % 3) + 3) % 3) + TYPES.indexOf(kind)) % 3].map((i) => names[i]))
}
export async function availability(db: D1Database, f: Filters) {
  validate(f, Date.now())
  const taken = occupied(f.site, f.kind)
  const rows = await db
    .prepare('SELECT DISTINCT bay FROM slots WHERE site=? AND stamp>=? AND stamp<?')
    .bind(f.site, f.start, f.start + f.hours * HOUR)
    .all<{ bay: string }>()
  for (const { bay } of rows.results) taken.add(bay)
  return { amount: 0, bays: baysFor(f.kind).map((id) => ({ id, available: !taken.has(id) })) }
}
export async function list(db: D1Database, owner: string) {
  return (
    await db
      .prepare(
        `SELECT id,site,kind,bay,plate,start_at AS start,end_at AS "end",
    0 AS amount,status,NULL AS payment FROM bookings WHERE owner=?
    ORDER BY created DESC LIMIT 100`,
      )
      .bind(owner)
      .all()
  ).results
}
export async function reserve(
  db: D1Database,
  owner: string,
  f: Filters & { plate: string; bay: string },
) {
  const now = Date.now()
  validate(f, now)
  const { site, kind, bay, start, hours } = f
  if (Object.keys(f).some((k) => !['site', 'kind', 'bay', 'start', 'hours', 'plate'].includes(k)))
    throw new ParkingError(400, 'Unexpected booking field.')
  if (!baysFor(kind).includes(bay)) throw new ParkingError(400, 'Select a valid bay.')
  if (occupied(site, kind).has(bay)) throw new ParkingError(409, 'This bay is already occupied.')
  const plate = typeof f.plate === 'string' ? f.plate.toUpperCase().replace(/[ -]/g, '') : ''
  if (!/^[A-Z0-9]{5,12}$/.test(plate))
    throw new ParkingError(400, 'Enter 5–12 letters or digits for your demo vehicle.')
  const id = crypto.randomUUID(),
    end = start + hours * HOUR
  const add = db
    .prepare(
      `INSERT INTO bookings (id,owner,site,kind,bay,plate,start_at,end_at,status,created)
    SELECT ?,?,?,?,?,?,?,?,'reserved',? WHERE
    (SELECT COUNT(*) FROM bookings WHERE owner=? AND status='reserved' AND end_at>?) < 10`,
    )
    .bind(id, owner, site, kind, bay, plate, start, end, now, owner, now)
  // D1 runs a batch atomically. A single conflicting cell rolls back the booking
  // and any earlier cells. A cap rejection leaves no source row for the slots.
  const claim = db.prepare(`INSERT INTO slots (site,bay,stamp,owner,plate,booking)
    SELECT site,bay,?,owner,plate,id FROM bookings WHERE id=?`)
  const queries = [add]
  for (let t = start; t < end; t += HALF_HOUR) queries.push(claim.bind(t, id))
  try {
    const [insert] = await db.batch(queries)
    if (!insert.meta.changes) throw new ParkingError(409, 'You already have 10 active reservations.')
  } catch (err) {
    if (err instanceof ParkingError) throw err
    const detail = err instanceof Error ? err.message + ' ' + String(err.cause) : ''
    if (/UNIQUE constraint failed|SQLITE_CONSTRAINT_UNIQUE|SQLITE_CONSTRAINT_PRIMARYKEY/i.test(detail))
      throw new ParkingError(
        409,
        detail.includes('slots.owner')
          ? 'This vehicle already has a booking at that time.'
          : 'That bay was just taken. Choose another bay or time.',
      )
    throw err
  }
  return { id, site, kind, bay, plate, start, end, status: 'reserved', amount: 0, payment: null }
}
export async function cancel(db: D1Database, owner: string, id: string) {
  const [changed] = await db.batch([
    db
      .prepare(
        "UPDATE bookings SET status='cancelled' WHERE id=? AND owner=? AND start_at>? AND status='reserved'",
      )
      .bind(id, owner, Date.now()),
    db
      .prepare(
        "DELETE FROM slots WHERE booking=? AND owner=? AND EXISTS (SELECT 1 FROM bookings WHERE id=? AND owner=? AND status='cancelled')",
      )
      .bind(id, owner, id, owner),
  ])
  if (!changed.meta.changes)
    throw new ParkingError(409, 'Only your own upcoming reservations can be cancelled.')
  return { id, status: 'cancelled' }
}
