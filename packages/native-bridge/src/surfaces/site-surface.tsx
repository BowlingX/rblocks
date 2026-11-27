'use client'

import { useCallback, useEffect, useMemo, useRef } from 'react'

import type { LookupTransport } from '@rblocks/core/cms/lookups'
import type { CollectionRegistry } from '@rblocks/core/schema'
import type * as z from 'zod'

import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import type { NativeMessages } from '#protocol'
import type { MessageHandlers } from '#transport'

import { Configured, useBridge, useBridgeHandlers } from '#bridge'
import {
  describeAssetMetadata,
  validateAssetMetadata,
} from '#inspector/asset-metadata.js'
import { useFormLanguage } from '#inspector/form-language.js'
import { useLookupAndColorHandlers } from '#inspector/lookup-and-color-handlers.js'
import {
  collectionDefaults,
  csvText,
  describeCollectionForm,
  describeSite,
  parseItem,
  readCsvPart,
} from '#site'
import { BridgeError } from '#transport'

import type { SitePreview } from './site-preview.js'

export interface SiteSurfaceProps {
  collections?: CollectionRegistry | undefined
  /** The site's own asset metadata, which the page describes and validates for native's asset library. */
  assetMetadataSchema?: z.ZodType | undefined
  /** Runs the lookups of item and asset fields; without one, native's lookups are answered `unsupported`. */
  lookups?: LookupTransport | undefined
  /** Without one, `site.preview` is answered `unsupported`. */
  preview?: SitePreview | undefined
  /** The revision of the site's code, from the page that served this one. */
  revision?: string | null
}

type Handlers = MessageHandlers<NativeMessages>

function collectionIn(collections: CollectionRegistry | undefined) {
  return (name: string) => {
    const collection = collections && ownValue(collections, name)
    if (!collection) {
      throw new BridgeError({
        code: 'not_found',
        message: `No collection ${name}`,
      })
    }
    return collection
  }
}

function previewOf(preview: SitePreview | undefined) {
  if (!preview) {
    throw new BridgeError({
      code: 'unsupported',
      message: 'This site has no preview',
    })
  }
  return preview
}

/** Says `site.changed` once what was described changes: the language, the revision, or the site's code after a reload in place. Returns what marks a description. */
function useSiteChanged(
  revision: string | null,
  locale: string,
  collections: unknown,
  metadata: unknown,
) {
  const { runtime } = useBridge()
  const described = useRef(false)
  useEffect(() => {
    if (!described.current) return
    described.current = false
    runtime.emit('site.changed', { revision, locale })
  }, [runtime, revision, locale, collections, metadata])
  return useCallback(() => {
    described.current = true
  }, [])
}

function SiteHandlers({
  collections,
  assetMetadataSchema,
  lookups,
  preview,
  revision = null,
}: SiteSurfaceProps) {
  const language = useFormLanguage()
  const { locale } = language
  const described = useSiteChanged(
    revision,
    locale,
    collections,
    assetMetadataSchema,
  )
  useLookupAndColorHandlers(lookups)
  const handlers = useMemo<Handlers>(() => {
    const collectionOf = collectionIn(collections)
    return {
      'site.describe': () => {
        described()
        return describeSite({
          collections,
          assetMetadata: assetMetadataSchema !== undefined,
          preview: preview !== undefined,
          revision,
          locale,
        })
      },
      'collections.describeForm': async ({ collection }) => {
        described()
        const form = await describeCollectionForm(
          collectionOf(collection),
          language,
        )
        return { form, locale }
      },
      'collections.defaults': ({ collection, value }) => ({
        value: collectionDefaults(collectionOf(collection), value),
      }),
      'collections.parse': ({ collection, value }) =>
        parseItem(collectionOf(collection), value),
      'csv.read': ({ collection, ...part }) =>
        readCsvPart(collectionOf(collection), part),
      'csv.write': async ({ collection, ...part }) => ({
        text: await csvText(collectionOf(collection), part),
      }),
      'site.preview': async ({ target, live }) => ({
        href: await previewOf(preview).open(target, live),
      }),
      'site.endPreview': async () => {
        await previewOf(preview).end()
        return {}
      },
      'assets.describeMetadata': async () => {
        described()
        const form = await describeAssetMetadata(assetMetadataSchema, language)
        return { form, locale }
      },
      'assets.validateMetadata': ({ value }) => ({
        issues: validateAssetMetadata(assetMetadataSchema, value),
      }),
    }
  }, [
    collections,
    assetMetadataSchema,
    preview,
    revision,
    language,
    locale,
    described,
  ])
  useBridgeHandlers(handlers)
  return null
}

/**
 * The page native keeps per signed-in session without a document: describes
 * the site's collections and asset metadata in the page's language, gives an
 * item's form, defaults and parsed value, reads and writes CSV, runs lookups
 * and colors and opens previews once native configured it. Says
 * `site.changed` when what it described changes.
 */
export function SiteSurface(props: SiteSurfaceProps) {
  return (
    <Configured>
      <SiteHandlers {...props} />
    </Configured>
  )
}
