import * as z from 'zod'

import {
  MAX_PREVIEW_PINS,
  previewContextSchema,
  secondsLeft,
  type PreviewAuthorizer,
  type PreviewSession,
} from '#preview'
import { relativeHref } from '#utils/url'
import { uuidSchema } from '#utils/uuid'

import { PreviewAccessError } from './access-error.js'

const PREVIEW_HEADERS = {
  'cache-control': 'private, no-store',
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex, nofollow',
}

/** Resolves only local page URLs, rejecting redirects into the `excluded` path prefixes. */
export function previewDestination(
  value: string,
  siteUrl: string,
  excluded: readonly string[] = [],
) {
  if (
    !value.startsWith('/') ||
    value.startsWith('//') ||
    /[\\\p{Cc} ]/u.test(value)
  )
    return null
  const url = new URL(value, siteUrl)
  if (url.origin !== new URL(siteUrl).origin) return null
  let path: string
  try {
    path = decodeURIComponent(url.pathname)
  } catch {
    return null
  }
  if (path.startsWith('//') || /[\\\p{Cc}]/u.test(path)) return null
  if (
    excluded.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
  )
    return null
  return relativeHref(url)
}

export interface PreviewHandlerOptions {
  siteUrl: string
  /** Path prefixes never answered as a destination, e.g. the framework's API and asset routes. */
  excludedPaths?: readonly string[]
  authorize: PreviewAuthorizer
  read: () => Promise<PreviewSession | null>
  write: (session: PreviewSession) => Promise<void>
  enable: () => Promise<void>
  disable: () => Promise<void>
  /** Fetch only variants belonging to this document. */
  variants: (documentId: string) => Promise<readonly { id: string }[]>
}

type PreviewAction = (
  form: FormData,
  options: PreviewHandlerOptions,
) => Promise<Response | PreviewSession | undefined>

const settingsSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('variant'),
    documentId: uuidSchema,
    variant: uuidSchema,
  }),
  z.object({
    mode: z.enum(['automatic', 'date']).optional(),
    at: z.union([z.iso.datetime({ offset: true }), z.literal('')]).optional(),
  }),
])

async function settingsContext(
  settings: z.infer<typeof settingsSchema>,
  session: PreviewSession,
  options: PreviewHandlerOptions,
) {
  if (settings.mode !== 'variant')
    return {
      at: settings.mode === 'automatic' ? null : settings.at || null,
      variants: [],
    }
  const variants = await options.variants(settings.documentId)
  const ids = new Set(variants.map(({ id }) => id))
  if (!ids.has(settings.variant)) return null
  return {
    at: null,
    variants: [
      ...session.context.variants.filter((id) => !ids.has(id)),
      settings.variant,
    ].slice(-MAX_PREVIEW_PINS),
  }
}

const invalidSettings = () => response('Invalid preview settings.', 400)

function requireToken(value: FormDataEntryValue | null) {
  if (typeof value !== 'string' || !value) throw new PreviewAccessError()
  return value
}

function tokenAction(keepCookie: boolean): PreviewAction {
  return async (form, options) => {
    const token = requireToken(form.get('accessToken'))
    const posted = previewContextSchema.safeParse({
      at: form.get('at'),
      variants: form.getAll('variant'),
    })
    if (!posted.success) return invalidSettings()
    const identity = await options.authorize(token)
    const previous = keepCookie ? await options.read() : null
    const session = {
      ...identity,
      context:
        previous?.subject === identity.subject ? previous.context : posted.data,
    }
    await options.write(session)
    await options.enable()
    return session
  }
}

const updateSettings: PreviewAction = async (form, options) => {
  const parsed = settingsSchema.safeParse(Object.fromEntries(form))
  if (!parsed.success) return invalidSettings()
  const session = await options.read()
  if (!session) throw new PreviewAccessError()
  const context = await settingsContext(parsed.data, session, options)
  if (!context) return invalidSettings()
  const updated = { ...session, context }
  await options.write(updated)
  return updated
}

const exitPreview: PreviewAction = async (_form, options) => {
  await options.disable()
}

const ACTIONS = new Map<FormDataEntryValue | null, PreviewAction>([
  ['start', tokenAction(false)],
  ['renew', tokenAction(true)],
  ['settings', updateSettings],
  ['exit', exitPreview],
])

const fromSite = (request: Request, siteUrl: string) =>
  request.headers.get('origin') === new URL(siteUrl).origin ||
  request.headers.get('sec-fetch-site') === 'same-origin'

function answer(
  request: Request,
  next: string,
  siteUrl: string,
  session: PreviewSession | undefined,
) {
  if (request.headers.get('accept')?.includes('application/json'))
    return Response.json(
      { next, expiresIn: session ? secondsLeft(session.expiresAt) : null },
      { headers: PREVIEW_HEADERS },
    )
  return new Response(null, {
    status: 303,
    headers: { ...PREVIEW_HEADERS, location: new URL(next, siteUrl).href },
  })
}

async function handlePost(request: Request, options: PreviewHandlerOptions) {
  if (!fromSite(request, options.siteUrl))
    return response('Invalid request origin.', 403)
  const form = await request.formData().catch(() => null)
  if (!form) return response('Invalid preview request.', 400)
  const next = previewDestination(
    String(form.get('next') ?? '/'),
    options.siteUrl,
    options.excludedPaths,
  )
  if (!next) return response('Invalid preview destination.', 400)
  const action = ACTIONS.get(form.get('action'))
  if (!action) return response('Unknown preview action.', 400)
  const result = await action(form, options)
  return result instanceof Response
    ? result
    : answer(request, next, options.siteUrl, result)
}

/** Same-origin POST actions only. Framework adapters own cookie/Draft Mode changes; authorization and HTTP semantics are shared. */
export function createPreviewHandler(options: PreviewHandlerOptions) {
  return async (request: Request) => {
    if (request.method !== 'POST')
      return new Response(null, {
        status: 405,
        headers: { ...PREVIEW_HEADERS, allow: 'POST' },
      })
    try {
      return await handlePost(request, options)
    } catch (error) {
      if (error instanceof PreviewAccessError)
        return response(error.message, 401)
      throw error
    }
  }
}

const response = (message: string, status: number) =>
  new Response(message, { status, headers: PREVIEW_HEADERS })
