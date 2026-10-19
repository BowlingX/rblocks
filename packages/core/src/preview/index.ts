import * as z from 'zod'

import { uuidSchema } from '#utils/uuid'

export const PREVIEW_TOKEN_PATH = '/preview-token'
export const PREVIEW_TOKEN_TYPE = 'rblocks-preview+jwt'
/** Older pins drop out first, which keeps the sealed session within one cookie. */
export const MAX_PREVIEW_PINS = 40

export const previewContextSchema = z.object({
  at: z.iso.datetime({ offset: true }).nullable().default(null),
  variants: z.array(uuidSchema).max(MAX_PREVIEW_PINS).default([]),
})

export type PreviewContext = z.infer<typeof previewContextSchema>

/** The editor's saved language and appearance; the toolbar ignores values it does not know. */
export const previewPreferencesSchema = z.object({
  locale: z.string().nullish(),
  theme: z.string().nullish(),
  colorScheme: z.string().nullish(),
})

export type PreviewPreferences = z.infer<typeof previewPreferencesSchema>

/** Holds no credential: the site reads drafts with its own token until `expiresAt`. */
export const previewSessionSchema = z.object({
  subject: z.string().min(1),
  /** Unix seconds, compared to the real clock. */
  expiresAt: z.number().int().positive(),
  context: previewContextSchema,
  preferences: previewPreferencesSchema.optional(),
})

export type PreviewSession = z.infer<typeof previewSessionSchema>

/** Authorization is independent of the framework and of the rendering settings. */
export type PreviewIdentity = Omit<PreviewSession, 'context'>

export type PreviewAuthorizer = (
  accessToken: string,
) => Promise<PreviewIdentity>

/** Seconds until `expiresAt` by this machine's clock. */
export const secondsLeft = (expiresAt: number) =>
  Math.max(0, expiresAt - Math.floor(Date.now() / 1000))

export interface PreviewStatus extends Pick<
  PreviewSession,
  'context' | 'preferences'
> {
  expiresIn: number
}

/** What the toolbar learns about a session; the server measures `expiresIn`, so the browser's clock does not matter. */
export const previewStatus = ({
  context,
  preferences,
  expiresAt,
}: PreviewSession): PreviewStatus => ({
  context,
  preferences,
  expiresIn: secondsLeft(expiresAt),
})

/** Safe, credential-free information about the document rendered by the current route. */
export interface PreviewDocumentInfo {
  documentId: string
  variantId: string
  variantName: string
  variants: { id: string; name: string }[]
}

/** A URN audience, so no API that checks http resource audiences accepts a preview token. */
export const previewAudience = (site: string) =>
  `urn:rblocks:preview:${new URL(site).origin}`

export type PreviewPosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
