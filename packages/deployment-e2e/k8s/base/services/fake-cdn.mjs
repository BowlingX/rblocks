import { randomUUID } from 'node:crypto'
import { createServer, request as httpRequest } from 'node:http'

const origin = new URL('http://site:3000')
const ZONE_ID = 'e2e-zone'
const apiToken = process.env.API_TOKEN ?? ''
const BURST = 25
const REFILL_MS = 12_000
const MAX_TAGS = 100
const DEFAULT_TTL_S = 7200
const FRESH = new Set(['HIT', 'MISS', 'REVALIDATED'])
const BYPASS_COOKIES = ['__prerender_bypass', 'rblocks.preview']
const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'accept-encoding',
  'content-length',
])

const cache = new Map()
const purges = []
let bucket = { tokens: BURST, at: Date.now() }

const readBody = async (stream) => {
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  return Buffer.concat(chunks)
}

const json = (response, status, body, headers = {}) => {
  response.writeHead(status, { 'content-type': 'application/json', ...headers })
  response.end(JSON.stringify(body))
}

function forwardHeaders(headers) {
  return Object.fromEntries(
    Object.entries(headers).filter(([name]) => !HOP_BY_HOP.has(name)),
  )
}

function fetchOrigin(request, body) {
  return new Promise((resolve, reject) => {
    const upstream = httpRequest(
      {
        host: origin.hostname,
        port: origin.port,
        method: request.method,
        path: request.url,
        headers: {
          ...forwardHeaders(request.headers),
          'x-forwarded-proto': 'https',
          'x-forwarded-host': request.headers.host ?? origin.host,
        },
      },
      async (response) => {
        resolve({
          status: response.statusCode ?? 502,
          headers: forwardHeaders(response.headers),
          body: await readBody(response),
        })
      },
    )
    upstream.on('error', reject)
    upstream.end(body)
  })
}

function bypasses(request, url) {
  const cookie = request.headers.cookie ?? ''
  if (BYPASS_COOKIES.some((name) => cookie.includes(name))) return true
  return url.searchParams.has('_rsc') && request.headers.rsc !== '1'
}

const UNCACHEABLE = /\b(no-store|private|no-cache)\b/u
const SHARED_MAX_AGE = /\bs-maxage=(\d+)/u
const MAX_AGE = /\bmax-age=(\d+)/u

function ttlSeconds(cacheControl) {
  if (UNCACHEABLE.test(cacheControl)) return 0
  const age = SHARED_MAX_AGE.exec(cacheControl) ?? MAX_AGE.exec(cacheControl)
  return age ? Number(age[1]) : DEFAULT_TTL_S
}

function storable(url, { status, headers }) {
  if (status !== 200) return false
  if (url.pathname.startsWith('/_next/static/')) return true
  return (
    headers['x-rblocks-cdn'] === 'tagged' &&
    FRESH.has(headers['x-nextjs-cache'])
  )
}

function tagsOf(headers) {
  return (headers['cache-tag'] ?? '')
    .split(',')
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean)
}

function send(response, entry, status) {
  const { 'cache-tag': _tags, ...headers } = entry.headers
  response.writeHead(entry.status, { ...headers, 'cf-cache-status': status })
  response.end(entry.body)
}

const cacheKey = (url) => url.pathname + url.search
const fresh = (entry) => entry !== undefined && entry.expiresAt > Date.now()

function passThrough(request, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return 'DYNAMIC'
  return bypasses(request, url) ? 'BYPASS' : undefined
}

function remember(url, fetched, stored) {
  const ttl = ttlSeconds(String(fetched.headers['cache-control']))
  if (!storable(url, fetched) || ttl === 0) return [fetched, 'DYNAMIC']
  const entry = {
    ...fetched,
    tags: tagsOf(fetched.headers),
    expiresAt: Date.now() + ttl * 1000,
  }
  cache.set(cacheKey(url), entry)
  return [entry, stored ? 'EXPIRED' : 'MISS']
}

async function serve(request, url, fromOrigin) {
  const through = passThrough(request, url)
  if (through) return [await fromOrigin(), through]
  const stored = cache.get(cacheKey(url))
  if (fresh(stored)) return [stored, 'HIT']
  return remember(url, await fromOrigin(), stored)
}

async function edge(request, response) {
  const url = new URL(request.url ?? '/', origin)
  const body = await readBody(request)
  const [entry, status] = await serve(request, url, () =>
    fetchOrigin(request, body),
  )
  send(response, entry, status)
}

function takeToken() {
  const now = Date.now()
  const refilled = Math.floor((now - bucket.at) / REFILL_MS)
  if (refilled > 0)
    bucket = {
      tokens: Math.min(BURST, bucket.tokens + refilled),
      at: bucket.at + refilled * REFILL_MS,
    }
  if (bucket.tokens < 1) return Math.ceil((bucket.at + REFILL_MS - now) / 1000)
  bucket.tokens -= 1
  return 0
}

const failure = (code, message) => ({
  success: false,
  errors: [{ code, message }],
  messages: [],
  result: null,
})

function evict(tags) {
  let evicted = 0
  for (const [key, entry] of cache) {
    if (entry.tags.some((tag) => tags.has(tag))) {
      cache.delete(key)
      evicted += 1
    }
  }
  return evicted
}

const readJson = async (request) =>
  JSON.parse((await readBody(request)).toString() || '{}')

const peer = (request) => request.socket.remoteAddress?.replace(/^::ffff:/u, '')

function refusal(request, zone, tags) {
  if (request.headers.authorization !== `Bearer ${apiToken}`)
    return [403, failure(10000, 'Authentication error')]
  if (zone !== ZONE_ID)
    return [404, failure(7003, 'Could not route to the zone')]
  if (tags.length > MAX_TAGS) return [400, failure(1067, 'Too many tags')]
}

function rateLimited() {
  const retryAfter = takeToken()
  if (retryAfter > 0)
    return [
      429,
      failure(971, 'Rate limited'),
      { 'retry-after': String(retryAfter) },
    ]
}

const rejection = (request, zone, tags) =>
  refusal(request, zone, tags) ?? rateLimited()

const accepted = (id) => [
  200,
  { success: true, errors: [], messages: [], result: { id } },
]

async function purgeCache(request, response, zone) {
  const body = await readJson(request)
  const tags = (body.tags ?? []).map((tag) => String(tag).toLowerCase())
  const id = randomUUID()
  const [status, answer, headers] =
    rejection(request, zone, tags) ?? accepted(id)
  const evicted = status === 200 ? evict(new Set(tags)) : 0
  purges.push({
    id,
    at: Date.now(),
    from: peer(request),
    zone,
    tags,
    evicted,
    status,
  })
  json(response, status, answer, headers)
}

const PURGE_ROUTE = /^\/client\/v4\/zones\/([^/]+)\/purge_cache$/u

function control(request, response, url) {
  if (request.method === 'GET' && url.pathname === '/__fake/purges')
    return json(response, 200, purges)
  json(response, 404, failure(7000, 'No route for that URI'))
}

function api(request, response) {
  const url = new URL(request.url ?? '/', 'http://api')
  const purge = request.method === 'POST' && PURGE_ROUTE.exec(url.pathname)
  return purge
    ? purgeCache(request, response, purge[1])
    : control(request, response, url)
}

const guarded = (handler) => (request, response) =>
  Promise.try(handler, request, response).catch((error) => {
    console.error(error)
    if (response.headersSent) response.destroy()
    else json(response, 502, failure(502, String(error)))
  })

createServer(guarded(edge)).listen(8080)
createServer(guarded(api)).listen(8788)
