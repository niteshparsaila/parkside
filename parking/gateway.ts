import type { PaymentStatus, Scenario } from './src/types'

export type Run = Scenario | 'refund'
export type Update = {
  seconds: number
  message: string
  status: PaymentStatus
  done: boolean
}
type Notice = { id: string; outcome: 'paid' | 'failed' | 'refunded' }
export interface DelayQueue {
  wait(ms: number): Promise<void>
}
export const timers: DelayQueue = {
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}

// One isolated order per demonstration. Re-deliveries reuse the provider event ID.
export class TestOrder {
  private seen = new Set<string>()
  status: PaymentStatus = 'pending'
  balance = 0

  accept(event: Notice) {
    if (this.seen.has(event.id)) return false
    if (event.outcome === 'refunded' ? this.status !== 'paid' : this.status !== 'pending')
      return false
    this.seen.add(event.id)
    this.status = event.outcome
    this.balance = event.outcome === 'paid' ? 2000 : 0
    return true
  }
}

// A transport failure occurs before delivery, so the same notice may still be applied on retry.
export async function* simulate(scenario: Run, queue = timers): AsyncGenerator<Update> {
  const order = new TestOrder()
  let seconds = 0
  const message = (message: string, done = false): Update => ({
    seconds,
    message,
    status: order.status,
    done,
  })
  const wait = async (delay: number) => {
    await queue.wait(delay * 1000)
    seconds += delay
  }
  if (scenario === 'refund') {
    // Refunds are a separate, stateless example starting from a paid test order.
    order.accept({ id: 'capture', outcome: 'paid' })
    yield { ...message('Refund requested.'), status: 'refunding' }
    await wait(2)
    order.accept({ id: 'reversal', outcome: 'refunded' })
    yield message('₹20 refund completed.', true)
    return
  }
  yield message('Test order created for ₹20.')
  const event: Notice = {
    id: crypto.randomUUID(),
    outcome: scenario === 'declined' ? 'failed' : 'paid',
  }
  const errors = scenario === 'outage' ? 4 : scenario === 'retry' ? 2 : 0
  if (scenario === 'delayed') {
    await wait(2)
    yield message('Waiting for confirmation.')
  }
  await wait(scenario === 'delayed' ? 10 : errors ? 1 : 2)
  for (let attempt = 1; attempt <= errors; attempt++) {
    if (attempt === 4) {
      order.status = 'failed'
      yield message('Stopped after four failed attempts.', true)
      return
    }
    const delay = 2 ** attempt
    yield message('Attempt ' + attempt + ' failed. Retrying in ' + delay + ' seconds.')
    await wait(delay)
  }
  order.accept(event)
  const result =
    scenario === 'declined'
      ? 'The provider declined the test payment.'
      : scenario === 'retry'
        ? 'Confirmation received on attempt 3.'
        : scenario === 'delayed'
          ? 'Delayed confirmation received.'
          : 'Payment confirmed.'
  yield message(result, scenario !== 'duplicate')
  if (scenario === 'duplicate') {
    await wait(1)
    if (!order.accept(event))
      yield message(
        'Repeated event ignored. The total stays at ₹' + order.balance / 100 + '.',
        true,
      )
  }
}
