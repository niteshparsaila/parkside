import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, before, test } from 'node:test'
import { getPlatformProxy } from 'wrangler'
import { availability, cancel, list, reserve } from '../parking/server.ts'
import { firstSlot, HALF_HOUR, HOUR, lastSlot, SITES } from '../parking/shared/parking.ts'

// Use the real D1 emulator with no persistent or remote bindings. Two test
// owners let us check authorization independently of the local sign-in cookie.
let platform, db
before(async () => {
  platform = await getPlatformProxy({
    configPath: 'wrangler.local.jsonc',
    envFiles: [],
    persist: false,
    remoteBindings: false,
  })
  db = platform.env.DB
  const journal = JSON.parse(await readFile('drizzle/meta/_journal.json', 'utf8'))
  for (const { tag } of journal.entries) {
    const migration = await readFile('drizzle/' + tag + '.sql', 'utf8')
    const sql = migration
      .split('--> statement-breakpoint')
      .map((s) => s.trim())
      .filter(Boolean)
    await db.batch(sql.map((statement) => db.prepare(statement)))
  }
})
after(async () => platform?.dispose())

const start = firstSlot(Date.now()) + 6 * HOUR
const conflict = { code: 409 }
const invalid = { code: 400 }

async function draft(site, kind = 'car') {
  const query = { site, kind, start, hours: 2 }
  const { bays } = await availability(db, query)
  return { ...query, bay: bays.find((row) => row.available).id, plate: 'DEMO123' }
}

test('all markets support cars and bikes, with 16 bays and two free durations', async () => {
  for (const { id: site } of SITES) {
    for (const kind of ['car', 'bike']) {
      for (const hours of [1, 2]) {
        const data = await availability(db, { site, kind, start, hours })
        assert.equal(data.bays.length, 16)
        assert.equal(data.amount, 0)
        assert.ok(data.bays.some((row) => row.available))
        assert.ok(data.bays.every((row) => Object.keys(row).sort().join(',') === 'available,id'))
      }
    }
  }
})

test('two owners cannot claim the same bay and only the owner can release it', async () => {
  const stay = await draft('central')
  const a = await reserve(db, 'alice', stay)
  assert.deepEqual(await list(db, 'bob'), [])
  await assert.rejects(cancel(db, 'bob', a.id), conflict)
  await assert.rejects(reserve(db, 'bob', stay), conflict)
  assert.deepEqual(await list(db, 'alice'), [a])
  await cancel(db, 'alice', a.id)
  await assert.rejects(cancel(db, 'alice', a.id), conflict)
  const b = await reserve(db, 'bob', stay)
  assert.deepEqual(await list(db, 'bob'), [b])
  assert.equal((await list(db, 'alice'))[0].status, 'cancelled')
})

test('a conflict in the final half-hour rolls back the entire request', async () => {
  const stay = await draft('station', 'bike')
  await reserve(db, 'early', { ...stay, start: start + 3 * HALF_HOUR, hours: 1 })
  await assert.rejects(reserve(db, 'late', stay), conflict)
  assert.deepEqual(await list(db, 'late'), [])
  const unclaimed = await db
    .prepare('SELECT count(*) AS n FROM slots WHERE owner = ?')
    .bind('late')
    .first('n')
  assert.equal(unclaimed, 0)
  await reserve(db, 'late', { ...stay, hours: 1 })
})

test('equivalent plate formats conflict across markets but adjacent stays succeed', async () => {
  const first = await draft('garden')
  const second = await draft('noida-sector18')
  const a = await reserve(db, 'traveller', { ...first, plate: 'De-mo 123' })
  assert.equal(a.plate, 'DEMO123')
  await assert.rejects(reserve(db, 'traveller', second), conflict)
  const b = await reserve(db, 'traveller', { ...second, start: a.end })
  assert.equal(a.end, b.start)
})

test('invalid durations, arrival times and extra fields never reserve a slot', async () => {
  const stay = await draft('surat-chauta')
  for (const patch of [
    { hours: 3 },
    { hours: 0 },
    { hours: 1.5 },
    { hours: '2' },
    { start: start + 1 },
    { start: start - 24 * HOUR },
    { start: lastSlot(Date.now()) + HALF_HOUR },
    { kind: 'bus' },
    { site: 'missing' },
    { plate: '..' },
    { owner: 'alice' },
    { amount: 1 },
  ])
    await assert.rejects(reserve(db, 'invalid', { ...stay, ...patch }), invalid)
  assert.deepEqual(await list(db, 'invalid'), [])
})

test('the tenth active stay fills the quota and cancellation frees one place', async () => {
  const stay = await draft('patna-mauryalok')
  const stays = []
  for (let i = 0; i < 10; i++) {
    stays.push(await reserve(db, 'regular', { ...stay, hours: 1, start: start + i * HOUR }))
  }
  const next = { ...stay, start: stays[9].end }
  await assert.rejects(reserve(db, 'regular', next), conflict)
  assert.equal((await list(db, 'regular')).length, 10)
  await cancel(db, 'regular', stays[0].id)
  await reserve(db, 'regular', next)
})

test('an in-progress stay cannot be cancelled', async () => {
  const stay = await draft('lucknow-hazratganj')
  const { id } = await reserve(db, 'arrived', stay)
  // Move this isolated fixture into the past without changing the system clock.
  await db
    .prepare('UPDATE bookings SET start_at = ? WHERE id = ?')
    .bind(Date.now() - 1, id)
    .run()
  await assert.rejects(cancel(db, 'arrived', id), conflict)
  assert.equal((await list(db, 'arrived'))[0].status, 'reserved')
})
