import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { GET } from '../../api/github'
import type { Mock } from 'vitest'

const call = (user: string, headers: Record<string, string> = {}) =>
  GET(new Request(`https://nova.test/api/github?user=${encodeURIComponent(user)}`, { headers }))

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

describe('GitHub proxy', () => {
  let upstream: Mock<(url: string, init?: RequestInit) => Promise<Response>>
  beforeEach(() => {
    vi.stubEnv('GITHUB_TOKEN', 'test-token')
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '')
    upstream = vi.fn(async (url: string) => {
      if (url.includes('/events/public')) return json([{ id: '1', type: 'PushEvent', created_at: '2026-12-04T10:00:00Z', actor: { login: 'a', email: 'x' }, repo: { name: 'a/nova' }, payload: { commits: ['big'] } }])
      if (url.includes('/repos?')) return json([{ name: 'nova', full_name: 'a/nova', pushed_at: 'x', html_url: 'https://github.com/a/nova', language: 'JS', owner: {} }])
      if (url.includes('/pulls?')) return json([{ id: 9, number: 3, title: 't', created_at: 'x', html_url: 'https://github.com/a/nova/pull/3', draft: false, user: { login: 'b', type: 'User' }, base: { repo: { full_name: 'a/nova' } }, body: 'long' }])
      return json({}, 404)
    })
    vi.stubGlobal('fetch', upstream)
  })
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

  it('returns trimmed data, cached on the CDN, marked as the proxy', async () => {
    const res = await call('a')
    expect(res.status).toBe(200)
    expect(res.headers.get('x-nova-proxy')).toBe('1')
    expect(res.headers.get('cache-control')).toContain('s-maxage=900')
    const body = await res.json()
    expect(body.events[0].actor).toEqual({ login: 'a' })
    expect(body.events[0].payload.commits).toBeUndefined()
    expect(body.pulls[0].body).toBeUndefined()
    expect(new Headers(upstream.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer test-token')
  })

  it('only ever calls fixed api.github.com paths', async () => {
    await call('a')
    for (const [url] of upstream.mock.calls) expect(url).toMatch(/^https:\/\/api\.github\.com\/(users|repos)\//)
  })

  it('rejects usernames that could change the path', async () => {
    for (const bad of ['../orgs', 'a/b', 'a?x=1', '', 'x'.repeat(40)]) {
      expect((await call(bad)).status).toBe(400)
    }
    expect(upstream).not.toHaveBeenCalled()
  })

  it('refuses cross-site browser requests', async () => {
    expect((await call('a', { 'sec-fetch-site': 'cross-site' })).status).toBe(403)
    expect((await call('a', { 'sec-fetch-site': 'same-origin' })).status).toBe(200)
  })

  it('says 503 without a token so the client falls back to the public API', async () => {
    vi.stubEnv('GITHUB_TOKEN', '')
    expect((await call('a')).status).toBe(503)
  })

  it('maps GitHub limits to 429 and unknown users to a cached 404', async () => {
    upstream.mockImplementation(async () => json({}, 403))
    const limited = await call('a')
    expect(limited.status).toBe(429)
    expect(limited.headers.get('cache-control')).toBe('no-store')
    upstream.mockImplementation(async () => json({}, 404))
    const missing = await call('nobody')
    expect(missing.status).toBe(404)
    expect(missing.headers.get('cache-control')).toContain('s-maxage=300')
  })
})

// Vercel runs api/ as ES modules in Node, file by file: a relative import needs
// its .js extension, and anything from src/ must be type-only (erased at compile).
// Both mistakes pass every other test and only fail once deployed.
describe('serverless functions load in Node', () => {
  const files = import.meta.glob('../../api/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

  it('found the functions', () => {
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(3)
  })

  for (const [path, source] of Object.entries(files)) {
    it(`${path.replace('../../', '')} only uses imports Node can resolve`, () => {
      for (const [, typeOnly, spec] of source.matchAll(/^import\s+(type\s+)?[^'"]*from\s+'([^']+)'/gm)) {
        if (!spec?.startsWith('.')) continue
        if (spec.startsWith('../src/')) expect(typeOnly, `${spec} must be "import type"`).toBeTruthy()
        else expect(spec, `${spec} needs a .js extension`).toMatch(/\.js$/)
      }
    })
  }
})
