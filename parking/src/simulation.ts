import type { Run, Update } from '../gateway'

export async function run(
  scenario: Run,
  useSockets: boolean,
  signal: AbortSignal,
  show: (event: Update) => void,
) {
  const url = new URL('/api/simulator', location.origin)
  url.searchParams.set('scenario', scenario)
  let started = false
  if (useSockets && 'WebSocket' in window) {
    try {
      await new Promise<void>((resolve, reject) => {
        const socket = new WebSocket(url)
        const close = () => socket.close()
        signal.addEventListener('abort', close, { once: true })
        const timeout = setTimeout(close, 20000)
        socket.onmessage = ({ data }) => {
          if (signal.aborted) return
          try {
            const update: Update = JSON.parse(data)
            started = true
            show(update)
            if (update.done) {
              resolve()
              close()
            }
          } catch {
            close()
          }
        }
        socket.onclose = () => {
          clearTimeout(timeout)
          signal.removeEventListener('abort', close)
          reject(new Error('Stream closed'))
        }
      })
      return
    } catch {
      // A proxy may reject upgrades. Never restart a partially delivered run.
      if (started || signal.aborted) throw new Error('Simulation interrupted')
    }
  }
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'X-Parkside': 'booking-demo' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
  })
  if (!response.ok || !response.body) throw new Error('No simulation available')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) throw new Error('Incomplete simulation')
      buffer += value
      const lines = buffer.split('\n')
      buffer = lines.pop()!
      for (const line of lines) {
        const update: Update = JSON.parse(line)
        show(update)
        if (update.done) return
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}
