'use client'

import { useCallback, useEffect, useMemo, useRef } from 'react'

import type { ComponentRegistry, SchemaRegistry } from '@rblocks/core/cms'
import type { LookupTransport } from '@rblocks/core/cms/lookups'
import type * as z from 'zod'

import type { NativeMessages } from '#protocol'
import type { SiteSchemas } from '#site'
import type { MessageHandlers } from '#transport'

import { Configured, useBridge, useBridgeHandlers } from '#bridge'
import { ComponentSheet } from '#components'
import {
  describeAssetMetadata,
  validateAssetMetadata,
} from '#inspector/asset-metadata.js'
import { useFormLanguage } from '#inspector/form-language.js'
import { useLookupAndColorHandlers } from '#inspector/lookup-and-color-handlers.js'
import {
  csvText,
  describeSite,
  describeValueForm,
  parseValue,
  readCsvPart,
  valueDefaults,
  valueSchemaOf,
} from '#site'
import { collectionNamed } from '#site/value-schema.js'
import { BridgeError } from '#transport'

import type { SitePreview } from './site-preview.js'

export interface SiteSurfaceProps extends SiteSchemas {
  /** The site's components, whose previews the page draws for native to photograph; without them, `components.render` is answered `unsupported`. */
  registry?: ComponentRegistry<SchemaRegistry> | undefined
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
  schemas: unknown,
  metadata: unknown,
  previews: boolean,
) {
  const { runtime } = useBridge()
  const described = useRef(false)
  useEffect(() => {
    if (!described.current) return
    described.current = false
    runtime.emit('site.changed', { revision, locale })
  }, [runtime, revision, locale, schemas, metadata, previews])
  return useCallback(() => {
    described.current = true
  }, [])
}

function valueHandlers(schemas: SiteSchemas) {
  const collectionOf = (name: string) =>
    collectionNamed(schemas.collections, name)
  return {
    'forms.defaults': ({ schema, value }) => ({
      value: valueDefaults(valueSchemaOf(schemas, schema), value),
    }),
    'forms.parse': ({ schema, value }) =>
      parseValue(valueSchemaOf(schemas, schema), value),
    'csv.read': ({ collection, ...part }) =>
      readCsvPart(collectionOf(collection), part),
    'csv.write': async ({ collection, ...part }) => ({
      text: await csvText(collectionOf(collection), part),
    }),
  } satisfies Handlers
}

function previewHandlers(preview: SiteSurfaceProps['preview']) {
  return {
    'site.preview': async ({ target, live }) => ({
      href: await previewOf(preview).open(target, live),
    }),
    'site.endPreview': async () => {
      await previewOf(preview).end()
      return {}
    },
  } satisfies Handlers
}

function SiteHandlers({
  collections,
  documentTypes,
  assetMetadataSchema,
  lookups,
  preview,
  revision = null,
}: Omit<SiteSurfaceProps, 'registry'>) {
  const language = useFormLanguage()
  const { locale } = language
  const schemas = useMemo(
    () => ({ collections, documentTypes }),
    [collections, documentTypes],
  )
  const described = useSiteChanged(
    revision,
    locale,
    schemas,
    assetMetadataSchema,
    preview !== undefined,
  )
  useLookupAndColorHandlers(lookups)
  const handlers = useMemo<Handlers>(() => {
    return {
      'site.describe': () => {
        described()
        return describeSite({
          ...schemas,
          assetMetadata: assetMetadataSchema !== undefined,
          preview: preview !== undefined,
          revision,
          locale,
          label: language.label,
        })
      },
      'forms.describe': async ({ schema }) => {
        described()
        const form = await describeValueForm(
          valueSchemaOf(schemas, schema),
          language,
        )
        return { form, locale }
      },
      ...valueHandlers(schemas),
      ...previewHandlers(preview),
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
    schemas,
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
 * the site's collections, document types and asset metadata in the page's
 * language, gives the form, defaults and parsed value of an item or of a
 * document's properties, reads and writes CSV, runs lookups and colors, opens previews and draws component previews once native
 * configured it. Says `site.changed` when what it described changes.
 */
export function SiteSurface({ registry, ...props }: SiteSurfaceProps) {
  return (
    <Configured>
      <SiteHandlers {...props} />
      {registry && <ComponentSheet registry={registry} />}
    </Configured>
  )
}
