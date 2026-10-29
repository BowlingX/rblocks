import type { AuthInfo } from '@modelcontextprotocol/server'
import type {
  TokenCache,
  TokenClient,
} from '@rblocks/core/internal/utils/cached-token-client.js'

import {
  deriveDpopAth,
  DPOP_AUTHORIZATION_SCHEME,
  DPOP_PROOF_TYPE,
  encodeBasicCredentials,
  normalizeDpopHtu,
} from '@better-auth/core/oauth2'
import {
  ACCESS_TOKEN_TYPE,
  INSUFFICIENT_USER_AUTHENTICATION,
  TOKEN_EXCHANGE_GRANT,
} from '@rblocks/core/auth-actions'
import { TokenRequestError } from '@rblocks/core/cms'
import { deriveTokenEndpoint } from '@rblocks/core/internal/cms/publish/subscribe/token-client.js'
import { createCachedTokenClient } from '@rblocks/core/internal/utils/cached-token-client.js'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { LRUMap } from '@rblocks/core/internal/utils/lru-map.js'
import { requestToken } from '@rblocks/core/internal/utils/token-request.js'
import {
  generateKeyPairSync,
  type KeyObject,
  randomUUID,
  sign,
} from 'node:crypto'
import * as z from 'zod'

import { UNAUTHENTICATED_TOOL_MESSAGE } from '#tools/failure-text.js'
import { ToolError, ToolErrorCode } from '#tools/result.js'

import { markTokenRejected } from './rejected-token.js'

const MAX_EXCHANGED = 1024

const SECOND_FACTOR_TOOL_MESSAGE =
  'This rblocks account must set up a second factor before the MCP server can act for it. The user can set one up in the rblocks editor, then try again; reconnecting does not help.'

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

interface ProofClaims {
  htm: string
  htu: string
  ath?: string
}

const encoded = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url')

/** What credentials can keep across module copies, such as the bundles Next.js dev rebuilds: the proof key and the tokens exchanged for it. */
export interface ExchangeState {
  keys: { publicKey: KeyObject; privateKey: KeyObject }
  tokens: LRUMap<string, TokenCache>
}

export function createExchangeState(): ExchangeState {
  return {
    keys: generateKeyPairSync('ed25519'),
    tokens: new LRUMap(MAX_EXCHANGED),
  }
}

/** Synchronous, because `ws` takes the upgrade headers in its constructor, which every reconnect calls. */
function dpopSigner({ publicKey, privateKey }: ExchangeState['keys']) {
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

interface TokenExchangeOptions {
  tokenEndpoint: string
  backendUrl: string | undefined
  client: ExchangeClient
  fetchFn: typeof fetch
  signProof: (claims: ProofClaims) => string
}

function tokenExchange({
  tokenEndpoint,
  backendUrl,
  client,
  fetchFn,
  signProof,
}: TokenExchangeOptions) {
  const send = (authInfo: AuthInfo) =>
    fetchFn(tokenEndpoint, {
      method: 'POST',
      headers: {
        authorization: encodeBasicCredentials(
          client.clientId,
          client.clientSecret,
        ),
        dpop: signProof({
          htm: 'POST',
          htu: proofUrl(tokenEndpoint, backendUrl),
        }),
      },
      body: new URLSearchParams({
        grant_type: TOKEN_EXCHANGE_GRANT,
        subject_token: authInfo.token,
        subject_token_type: ACCESS_TOKEN_TYPE,
      }),
    })

  return async (authInfo: AuthInfo) => {
    const response = await requestToken('Token exchange', tokenEndpoint, () =>
      send(authInfo),
    ).catch((error: unknown) => {
      if (!(error instanceof TokenRequestError)) throw error
      if (error.oauthError === INSUFFICIENT_USER_AUTHENTICATION) {
        throw new ToolError(
          SECOND_FACTOR_TOOL_MESSAGE,
          ToolErrorCode.SecondFactorRequired,
        )
      }
      if (error.oauthError === 'invalid_grant') {
        markTokenRejected(authInfo)
        throw new ExchangeRefusedError()
      }
      throw error
    })
    const parsed = exchangedToken.parse(await response.json())
    return { token: parsed.access_token, ttlMs: parsed.expires_in * 1000 }
  }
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
  /** Shares the proof key and exchanged tokens with other credentials given the same state. */
  state?: ExchangeState
}): BackendCredentials {
  const tokenEndpoint = deriveTokenEndpoint(options.authUrl)
  const state = options.state ?? createExchangeState()
  const signProof = dpopSigner(state.keys)
  const exchange = tokenExchange({
    tokenEndpoint,
    backendUrl: options.backendUrl,
    client: options.client,
    fetchFn: options.fetchFn ?? ((input, init) => fetch(input, init)),
    signProof,
  })
  const clients = new WeakMap<TokenCache, TokenClient>()

  function exchangeFor(authInfo: AuthInfo) {
    const cache = getOrCreate(state.tokens, authInfo.token, (): TokenCache => ({
      issued: null,
    }))
    return getOrCreate(clients, cache, () =>
      createCachedTokenClient(() => exchange(authInfo), Date.now, cache),
    )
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
