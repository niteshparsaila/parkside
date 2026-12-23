import assert from 'node:assert/strict'
import test from 'node:test'
import {
  SITES, TYPES, DURATIONS, HALF_HOUR, HOUR, DAY, IST,
  firstSlot, lastSlot, localDay, baysFor, siteFor, fee,
} from '../parking/shared/parking.ts'

test('market IDs are unique, complete and safe for booking URLs', () => {
  assert.ok(SITES.length >= 16)
  assert.equal(new Set(SITES.map(({ id }) => id)).size, SITES.length)
  assert.ok(new Set(SITES.map(({ city }) => city)).size >= 11)
  for (const site of SITES) {
    assert.match(site.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    assert.equal(siteFor(site.id), site)
    for (const key of ['name', 'road', 'city']) assert.ok(site[key].trim())
  }
})

test('each market has 16 distinct car bays and 16 distinct bike bays', () => {
  const cars = baysFor('car')
  const bikes = baysFor('bike')
  assert.equal(cars.length, 16)
  assert.equal(bikes.length, 16)
  assert.equal(new Set([...cars, ...bikes]).size, 32)
  for (const bay of cars) assert.match(bay, /^[AB]0[1-8]$/)
  for (const bay of bikes) assert.match(bay, /^[CD]0[1-8]$/)
})

test('both vehicle types can book only 1 or 2 hours and pay zero', () => {
  assert.deepEqual(TYPES, ['car', 'bike'])
  assert.deepEqual(DURATIONS, [1, 2])
  for (const kind of TYPES) {
    for (const hours of DURATIONS) assert.equal(fee(kind, hours), 0)
  }
})

test('exact slot boundaries stay selectable and a partial slot rounds forward', () => {
  const atNoon = Date.parse('2026-12-23T12:00:00+05:30')
  assert.equal(HALF_HOUR, 30 * 60_000)
  assert.equal(HOUR, 2 * HALF_HOUR)
  assert.equal(firstSlot(atNoon), atNoon)
  assert.equal(firstSlot(atNoon + 1), atNoon + HALF_HOUR)
  assert.equal(firstSlot(atNoon + HALF_HOUR), atNoon + HALF_HOUR)
})

test('the booking window advances at midnight in India, independent of device time zone', () => {
  const midnight = Date.parse('2027-01-01T00:00:00+05:30')
  assert.equal(IST, 5.5 * HOUR)
  assert.equal(localDay(midnight - 1), midnight - DAY)
  assert.equal(localDay(midnight), midnight)
  assert.equal(firstSlot(midnight - 1), midnight)
  assert.equal(lastSlot(midnight - 1), Date.parse('2027-01-07T23:30:00+05:30'))
  assert.equal(lastSlot(midnight), Date.parse('2027-01-08T23:30:00+05:30'))
})
