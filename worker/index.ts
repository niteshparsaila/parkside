// Hosted requests reach this Worker through Sites' authentication layer.
import handler from 'vinext/server/fetch-handler'

export default {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    return handler.fetch(request, env, ctx)
  },
}
