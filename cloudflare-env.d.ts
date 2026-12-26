declare namespace Cloudflare {
  interface Env {
    DB?: D1Database
    POLICY_MODE?: string
    POLICY_ENDPOINT?: string
    POLICY_API_KEY?: string
    POLICY_MODEL?: string
    PAYMENT_TRANSPORT?: string
  }
}
