import type { AuthInfo } from '@modelcontextprotocol/server'
import type { TokenClient } from '@rblocks/core/internal/utils/cached-token-client.js'

import {
  deriveDpopAth,
  DPOP_AUTHORIZATION_SCHEME,
  DPOP_PROOF_TYPE,
  encodeBasicCredentials,
  normalizeDpopHtu,
} from '@better-auth/core/oauth2'
import {
  ACCESS_TOKEN_TYPE,
  TOKEN_EXCHANGE_GRANT,
} from '@rblocks/core/auth-actions'
import { createCachedTokenClient } from '@rblocks/core/internal/utils/cached-token-client.js'
import { LRUMap } from '@rblocks/core/internal/utils/lru-map.js'
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import * as z from 'zod'

import { UNAUTHENTICATED_TOOL_MESSAGE } from '#tools/failure-text.js'
import { ToolError, ToolErrorCode } from '#tools/result.js'

import { markTokenRejected } from './rejected-token.js'

const MAX_EXCHANGED = 1024

/** The resource-server client the MCP endpoint exchanges its callers' tokens with. */
export interface ExchangeClient {
  clientId: string
  clientSecret: string
}

export interface BackendCredential {
  token: string
  /** The `authorization` and `dpop` headers of one request; every call signs a fresh, single-use proof. */
  headers: (
    method: string,
    url: string,
  ) => { authorization: string; dpop: string }
}

/** The backend credential that acts for the caller behind `authInfo`; `refused` names a backend token the backend turned down, which a fresh exchange replaces. */
export type BackendCredentials = (
  authInfo: AuthInfo,
  refused?: string,
) => Promise<BackendCredential>

/** The authorization server no longer exchanges the caller's token, such as after a revoked grant. */
export class ExchangeRefusedError extends ToolError {
  constructor() {
    super(UNAUTHENTICATED_TOOL_MESSAGE, ToolErrorCode.Unauthenticated)
  }
}

const exchangedToken = z.object({
  access_token: z.string().min(1),
  expires_in: z.number(),
})

const tokenError = z.object({ error: z.string() })

interface ProofClaims {
  htm: string
  htu: string
  ath?: string
}

const encoded = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url')

/** Synchronous, because `ws` takes the upgrade headers in its constructor, which every reconnect calls. */
function dpopSigner() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const header = encoded({
    typ: DPOP_PROOF_TYPE,
    alg: 'EdDSA',
    jwk: publicKey.export({ format: 'jwk' }),
  })
  return (claims: ProofClaims) => {
    const input = `${header}.${encoded({
      ...claims,
      jti: randomUUID(),
      iat: Math.floor(Date.now() / 1000),
    })}`
    return `${input}.${sign(null, Buffer.from(input), privateKey).toString('base64url')}`
  }
}

/** The URL a proof names: `url` at the backend's public origin, and a websocket upgrade in its http(s) form. */
function proofUrl(url: string, backendUrl: string | undefined) {
  const target = new URL(url.replace(/^ws/u, 'http'))
  return normalizeDpopHtu(
    backendUrl ? new URL(target.pathname, backendUrl).href : target.href,
  )
}

async function exchangeResult(response: Response, authInfo: AuthInfo) {
  const body: unknown = await response.json().catch(() => null)
  if (response.ok) {
    const parsed = exchangedToken.parse(body)
    return { token: parsed.access_token, ttlMs: parsed.expires_in * 1000 }
  }
  if (tokenError.safeParse(body).data?.error === 'invalid_grant') {
    markTokenRejected(authInfo)
    throw new ExchangeRefusedError()
  }
  throw new Error(`Token exchange failed: ${response.status}`)
}

/**
 * Trades each caller's token for a backend token (RFC 8693) bound to a key that
 * never leaves this process, so a leaked backend token is useless elsewhere.
 * Exchanges are cached per caller token until shortly before they expire.
 */
export function createBackendCredentials(options: {
  authUrl: string
  backendUrl?: string
  client: ExchangeClient
  fetchFn?: typeof fetch
}): BackendCredentials {
  const fetchFn = options.fetchFn ?? fetch
  const tokenEndpoint = `${options.authUrl.replace(/\/+$/u, '')}/oauth2/token`
  const signProof = dpopSigner()
  const exchanges = new LRUMap<string, TokenClient>(MAX_EXCHANGED)

  async function exchange(authInfo: AuthInfo) {
    const response = await fetchFn(tokenEndpoint, {
      method: 'POST',
      headers: {
        authorization: encodeBasicCredentials(
          options.client.clientId,
          options.client.clientSecret,
        ),
        dpop: signProof({
          htm: 'POST',
          htu: proofUrl(tokenEndpoint, options.backendUrl),
        }),
      },
      body: new URLSearchParams({
        grant_type: TOKEN_EXCHANGE_GRANT,
        subject_token: authInfo.token,
        subject_token_type: ACCESS_TOKEN_TYPE,
      }),
    })
    return exchangeResult(response, authInfo)
  }

  function exchangeFor(authInfo: AuthInfo) {
    const cached = exchanges.get(authInfo.token)
    if (cached) return cached
    const client = createCachedTokenClient(() => exchange(authInfo))
    exchanges.set(authInfo.token, client)
    return client
  }

  return async (authInfo, refused) => {
    const client = exchangeFor(authInfo)
    if (refused) client.invalidate(refused)
    const token = await client.getAccessToken()
    const ath = await deriveDpopAth(token)
    return {
      token,
      headers: (method, url) => ({
        authorization: `${DPOP_AUTHORIZATION_SCHEME} ${token}`,
        dpop: signProof({
          htm: method,
          htu: proofUrl(url, options.backendUrl),
          ath,
        }),
      }),
    }
  }
}
