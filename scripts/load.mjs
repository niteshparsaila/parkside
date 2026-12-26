// Fixed loopback destination, bounded concurrency and no database writes.
import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { firstSlot, HOUR, SITES } from '../parking/shared/parking.ts'

const total = 120
const parallel = 6
const start = firstSlot(Date.now()) + HOUR
const durations = []
const begin = performance.now()
await Promise.all(
  Array.from({ length: parallel }, async (_, worker) => {
    for (let i = worker; i < total; i += parallel) {
      const q = new URLSearchParams({
        site: SITES[i % SITES.length].id,
        kind: i % 2 ? 'car' : 'bike',
        hours: '2',
        start: String(start),
      })
      const t = performance.now()
      const r = await fetch('http://127.0.0.1:5196/api/availability?' + q, {
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      })
      assert.equal(r.status, 200)
      assert.equal((await r.json()).bays.length, 16)
      durations.push(performance.now() - t)
    }
  }),
)
durations.sort((a, b) => a - b)
console.log({
  requests: durations.length,
  concurrency: parallel,
  requestsPerSecond: Math.round((total * 1000) / (performance.now() - begin)),
  p95ms: Math.round(durations[Math.ceil(total * 0.95) - 1]),
})
