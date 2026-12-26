import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { TestOrder, simulate } from '../parking/gateway.ts'
import { answer, respond } from '../parking/policies.ts'

test('duplicate webhook and out-of-order notices never apply a second credit or refund', () => {
  const order = new TestOrder()
  const payment = { id: 'test-order-1', outcome: 'paid' }
  const refund = { id: 'refund-1', outcome: 'refunded' }
  assert.equal(order.accept(refund), false)
  assert.equal(order.accept(payment), true)
  assert.equal(order.accept(payment), false)
  assert.equal(order.accept({ ...payment, id: 'different' }), false)
  assert.equal(order.balance, 2000)
  assert.equal(order.accept(refund), true)
  assert.equal(order.accept(payment), false)
  assert.equal(order.accept(refund), false)
  assert.equal(order.balance, 0)
  assert.equal(order.status, 'refunded')
})

for (const [scenario, seconds, outcome] of [
  ['success', [0, 2], 'paid'],
  ['delayed', [0, 2, 12], 'paid'],
  ['duplicate', [0, 2, 3], 'paid'],
  ['retry', [0, 1, 3, 7], 'paid'],
  ['outage', [0, 1, 3, 7, 15], 'failed'],
  ['declined', [0, 2], 'failed'],
  ['refund', [0, 2], 'refunded'],
]) {
  test('mock gateway timing and final status for ' + scenario, async () => {
    let elapsed = 0
    const updates = []
    for await (const row of simulate(scenario, {
      async wait(ms) {
        elapsed += ms
      },
    })) {
      assert.equal(row.seconds * 1000, elapsed)
      updates.push(row)
    }
    assert.deepEqual(
      updates.map((row) => row.seconds),
      seconds,
    )
    assert.equal(updates.filter((row) => row.done).length, 1)
    assert.equal(updates.at(-1).done, true)
    assert.equal(updates.at(-1).status, outcome)
    if (scenario === 'duplicate') assert.match(updates.at(-1).message, /stays at ₹20/)
  })
}

test('retrieval distinguishes time limits, conflicts, changes and refund timing', () => {
  for (const [question, expected] of [
    ['Can I reserve for more than two hours?', 'Free parking'],
    ['Can two cars book the same bay at the same time?', 'Overlapping'],
    ['Can I change my arrival time?', 'Changing'],
    ['I was charged twice', 'Delays'],
    ['How long until I get a refund?', 'Refund timing'],
  ]) {
    const result = answer(question)
    assert.ok(result.source?.title.startsWith(expected), question + ' got ' + result.source?.title)
    assert.equal(result.answer, result.source.text)
  }
  assert.equal(answer('What is the weather today?').mode, 'unmatched')
})

test('questions without a key or without a source stay local', async () => {
  let called = false
  const request = async () => {
    called = true
    throw new Error('unexpected')
  }
  assert.equal((await respond('Can I cancel?', { POLICY_MODE: 'chat' }, request)).mode, 'passage')
  assert.equal(
    (await respond('pizza?', { POLICY_MODE: 'chat', POLICY_API_KEY: randomUUID() }, request)).mode,
    'unmatched',
  )
  assert.equal(called, false)
})
test('optional model retains the citation and falls back on a provider failure', async () => {
  const config = {
    POLICY_MODE: 'chat',
    POLICY_ENDPOINT: 'https://model.invalid/chat',
    POLICY_MODEL: 'test',
    POLICY_API_KEY: randomUUID(),
  }
  const question = 'Can I cancel?'
  const result = await respond(question, config, async () =>
    Response.json({ choices: [{ message: { content: 'Before arrival.' } }] }),
  )
  assert.equal(result.mode, 'model')
  assert.equal(result.answer, 'Before arrival.')
  assert.deepEqual(result.source, answer(question).source)
  const fallback = await respond(question, config, async () => new Response(null, { status: 503 }))
  assert.equal(fallback.mode, 'fallback')
  assert.equal(fallback.answer, result.source.text)
})
