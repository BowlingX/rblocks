import * as z from 'zod'

import type { AssetFieldValue } from '#fields/asset/types.js'
import type { LinkFieldValue } from '#fields/link/types.js'

import { assetKindSchema } from '#fields/asset/asset.js'
import { linkValueSchema } from '#fields/link/link.js'
import { uuidSchema } from '#utils/uuid'

export const LINK_KINDS = ['document', 'external', 'asset'] as const

export type LinkKind = (typeof LINK_KINDS)[number]

/** The asset destination is offered only where the field enables assets. */
export function linkKindsFor(assetsEnabled: boolean): readonly LinkKind[] {
  return assetsEnabled ? LINK_KINDS : LINK_KINDS.filter((k) => k !== 'asset')
}

export const linkTargetSchema = z.enum(['_self', '_blank'])

export type LinkTarget = z.infer<typeof linkTargetSchema>

const ABSOLUTE_HREF = /^(?:https?:\/\/|mailto:|tel:)\S/iu

/** Root-relative paths pass too: a page links routes that are not CMS documents. */
export function isAllowedHref(value: string) {
  if (value.startsWith('//')) return false
  if (value.startsWith('/')) return true
  return ABSOLUTE_HREF.test(value)
}

export const externalHrefSchema = z
  .string()
  .trim()
  .min(1)
  .refine(isAllowedHref, {
    error:
      'Enter an http(s) address, a mailto: or tel: link, or a path starting with "/".',
  })

/** Narrow by design: delivery snapshots belong to the asset node, not to a link. */
const assetLinkRefSchema = z.object({
  $asset: z.literal(true),
  id: uuidSchema,
  kind: assetKindSchema,
})

const sharedAttrs = {
  target: linkTargetSchema.default('_self'),
  query: z.string().nullish(),
  anchor: z.string().nullish(),
}

/** `document` and `asset` hold the markers verbatim, so a usage scan finds them without this schema. */
export const linkMarkAttrsSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('document'),
    document: linkValueSchema,
    ...sharedAttrs,
  }),
  z.object({
    kind: z.literal('external'),
    href: externalHrefSchema,
    ...sharedAttrs,
  }),
  z.object({
    kind: z.literal('asset'),
    asset: assetLinkRefSchema,
    download: z.boolean().nullish(),
    ...sharedAttrs,
  }),
])

export type LinkMarkValue = z.infer<typeof linkMarkAttrsSchema>

export function composeHref(
  base: string,
  query?: string | null,
  anchor?: string | null,
) {
  const search = query?.replace(/^\?/u, '').trim()
  const fragment = anchor?.replace(/^#/u, '').trim()
  const hashAt = base.indexOf('#')
  const path = hashAt === -1 ? base : base.slice(0, hashAt)
  const hash = hashAt === -1 ? '' : base.slice(hashAt)
  const separator = path.includes('?') ? '&' : '?'
  return `${path}${search ? `${separator}${search}` : ''}${
    fragment ? `#${fragment}` : hash
  }`
}

/** Turns a document link into a URL; routing lives outside core. */
export type DocumentHrefResolver = (value: LinkFieldValue) => string | null

interface LinkHrefResolvers {
  asset: (asset: AssetFieldValue) => string | null
  document: (document: LinkFieldValue) => string | null
}

interface LinkHrefSources {
  kind: LinkKind
  asset: AssetFieldValue | null
  document: LinkFieldValue | null
  href: string | null
}

/** The base href, before query and anchor; each caller supplies its own sources. */
export function resolveLinkHref(
  attrs: LinkHrefSources,
  resolvers: LinkHrefResolvers,
) {
  if (attrs.kind === 'asset') {
    return attrs.asset ? resolvers.asset(attrs.asset) : null
  }
  if (attrs.kind === 'document') {
    return attrs.document ? resolvers.document(attrs.document) : null
  }
  return externalHrefSchema.safeParse(attrs.href).data ?? null
}

export function linkRel(target: LinkTarget | null | undefined) {
  return target === '_blank' ? 'noopener noreferrer' : undefined
}
