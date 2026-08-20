import type { JSONContent } from '@tiptap/core'
import type { z } from 'zod'

import type { AssetDeliveryRaw } from '#fields/asset/types.js'

import { assetVariantKey } from '#cms/assets'
import { ASSET_RESOLVER_NAME } from '#fields/asset/control-names.js'
import { collectRichTextAssetMarkers } from '#tiptap/extensions/asset-node.js'
import { isProseMirrorJson } from '#tiptap/json.js'
import {
  createAssetDeliveryRenderer,
  createLinkMarkRenderer,
  type DocumentHrefResolver,
} from '#tiptap/renderers'

import type { CachedResolve } from './resolve-external-fields.js'

import {
  type RichTextRenderFn,
  getRichTextMetaFromSchema,
  processPropsForRender,
  renderRichTextJsonToReact,
} from '../richtext.js'

type DeliveryRows = Map<string, AssetDeliveryRaw>

const NO_ROWS: DeliveryRows = new Map()

// Keyed by the transform the row carries: the document is never re-walked.
function toRows(resolved: unknown): DeliveryRows {
  const rows = Array.isArray(resolved) ? (resolved as AssetDeliveryRaw[]) : []
  return new Map(
    rows.map((row) => [assetVariantKey(row.id, row.transform), row]),
  )
}

function renderWithRows(
  value: Record<string, unknown>,
  fieldSchema: z.ZodType | undefined,
  rows: DeliveryRows,
  resolveDocumentHref: DocumentHrefResolver | undefined,
) {
  const meta = getRichTextMetaFromSchema(fieldSchema)
  return renderRichTextJsonToReact(
    value,
    undefined,
    meta.nodeClasses,
    meta.singleBlock,
    { asset: createAssetDeliveryRenderer(rows, meta.nodeClasses?.asset) },
    {
      link: createLinkMarkRenderer({
        rows,
        resolveDocumentHref,
        className: meta.nodeClasses?.link,
      }),
    },
  )
}

export function createStaticRichTextRender(
  rowsByField: Map<string, DeliveryRows>,
  resolveDocumentHref?: DocumentHrefResolver,
): RichTextRenderFn {
  return (value, fieldPath, fieldSchema) => {
    if (!isProseMirrorJson(value)) return
    const rows = rowsByField.get(fieldPath) ?? NO_ROWS
    return renderWithRows(value, fieldSchema, rows, resolveDocumentHref)
  }
}

interface RichTextAssetRequest {
  fieldPath: string
  input: { value: unknown; config?: { image: unknown } }
}

export function richTextAssetRequests(
  props: Record<string, unknown>,
  propsSchema: z.ZodType | undefined,
): RichTextAssetRequest[] {
  const requests: RichTextAssetRequest[] = []

  processPropsForRender(props, propsSchema, '', (value, fieldPath, schema) => {
    if (!isProseMirrorJson(value)) return
    const markers = collectRichTextAssetMarkers(value as JSONContent)
    // Not `undefined`: that walks the document as if it were props.
    if (markers.length === 0) return null

    const meta = getRichTextMetaFromSchema(schema)
    requests.push({
      fieldPath,
      input: {
        value: markers,
        ...(meta.assets?.image ? { config: { image: meta.assets.image } } : {}),
      },
    })
    return null
  })

  return requests
}

/**
 * Resolved here rather than inside an async component: a pending element in a
 * prop is a shape the RSC payload handles badly, tripping Next's debug-info
 * transfer in dev.
 */
export async function resolveRichTextAssets(
  props: Record<string, unknown>,
  propsSchema: z.ZodType | undefined,
  cachedResolve: CachedResolve | null,
  resolveDocumentHref?: DocumentHrefResolver,
): Promise<RichTextRenderFn> {
  const rowsByField = new Map<string, DeliveryRows>()
  if (!cachedResolve) {
    return createStaticRichTextRender(rowsByField, resolveDocumentHref)
  }

  await Promise.all(
    richTextAssetRequests(props, propsSchema).map(({ fieldPath, input }) =>
      cachedResolve(ASSET_RESOLVER_NAME, input)
        .then(toRows)
        .catch(() => new Map<string, AssetDeliveryRaw>())
        .then((rows) => rowsByField.set(fieldPath, rows)),
    ),
  )
  return createStaticRichTextRender(rowsByField, resolveDocumentHref)
}
