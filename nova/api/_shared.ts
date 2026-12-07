/**
 * Shared by every proxy in api/. Vercel does not route files that start with
 * an underscore, so this is a module, not an endpoint.
 */

const LIMIT_PER_MINUTE = 20

/** 15 minutes on the CDN, served stale for 10 more while it refreshes. */
export const CACHE_OK = 'public, max-age=60, s-maxage=900, stale-while-revalidate=600'

/** JSON with the proxy marker, so the client can tell this function from a dev server's HTML fallback. */
export function reply(status: number, body: unknown, cache = 'no-store'): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cache,
      'x-nova-proxy': '1',
      'x-content-type-options': 'nosniff',
    },
  })
}

/**
 * Browsers say where a request came from. Refuse other sites embedding these
 * endpoints; non-browser clients send nothing and meet the rate limit instead.
 */
export function crossSite(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site')
  return Boolean(site && site !== 'same-origin')
}

export const clientIp = (request: Request): string | null =>
  request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null

/** Fixed-window counter in Upstash Redis. Fails open: a limiter outage must not take the demo down. */
export async function overLimit(ip: string | null): Promise<boolean> {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token || !ip) return false
  const key = `nova:rl:${ip}:${Math.floor(Date.now() / 60_000)}`
  try {
    const res = await fetch(`${url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify([['INCR', key], ['EXPIRE', key, '60']]),
    })
    const [incr] = (await res.json()) as { result?: unknown }[]
    return Number(incr?.result) > LIMIT_PER_MINUTE
  } catch {
    return false
  }
}
