import 'server-only'
import { cache } from 'react'

import { PreviewAccessError, type PreviewSession } from '@rblocks/core/preview'
import {
  createPreviewAuthorizer,
  createPreviewSessionCodec,
} from '@rblocks/core/preview/server'
import { cookies, draftMode } from 'next/headers'
import { connection } from 'next/server'

import type { App } from '../define.js'

const services = new WeakMap<App, ReturnType<typeof createServices>>()

function createServices(app: App) {
  if (!app.preview) throw new Error('Preview is not enabled for this app.')
  const { env } = app
  return {
    cookieName: `rblocks.preview.${encodeURIComponent(app.id)}`,
    codec: createPreviewSessionCodec(
      app.preview.secret,
      `${env.BLOCKS_SELF_URL}:${app.id}`,
    ),
    authorize: createPreviewAuthorizer({
      authUrl: env.BLOCKS_AUTH_URL,
      issuer: env.BLOCKS_AUTH_ISSUER,
      siteUrl: env.BLOCKS_SELF_URL,
      graphqlUrl: env.BLOCKS_GRAPHQL_URL,
    }),
  }
}

export function previewServices(app: App) {
  const value = services.get(app) ?? createServices(app)
  services.set(app, value)
  return value
}

export async function readPreviewCookie(app: App) {
  const { codec, cookieName } = previewServices(app)
  const value = (await cookies()).get(cookieName)?.value
  return value ? codec.open(value) : null
}

export async function writePreviewCookie(app: App, session: PreviewSession) {
  const { codec, cookieName } = previewServices(app)
  ;(await cookies()).set(cookieName, codec.seal(session), {
    httpOnly: true,
    secure: new URL(app.env.BLOCKS_SELF_URL).protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: Math.max(
      0,
      session.identity.expiresAt - Math.floor(Date.now() / 1000),
    ),
  })
}

/** Read before entering a cache boundary. React deduplicates authorization within the request only. */
export const getPreviewSession = cache(
  async (app: App): Promise<PreviewSession | null> => {
    if (!app.preview || !(await draftMode()).isEnabled) return null
    // Credential expiry uses the wall clock, so preview must run after prerendering.
    await connection()
    const session = await readPreviewCookie(app)
    if (!session) throw new PreviewAccessError()
    const identity = await previewServices(app).authorize(session.accessToken)
    return { ...session, identity }
  },
)
