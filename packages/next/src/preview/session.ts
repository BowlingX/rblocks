import 'server-only'
import { cache } from 'react'

import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { secondsLeft, type PreviewSession } from '@rblocks/core/preview'
import {
  createPreviewAuthorizer,
  createPreviewSessionCodec,
} from '@rblocks/core/preview/server'
import { cookies, draftMode } from 'next/headers'
import { connection } from 'next/server'

import type { App } from '#define.js'

import { authKeys } from '#auth-keys.js'
import { PREVIEW_COOKIE_PREFIX } from '#preview/cookie.js'

export type PreviewApp = App & { preview: { secret: string } }

export const previewEnabled = (app: App): app is PreviewApp =>
  app.preview !== null

const services = new WeakMap<App, ReturnType<typeof createServices>>()

function createServices({ id, env, preview }: PreviewApp) {
  return {
    cookieName: `${PREVIEW_COOKIE_PREFIX}.${encodeURIComponent(id)}`,
    codec: createPreviewSessionCodec(
      preview.secret,
      `${env.BLOCKS_SELF_URL}:${id}`,
    ),
    authorize: createPreviewAuthorizer({
      jwks: authKeys(env.BLOCKS_AUTH_URL),
      issuer: env.BLOCKS_AUTH_ISSUER,
      siteUrl: env.BLOCKS_SELF_URL,
    }),
  }
}

export function previewServices(app: PreviewApp) {
  return getOrCreate(services, app, () => createServices(app))
}

export async function readPreviewCookie(app: PreviewApp) {
  const { codec, cookieName } = previewServices(app)
  const value = (await cookies()).get(cookieName)?.value
  return value ? codec.open(value) : null
}

export async function writePreviewCookie(
  app: PreviewApp,
  session: PreviewSession,
) {
  const { codec, cookieName } = previewServices(app)
  ;(await cookies()).set(cookieName, codec.seal(session), {
    httpOnly: true,
    secure: new URL(app.env.BLOCKS_SELF_URL).protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: secondsLeft(session.expiresAt),
  })
}

/** Null outside Draft Mode; `session` is null once the sealed session is missing or expired. Read before entering a cache boundary. */
export const getPreviewState = cache(async (app: App) => {
  if (!previewEnabled(app) || !(await draftMode()).isEnabled) return null
  await connection()
  return { session: await readPreviewCookie(app) }
})

/** The active preview session; null for visitors and once it ended, so pages render published content. */
export async function getPreviewSession(app: App) {
  return (await getPreviewState(app))?.session ?? null
}
