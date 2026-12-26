// Only targets a local Sites preview and its disposable development identity.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
const url = new URL(process.argv[2] || 'http://127.0.0.1:5196')
assert.equal(url.hostname, '127.0.0.1')
const origin = url.origin
const urlOf = (p) => origin + '/api/' + p
const signIn = () => fetch(origin + '/signin-with-chatgpt?return_to=/', { redirect: 'manual' })
const login = await signIn()
assert.equal(login.status, 302)
const cookie = login.headers
  .getSetCookie()
  .map((c) => c.split(';')[0])
  .join('; ')
assert(cookie)
const api = async (p, body, identity = cookie, from = origin) => {
  const res = await fetch(urlOf(p), {
    method: body ? 'POST' : 'GET',
    headers: {
      cookie: identity,
      origin: from,
      'x-parkside': 'booking-demo',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  return { status: res.status, body: await res.json().catch(() => null) }
}
const half = 1800000
const f = {
  site: 'noida-atta',
  kind: 'car',
  start: Math.ceil(Date.now() / half) * half + 10 * half,
  hours: 2,
}
const avail = async (params = f) =>
  (await api('availability?' + new URLSearchParams(params), null, '')).body.bays
assert.equal((await api('ready')).body.ready, true)
assert.equal((await api('bookings', null, '')).status, 401)
assert.equal((await api('bookings', f, '')).status, 401)
assert.equal((await api('bookings', f, cookie, 'https://elsewhere.invalid')).status, 403)
const missingHeader = await fetch(urlOf('bookings'), {
  method: 'POST',
  headers: { cookie, origin, 'Content-Type': 'application/json' },
  body: '{}',
})
assert.equal(missingHeader.status, 403)
const oversized = await api('bookings', { extra: 'x'.repeat(4100) })
assert.equal(oversized.status, 413)
const free = (await avail()).filter((row) => row.available)
assert(free.length >= 2)
const draft = { ...f, bay: free[0].id, plate: 'D' + randomUUID().slice(0, 7) }
for (const patch of [
  { hours: 3 },
  { hours: 0 },
  { hours: 1.5 },
  { start: 1 },
  { amount: 2 },
  { kind: 'bike' },
  { site: 'missing' },
  { plate: '1' },
])
  assert.equal((await api('bookings', { ...draft, ...patch })).status, 400)
console.log('PASS gated records, origin checks, duration, bay, date and input validation')
const race = await Promise.all(
  Array.from({ length: 12 }, (_, i) => api('bookings', { ...draft, plate: draft.plate + i })),
)
const winners = race.filter((r) => r.status === 201)
const ids = winners.map((r) => r.body.id)
const cancel = (id) => api('bookings/' + id + '/cancel', {})
try {
  assert.equal(winners.length, 1, JSON.stringify(race.map((r) => r.status)))
  assert.equal(race.filter((r) => r.status === 409).length, 11)
  const booking = winners[0].body
  assert.equal(booking.end - booking.start, 4 * half)
  assert.equal(booking.amount, 0)
  const logout = await fetch(origin + '/signout-with-chatgpt?return_to=/', {
    headers: { cookie },
    redirect: 'manual',
  })
  assert.equal(logout.status, 302)
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/i)
  assert.equal((await api('bookings', null, '')).status, 401)
  const returning = await signIn()
  const restored = returning.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')
  const history = await api('bookings', null, restored)
  assert.equal(history.status, 200)
  assert.ok(history.body.some((row) => row.id === booking.id && row.status === 'reserved'))
  assert.equal((await api('bookings', { ...draft, start: draft.start + 3 * half })).status, 409)
  assert.equal(
    (await api('bookings', { ...draft, bay: free[1].id, plate: booking.plate.toLowerCase() }))
      .status,
    409,
  )
  const next = await api('bookings', { ...draft, start: booking.end, plate: booking.plate })
  assert.equal(next.status, 201)
  ids.push(next.body.id)
  assert.equal((await avail()).find((row) => row.id === draft.bay).available, false)
  assert.equal((await api('bookings/' + booking.id + '/cancel', {}, '')).status, 401)
  assert.equal((await cancel(booking.id)).status, 200)
  ids.splice(ids.indexOf(booking.id), 1)
  assert.equal((await avail()).find((row) => row.id === draft.bay).available, true)
  assert.equal((await cancel(booking.id)).status, 409)
  const again = await api('bookings', draft)
  assert.equal(again.status, 201)
  ids.push(again.body.id)
  console.log(
    'PASS 12 competing requests, 1 winner, 11 conflicts, overlap and adjacency, cancellation and rebooking',
  )
} finally {
  for (const id of ids) assert.equal((await cancel(id)).status, 200)
}

for (const [question, expected] of [
  ['How long is parking free?', 'Free parking'],
  ['How far ahead can I book?', 'Advance bookings'],
  ['Can I cancel a booking?', 'Cancellation rules'],
  ['Which bays are for bikes?', 'Car and bike'],
  ['What if a payment fails?', 'Failed or declined'],
  ['When is the refund?', 'Refund timing'],
]) {
  const a = (await api('assistant', { question }, '')).body
  assert(a.source?.title.startsWith(expected), question + ' returned ' + a.source?.title)
  assert((await (await fetch(urlOf('policies/' + a.source.file))).text()).includes(a.source.text))
}
console.log('PASS all six answers cite matching policy passages')
assert.equal((await api('assistant', { question: ' ' }, '')).status, 400)
assert.equal((await api('assistant', { question: 'x'.repeat(501) }, '')).status, 400)
assert.equal(
  (await api('assistant', { question: 'Can I cancel?' }, '', 'https://elsewhere.invalid')).status,
  403,
)
assert.equal(
  (await api('assistant', { question: 'What is the weather today?' }, '')).body.mode,
  'unmatched',
)
assert.equal((await api('simulator?scenario=unknown', {}, '')).status, 400)
const sim = await fetch(urlOf('simulator?scenario=duplicate'), {
  method: 'POST',
  headers: { origin, 'X-Parkside': 'booking-demo' },
})
assert.equal(sim.status, 200)
const events = (await sim.text())
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line))
assert.deepEqual(
  events.map((e) => e.status),
  ['pending', 'paid', 'paid'],
)
assert.match(events.at(-1).message, /Repeated event ignored/)
assert.equal(events.at(-1).done, true)
console.log('PASS unmatched and invalid questions, origin checks and duplicate delivery over HTTP')
