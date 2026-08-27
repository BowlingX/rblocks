import type { IncomingMessage } from 'node:http'

import { lookup as dnsLookup } from 'node:dns'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { isIP } from 'node:net'

import { ToolError } from '#tools/tool-error.js'

import packageJson from '../../../package.json' with { type: 'json' }

const MAX_REDIRECTS = 3
const REQUEST_TIMEOUT_MS = 30_000
/** Hosts with a bot policy (Wikimedia, some CDNs) refuse a request that does not say who it is. */
const USER_AGENT = `rblocks-mcp/${packageJson.version} (+https://github.com/bowlingx/rblocks)`

export interface FetchedSource {
  bytes: Buffer
  contentType: string | null
  filename: string | null
}

/** Loopback, link-local (cloud metadata), CGNAT, private and multicast. */
const BLOCKED_IPV4: readonly ((a: number, b: number) => boolean)[] = [
  (a) => a === 0 || a === 10 || a === 127,
  (a) => a >= 224,
  (a, b) => a === 169 && b === 254,
  (a, b) => a === 172 && b >= 16 && b <= 31,
  (a, b) => a === 192 && b === 168,
  (a, b) => a === 100 && b >= 64 && b <= 127,
]

function isBlockedIpv4(address: string): boolean {
  const [a = 0, b = 0] = address.split('.').map(Number)
  return BLOCKED_IPV4.some((matches) => matches(a, b))
}

const BLOCKED_IPV6_PREFIXES = ['fe80', 'fc', 'fd', 'ff']

function isBlockedIpv6(address: string): boolean {
  const normalized = address.toLowerCase().split('%')[0] ?? ''
  if (normalized === '::' || normalized === '::1') return true
  if (normalized.startsWith('::ffff:')) {
    const mapped = mappedIpv4(normalized.slice('::ffff:'.length))
    // Undecodable mapped forms fail closed rather than reaching the network.
    return mapped === null || isBlockedIpv4(mapped)
  }
  return BLOCKED_IPV6_PREFIXES.some((prefix) => normalized.startsWith(prefix))
}

function isBlockedAddress(address: string): boolean {
  return isIP(address) === 4 ? isBlockedIpv4(address) : isBlockedIpv6(address)
}

/** `URL` normalises `::ffff:127.0.0.1` to `::ffff:7f00:1`, so both must decode. */
function mappedIpv4(remainder: string): string | null {
  if (remainder.includes('.')) {
    return isIP(remainder) === 4 ? remainder : null
  }
  const groups = remainder.split(':')
  if (groups.length !== 2) return null
  const hex = groups.map((group) => group.padStart(4, '0')).join('')
  if (!/^[0-9a-f]{8}$/u.test(hex)) return null
  const octets = [0, 2, 4, 6].map((at) =>
    Number.parseInt(hex.slice(at, at + 2), 16),
  )
  return octets.join('.')
}

function assertHostAllowed(hostname: string, allowed: readonly string[]) {
  if (allowed.length === 0) return
  if (allowed.includes(hostname.toLowerCase())) return
  throw new ToolError(
    `This deployment only fetches uploads from: ${allowed.join(', ')}.`,
  )
}

/** Pins the connection to a checked address, closing the DNS-rebinding window. */
function guardedLookup(
  hostname: string,
  options: unknown,
  callback: (
    error: NodeJS.ErrnoException | null,
    address: string | { address: string; family: number }[],
    family?: number,
  ) => void,
) {
  dnsLookup(
    hostname,
    { ...(options as object), all: true },
    (error, addresses) => {
      if (error) return callback(error, '')
      const usable = addresses.filter(
        (entry) => !isBlockedAddress(entry.address),
      )
      if (usable.length === 0) {
        return callback(
          new Error(
            `refusing to fetch from ${hostname}: it resolves only to addresses inside this network`,
          ),
          '',
        )
      }
      callback(null, usable)
    },
  )
}

/** `URL.hostname` brackets IPv6 literals, which makes `isIP` report 0. */
function hostAddress(url: URL): string {
  return url.hostname.replaceAll(/^\[|\]$/gu, '')
}

function filenameFromUrl(url: URL): string | null {
  const last = url.pathname.split('/').at(-1)
  return last && last.includes('.') ? decodeURIComponent(last) : null
}

function tooLarge(url: URL, maxBytes: number) {
  return new ToolError(
    `${url.href} is larger than the ${maxBytes} byte limit for this media type.`,
  )
}

