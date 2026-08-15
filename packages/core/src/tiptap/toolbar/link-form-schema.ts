import type { IntlShape } from 'react-intl'

import { z } from 'zod'

import type { RichTextAssetsMeta } from '#schema'

import { asset } from '#fields/asset/asset.js'
import { link } from '#fields/link/link.js'
import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '#schema'
import { isAllowedHref } from '#tiptap/extensions'

import { messages } from './link-form-schema.lang.js'

const NO_QUERY_MARKERS = /^[^?#\s]*$/u
const NO_ANCHOR_MARKERS = /^[^#\s]*$/u

function optionsGroup(intl: IntlShape) {
  return field.object(
    {
      target: field
        .enum({
          label: intl.formatMessage(messages.targetLabel),
          options: [
            { value: '_self', label: intl.formatMessage(messages.targetSelf) },
            {
              value: '_blank',
              label: intl.formatMessage(messages.targetBlank),
            },
          ],
        })
        .default('_self'),
      query: field
        .string({
          label: intl.formatMessage(messages.queryLabel),
          placeholder: intl.formatMessage(messages.queryPlaceholder),
          labelPosition: 'top',
        })
        .refine((value) => NO_QUERY_MARKERS.test(value), {
          error: intl.formatMessage(messages.queryInvalid),
        })
        .optional(),
      anchor: field
        .string({
          label: intl.formatMessage(messages.anchorLabel),
          placeholder: intl.formatMessage(messages.anchorPlaceholder),
          labelPosition: 'top',
        })
        .refine((value) => NO_ANCHOR_MARKERS.test(value), {
          error: intl.formatMessage(messages.anchorInvalid),
        })
        .optional(),
    },
    { label: intl.formatMessage(messages.optionsLabel), widget: 'collapsed' },
  )
}

function documentBranch(intl: IntlShape) {
  return field.object({
    kind: z.literal('document'),
    documentRef: link({
      label: intl.formatMessage(messages.documentLabel),
      placeholder: intl.formatMessage(messages.documentPlaceholder),
    }).refine((value) => value !== null, {
      error: intl.formatMessage(messages.documentRequired),
    }),
  })
}

function externalBranch(intl: IntlShape) {
  return field.object({
    kind: z.literal('external'),
    url: field
      .string({
        label: intl.formatMessage(messages.urlLabel),
        placeholder: 'https://example.com',
        labelPosition: 'top',
      })
      .refine(isAllowedHref, {
        error: intl.formatMessage(messages.urlInvalid),
      }),
  })
}

function assetBranch(intl: IntlShape, assets: RichTextAssetsMeta) {
  return field.object({
    kind: z.literal('asset'),
    assetRef: asset({
      label: intl.formatMessage(messages.assetLabel),
      // Cropping a link target makes no sense, so the picker offers no edit.
      imageEdit: false,
      ...(assets.accept ? { accept: assets.accept } : {}),
    }).refine((value) => value !== null, {
      error: intl.formatMessage(messages.assetRequired),
    }),
    download: field
      .boolean({ label: intl.formatMessage(messages.downloadLabel) })
      .default(false),
  })
}

/**
 * `field.discriminatedUnion` takes a tuple, so the asset branch is added by a
 * second literal call rather than a spread.
 */
function destinationUnion(
  intl: IntlShape,
  assets: RichTextAssetsMeta | null | undefined,
) {
  const meta = {
    widget: 'plain' as const,
    label: intl.formatMessage(messages.destinationLabel),
    discriminatorLabel: intl.formatMessage(messages.kindLabel),
    discriminatorWidget: 'radio' as const,
    optionLabels: {
      document: intl.formatMessage(messages.kindDocument),
      external: intl.formatMessage(messages.kindExternal),
      asset: intl.formatMessage(messages.kindAsset),
    },
  }
  return assets
    ? field.discriminatedUnion(
        'kind',
        [documentBranch(intl), externalBranch(intl), assetBranch(intl, assets)],
        meta,
      )
    : field.discriminatedUnion(
        'kind',
        [documentBranch(intl), externalBranch(intl)],
        meta,
      )
}

export function buildLinkFormDefinition(
  intl: IntlShape,
  assets?: RichTextAssetsMeta | null,
) {
  return defineComponent({
    type: 'richtextLink',
    props: field.object({
      destination: destinationUnion(intl, assets),
      options: optionsGroup(intl),
    }),
  })
}

export function buildLinkFormSchemaProps(
  intl: IntlShape,
  assets?: RichTextAssetsMeta | null,
) {
  return componentSchemaToFormSchemaProps(buildLinkFormDefinition(intl, assets))
}
