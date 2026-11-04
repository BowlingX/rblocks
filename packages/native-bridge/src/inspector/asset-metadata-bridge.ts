'use client'

import { useMemo } from 'react'

import type * as z from 'zod'

import type { NativeMessages } from '#protocol'
import type { MessageHandlers } from '#transport'

import { useBridgeHandlers } from '#bridge'

import {
  describeAssetMetadata,
  validateAssetMetadata,
} from './asset-metadata.js'
import { useFormLanguage, useStaleForms } from './form-language.js'

/**
 * Describes and validates the site's own asset metadata for native in the
 * page's language. Says `inspector.invalidated` when the language changes
 * after it described the form.
 */
export function AssetMetadataBridge({
  assetMetadataSchema,
}: {
  assetMetadataSchema: z.ZodType | undefined
}) {
  const language = useFormLanguage()
  const describing = useStaleForms(language.locale)
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'assets.describeMetadata': async () => {
        describing(language.locale)
        return {
          form: await describeAssetMetadata(assetMetadataSchema, language),
          locale: language.locale,
        }
      },
      'assets.validateMetadata': ({ value }) => ({
        issues: validateAssetMetadata(assetMetadataSchema, value),
      }),
    }),
    [assetMetadataSchema, language, describing],
  )
  useBridgeHandlers(handlers)
  return null
}
