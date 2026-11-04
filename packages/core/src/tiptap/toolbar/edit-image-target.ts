import type { Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'

import { type ProsemirrorBinding, ySyncPluginKey } from '@tiptap/y-tiptap'

import type { ImageEditValue } from '#cms/assets/image-edit'
import type { AssetMetadataOverride } from '#fields/asset/types.js'

import {
  diffImageEdit,
  toImageEditValue,
} from '#fields/controls/asset-edit-value.js'

import {
  ASSET_NODE_NAME,
  readAssetNodeAttrs,
} from '../extensions/asset-attrs.js'
import { selectedAssetNode } from '../extensions/selected-asset-node.js'

type YElement =
  ProsemirrorBinding['mapping'] extends Map<infer K, unknown> ? K : never

/** Snapshotted at open: the dialog must not follow the selection while it edits. */
export interface EditTarget {
  pos: number
  /** The placement's collaborative element, which survives concurrent edits; null without collaboration. */
  element: YElement | null
  id: string
  value: ImageEditValue
}

function syncBinding(editor: Editor) {
  const state = ySyncPluginKey.getState(editor.state) as
    | { binding?: ProsemirrorBinding }
    | undefined
  return state?.binding ?? null
}

function elementOf(editor: Editor, pos: number) {
  const node = editor.state.doc.nodeAt(pos)
  const binding = syncBinding(editor)
  if (!node || !binding) return null
  for (const [element, mapped] of binding.mapping) {
    if (mapped === node) return element
  }
  return null
}

export function selectedImageId(editor: Editor | null) {
  const selected = selectedAssetNode(editor)
  return (selected?.attrs.kind === 'image' && selected.attrs.id) || null
}

export function editTarget(editor: Editor | null): EditTarget | null {
  const id = selectedImageId(editor)
  const selected = selectedAssetNode(editor)
  if (!editor || !id || !selected) return null
  return {
    pos: selected.pos,
    element: elementOf(editor, selected.pos),
    id,
    value: toImageEditValue(selected.attrs),
  }
}

function positionOf(live: Editor, wanted: Node): number | null {
  let found: number | null = null
  live.state.doc.descendants((node, pos) => {
    if (node === wanted) found = pos
    return found === null
  })
  return found
}

function livePosition(live: Editor, target: EditTarget) {
  if (!target.element) return target.pos
  if (target.element._item?.deleted) return null
  const mapped = syncBinding(live)?.mapping.get(target.element)
  return mapped && !Array.isArray(mapped) ? positionOf(live, mapped) : null
}

/** The placement the dialog opened on, wherever concurrent edits moved it; null once it is gone. */
function liveTarget(live: Editor, target: EditTarget) {
  const pos = livePosition(live, target)
  if (pos === null) return null
  const node = live.state.doc.nodeAt(pos)
  const placed =
    node?.type.name === ASSET_NODE_NAME && node.attrs['id'] === target.id
  return placed ? { node, pos } : null
}

/** The attrs an edit from `previous` to `next` writes onto an asset node whose override is `liveMetadata` now: only the changed ones, `priority` as `true | null`. Empty when nothing changed. */
export function editedAssetAttrs(
  previous: ImageEditValue,
  next: ImageEditValue,
  liveMetadata: AssetMetadataOverride | null,
) {
  const { priority, ...diff } = diffImageEdit(previous, next, liveMetadata)
  return {
    ...diff,
    ...(priority !== undefined && { priority: priority || null }),
  }
}

/** Writes only the attrs the dialog changed, so a concurrent edit of another attr survives. */
export function writeEdit(
  live: Editor,
  target: EditTarget,
  next: ImageEditValue,
) {
  const found = liveTarget(live, target)
  if (!found) return
  const { node, pos } = found

  live
    .chain()
    .focus()
    .setNodeSelection(pos)
    .updateAttributes(
      ASSET_NODE_NAME,
      editedAssetAttrs(
        target.value,
        next,
        readAssetNodeAttrs(node.attrs).metadata,
      ),
    )
    .run()
}
