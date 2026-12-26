import { simulator } from './simulator'
// Hosted requests reach this Worker through Sites' authentication layer.
import handler from 'vinext/server/fetch-handler'

export default {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    if (new URL(request.url).pathname === '/api/simulator') return simulator(request, ctx)
    return handler.fetch(request, env, ctx)
  },
}
