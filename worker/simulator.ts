import { simulate, type Run } from '../parking/gateway'
import { scenarios } from '../parking/shared/scenarios'

// Public simulations are bounded, isolated, read-only examples with no D1 writes.
export function simulator(request: Request, ctx: ExecutionContext) {
  const url = new URL(request.url)
  const scenario = url.searchParams.get('scenario')
  if (request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 })
  if (!scenario || (scenario !== 'refund' && !Object.hasOwn(scenarios, scenario)))
    return new Response(null, { status: 400 })
  const events = simulate(scenario as Run)
  if (request.method === 'GET' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
    const [client, server] = Object.values(new WebSocketPair())
    server.accept()
    async function publish() {
      try {
        for await (const update of events) {
          if (server.readyState !== 1) return
          server.send(JSON.stringify(update))
        }
        server.close(1000, 'Done')
      } catch {
        if (server.readyState === 1) server.close(1011, 'Simulation interrupted')
      }
    }
    ctx.waitUntil(publish())
    return new Response(null, { status: 101, webSocket: client })
  }
  if (request.method !== 'POST' || request.headers.get('X-Parkside') !== 'booking-demo')
    return new Response(null, { status: 405 })
  const encoder = new TextEncoder()
  return new Response(
    new ReadableStream<Uint8Array>({
      async pull(controller) {
        const next = await events.next()
        if (next.done) controller.close()
        else controller.enqueue(encoder.encode(JSON.stringify(next.value) + '\n'))
      },
      async cancel() {
        await events.return(undefined)
      },
    }),
    {
      headers: {
        'Content-Type': 'application/x-ndjson',
        'Cache-Control': 'no-store, no-transform',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  )
}
