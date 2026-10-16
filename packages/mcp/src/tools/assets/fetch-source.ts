import type { IncomingMessage } from 'node:http'

import { isPublicRoutableHost } from '@better-auth/core/utils/host'
import { lookup as dnsLookup } from 'node:dns'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { isIP } from 'node:net'

import { ToolError } from '#tools/result.js'

import packageJson from '../../../package.json' with { type: 'json' }

const MAX_REDIRECTS = 3
const REQUEST_TIMEOUT_MS = 30_000
const DOWNLOAD_DEADLINE_MS = 60_000
/** Hosts with a bot policy (Wikimedia, some CDNs) refuse a request that does not say who it is. */
const USER_AGENT = `rblocks-mcp/${packageJson.version} (+https://github.com/bowlingx/rblocks)`

export interface FetchedSource {
  bytes: Buffer
  contentType: string | null
  filename: string | null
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
      const usable = addresses.filter((entry) =>
        isPublicRoutableHost(entry.address),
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

/** Leaves credentials and query tokens out of messages, which end up in logs. */
function shownUrl(url: URL) {
  return `${url.origin}${url.pathname}`
}

function filenameFromUrl(url: URL): string | null {
  const last = url.pathname.split('/').at(-1)
  return last && last.includes('.') ? decodeURIComponent(last) : null
}

function tooLarge(url: URL, maxBytes: number) {
  return new ToolError(
    `${shownUrl(url)} is larger than the ${maxBytes} byte limit for this media type.`,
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
  let deadline: ReturnType<typeof setTimeout> | undefined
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
          response.destroy()
          resolve({ kind: 'redirect', location })
          return
        }
        const status = response.statusCode ?? 0
        if (status < 200 || status >= 300) {
          response.destroy()
          reject(
            new ToolError(
              `${shownUrl(url)} answered with HTTP ${status}.${refusalHint(status)}`,
            ),
          )
          return
        }
        readBody(response, url, options).then(resolve, reject)
      },
    )
    request.on('timeout', () => {
      request.destroy(
        new ToolError(`${shownUrl(url)} did not respond in time.`),
      )
    })
    const deadlineMs = options.deadlineMs ?? DOWNLOAD_DEADLINE_MS
    deadline = setTimeout(() => {
      const error = new ToolError(
        `${shownUrl(url)} did not finish downloading within ${deadlineMs / 1000} s.`,
      )
      request.destroy(error)
      reject(error)
    }, deadlineMs)
    request.on('error', (error) =>
      reject(
        error instanceof ToolError
          ? error
          : new ToolError(`Could not fetch ${shownUrl(url)}: ${error.message}`),
      ),
    )
    request.end()
  }).finally(() => clearTimeout(deadline))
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
  if (isIP(host) && !isPublicRoutableHost(host)) {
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
      `${shownUrl(url)} redirected more than ${MAX_REDIRECTS} times.`,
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
  /** How long one request may take in total, so a source that trickles its body cannot hold the buffer; 60 s by default. */
  deadlineMs?: number
}

export async function fetchSource(
  rawUrl: string,
  options: FetchSourceOptions,
): Promise<FetchedSource> {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    throw new ToolError('The source is not a URL.')
  }
  return await followFrom(url, options, MAX_REDIRECTS)
}
