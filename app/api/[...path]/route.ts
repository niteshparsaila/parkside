import { env } from 'cloudflare:workers'
import { getChatGPTUser } from '../../chatgpt-auth'
import { ParkingError, availability, reserve, cancel, list } from '@/parking/server'
import { respond } from '@/parking/policies'
import documents from '@/parking/policy-documents.json'
import type { Vehicle } from '@/parking/src/types'
export const dynamic = 'force-dynamic'
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
const json = (value: unknown, status = 200) => Response.json(value, { status, headers })
const error = (message: string, status: number) => json({ error: message }, status)
async function handle(req: Request) {
  const url = new URL(req.url)
  const path = url.pathname,
    q = url.searchParams,
    post = req.method === 'POST'
  try {
    let input
    if (post) {
      if (
        req.headers.get('origin') !== url.origin ||
        req.headers.get('x-parkside') !== 'booking-demo' ||
        !req.headers.get('content-type')?.startsWith('application/json')
      )
        return error('Please reload Parkside and try again.', 403)
      if (Number(req.headers.get('content-length')) > 4096) return error('Request too large.', 413)
      const raw = await req.text()
      if (raw.length > 4096) return error('Request too large.', 413)
      try {
        input = JSON.parse(raw)
      } catch {
        return error('Invalid request.', 400)
      }
      if (!input || Array.isArray(input) || typeof input !== 'object')
        return error('Invalid request.', 400)
    }
    if (!post && (path === '/api/policies/booking' || path === '/api/policies/refund'))
      return new Response(path.endsWith('booking') ? documents.booking : documents.refund, {
        headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' },
      })
    if (post && path === '/api/assistant') {
      if (typeof input.question !== 'string' || !input.question.trim() || input.question.length > 500)
        return error('Enter a policy question of up to 500 characters.', 400)
      return json(await respond(input.question.trim(), env))
    }
    const db = env.DB
    if (!db) return error('Parking data is temporarily unavailable.', 503)
    if (!post && path === '/api/ready') {
      await db.prepare('SELECT 1 FROM slots LIMIT 1').all()
      return json({ ready: true })
    }
    if (!post && path === '/api/availability')
      return json(
        await availability(db, {
          site: q.get('site') || '',
          kind: q.get('kind') as Vehicle,
          start: Number(q.get('start')),
          hours: Number(q.get('hours')),
        }),
      )
    const user = await getChatGPTUser()
    if (!user) return error('Your session ended. Sign in again to continue.', 401)
    if (path === '/api/bookings')
      return post
        ? json(await reserve(db, user.userId, input), 201)
        : json(await list(db, user.userId))
    const match = path.match(/^\/api\/bookings\/([a-f0-9-]{36})\/cancel$/)
    if (post && match) return json(await cancel(db, user.userId, match[1]))
    return error('Unknown request.', 404)
  } catch (err) {
    if (err instanceof ParkingError) return error(err.message, err.code)
    return error('Could not load parking data. Please try again.', 503)
  }
}
export const GET = handle
export const POST = handle