function readCapped(
  response: IncomingMessage,
  maxBytes: number,
  url: URL,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    let chunks: Buffer[] = []
    let total = 0
    response.on('data', (chunk: Buffer) => {
      total += chunk.length
      if (total > maxBytes) {
        // A paused stream keeps its chunks reachable until the socket times out.
        chunks = []
        response.destroy()
        reject(tooLarge(url, maxBytes))
        return
      }
      chunks.push(chunk)
    })
    response.on('end', () => resolve(Buffer.concat(chunks, total)))
    response.on('error', reject)
  })
}

type Outcome =
  | { kind: 'redirect'; location: string }
  | { kind: 'body'; bytes: Buffer; contentType: string | null }

function redirectTarget(response: IncomingMessage): string | null {
  const status = response.statusCode ?? 0
  const location = response.headers.location
  if (status >= 300 && status < 400 && location) return location
  return null
}

function capFor(response: IncomingMessage, options: FetchSourceOptions) {
  const contentType =
    response.headers['content-type']?.split(';')[0]?.trim() ?? null
  const cap = contentType
    ? (options.refineCap?.(contentType) ?? options.maxBytes)
    : options.maxBytes
  return { contentType, cap }
}

async function readBody(
  response: IncomingMessage,
  url: URL,
  options: FetchSourceOptions,
): Promise<Outcome> {
  const { contentType, cap } = capFor(response, options)
  const declared = Number(response.headers['content-length'])
  if (Number.isFinite(declared) && declared > cap) {
    response.destroy()
    throw tooLarge(url, cap)
  }
  return {
    kind: 'body',
    bytes: await readCapped(response, cap, url),
    contentType,
  }
}

function refusalHint(status: number) {
  return status === 401 || status === 403
    ? ' The host refused this server; download the file yourself and upload it in presigned mode (contentType and sizeBytes, no sourceUrl).'
    : ''
}

function requestOnce(url: URL, options: FetchSourceOptions) {
  return new Promise<Outcome>((resolve, reject) => {
    const send = url.protocol === 'https:' ? httpsRequest : httpRequest
    const request = send(
      url,
      {
        method: 'GET',
        lookup: guardedLookup as never,
        timeout: REQUEST_TIMEOUT_MS,
        // The caller's token must never travel to a third-party host.
        headers: { accept: '*/*', 'user-agent': USER_AGENT },
      },
      (response) => {
        const location = redirectTarget(response)
        if (location) {
          response.resume()
          resolve({ kind: 'redirect', location })
          return
        }
        const status = response.statusCode ?? 0
        if (status < 200 || status >= 300) {
          response.resume()
          reject(
            new ToolError(
              `${url.href} answered with HTTP ${status}.${refusalHint(status)}`,
            ),
          )
          return
        }
        readBody(response, url, options).then(resolve, reject)
      },
    )
    request.on('timeout', () => {
      request.destroy(new ToolError(`${url.href} did not respond in time.`))
    })
    request.on('error', (error) =>
      reject(
        error instanceof ToolError
          ? error
          : new ToolError(`Could not fetch ${url.href}: ${error.message}`),
      ),
    )
    request.end()
  })
}

async function followFrom(
  url: URL,
  options: FetchSourceOptions,
  hopsLeft: number,
): Promise<FetchedSource> {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new ToolError('Only http and https sources can be fetched.')
  }
  const host = hostAddress(url)
  assertHostAllowed(host, options.allowedHosts ?? [])
  if (isIP(host) && isBlockedAddress(host)) {
    throw new ToolError(
      `Refusing to fetch from ${host}, which is inside this network.`,
    )
  }

  const outcome = await requestOnce(url, options)
  if (outcome.kind === 'body') {
    return {
      bytes: outcome.bytes,
      contentType: outcome.contentType,
      filename: filenameFromUrl(url),
    }
  }
  if (hopsLeft === 0) {
    throw new ToolError(
      `${url.href} redirected more than ${MAX_REDIRECTS} times.`,
    )
  }
  return await followFrom(new URL(outcome.location, url), options, hopsLeft - 1)
}

/** Narrows the transfer ceiling once the response names its media type. */
export type RefineCap = (contentType: string) => number

export interface FetchSourceOptions {
  maxBytes: number
  refineCap?: RefineCap
  /** Hostnames this deployment will fetch from; empty means any public host. */
  allowedHosts?: readonly string[]
}

export async function fetchSource(
  rawUrl: string,
  options: FetchSourceOptions,
): Promise<FetchedSource> {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    throw new ToolError(`"${rawUrl}" is not a URL.`)
  }
  return await followFrom(url, options, MAX_REDIRECTS)
}
