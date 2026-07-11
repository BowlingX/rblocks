import type { JSONContent } from '@tiptap/core'

import type { AssetDeliveryRaw, AssetFieldValue } from '#fields/asset/types.js'

import { ASSET_RESOLVER_NAME } from '#fields/asset/control-names.js'
import { collectRichTextAssetMarkers } from '#tiptap/extensions'
import { isProseMirrorJson } from '#tiptap/json.js'
import {
  createAssetDeliveryRenderer,
  createAssetLinkMarkRenderer,
} from '#tiptap/renderers'

import type { CachedResolve } from './resolve-external-fields.js'

import {
  type RichTextRenderFn,
  getRichTextMetaFromSchema,
  renderRichTextJsonToReact,
  renderStaticRichText,
} from '../richtext.js'

interface StaticRichTextAssetsProps {
  json: Record<string, unknown>
  markers: AssetFieldValue[]
  meta: ReturnType<typeof getRichTextMetaFromSchema>
  cachedResolve: CachedResolve
}

function toRows(resolved: unknown): Map<string, AssetDeliveryRaw> {
  const rows = Array.isArray(resolved) ? (resolved as AssetDeliveryRaw[]) : []
  return new Map(rows.map((row) => [row.id, row]))
}

async function StaticRichTextAssets({
  json,
  markers,
  meta,
  cachedResolve,
}: StaticRichTextAssetsProps) {
  const byId = await cachedResolve(ASSET_RESOLVER_NAME, {
    value: markers,
    config: meta.assets?.image ? { image: meta.assets.image } : undefined,
  })
    .then(toRows)
    .catch(() => new Map<string, AssetDeliveryRaw>())

  return renderRichTextJsonToReact(
    json,
    undefined,
    meta.nodeClasses,
    meta.singleBlock,
    { asset: createAssetDeliveryRenderer(byId, meta.nodeClasses?.asset) },
    {
      assetLink: createAssetLinkMarkRenderer(byId, meta.nodeClasses?.assetLink),
    },
  )
}

/**
 * The static-render richtext function: asset-free fields render synchronously
 * with the base mapping; fields containing asset nodes resolve all their
 * markers in one batched `blocks:asset` call inside an async server
 * component. Without a resolver, asset nodes fall back to placeholders.
 */
export function createStaticRichTextRender(
  cachedResolve: CachedResolve | null,
): RichTextRenderFn {
  return (value, fieldPath, fieldSchema) => {
    if (!isProseMirrorJson(value)) return

    const markers = cachedResolve
      ? collectRichTextAssetMarkers(value as JSONContent)
      : undefined
    if (!cachedResolve || !markers?.length) {
      return renderStaticRichText(value, fieldPath, fieldSchema)
    }

    return (
      <StaticRichTextAssets
        json={value}
        markers={markers}
        meta={getRichTextMetaFromSchema(fieldSchema)}
        cachedResolve={cachedResolve}
      />
    )
  }
}
