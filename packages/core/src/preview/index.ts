import * as z from 'zod'

export const PREVIEW_TOKEN_PATH = '/preview-token'
export const PREVIEW_TOKEN_TYPE = 'rblocks-preview+jwt'
export const PREVIEW_PURPOSE = 'rblocks-preview'

export const previewContextSchema = z.object({
  at: z.iso.datetime({ offset: true }).nullable().default(null),
  variants: z.array(z.uuid()).max(100).default([]),
})

export type PreviewContext = z.infer<typeof previewContextSchema>

/** Safe, credential-free information about the document rendered by the current route. */
export interface PreviewDocumentInfo {
  documentId: string
  variantId: string
  variantName: string
  variants: { id: string; name: string }[]
}

export const previewClaimsSchema = z.object({
  purpose: z.literal(PREVIEW_PURPOSE),
  sub: z.string().min(1),
  sid: z.string().min(1),
  site: z.url({ protocol: /^https?$/u }),
  iat: z.number().int().positive(),
  exp: z.number().int().positive(),
})

/** Authorization is independent of the framework and of the rendering settings. */
export interface PreviewIdentity {
  kind: 'editor'
  subject: string
  site: string
  /** Unix seconds, always compared to the real clock, never the simulated date. */
  expiresAt: number
}

export type PreviewAuthorizer = (
  accessToken: string,
) => Promise<PreviewIdentity>

export interface PreviewSession {
  accessToken: string
  identity: PreviewIdentity
  context: PreviewContext
}

export interface PreviewLaunchOptions {
  /** Absolute URL of the site's preview entry point. */
  url: string
}

export type PreviewPosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'

export class PreviewAccessError extends Error {
  constructor() {
    super(
      'Preview access has expired or is no longer permitted. Open preview again from the editor.',
    )
    this.name = 'PreviewAccessError'
  }
}
