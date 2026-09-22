import type { Editor } from '@tiptap/core'

import { NodeSelection } from '@tiptap/pm/state'

import { ASSET_NODE_NAME, readAssetNodeAttrs } from './asset-attrs.js'

/** The asset node the selection sits on, else null. */
export function selectedAssetNode(editor: Editor | null | undefined) {
  if (!editor || editor.isDestroyed) return null
  const { selection } = editor.state
  if (!(selection instanceof NodeSelection)) return null
  if (selection.node.type.name !== ASSET_NODE_NAME) return null
  return {
    pos: selection.from,
    attrs: readAssetNodeAttrs(selection.node.attrs),
  }
}
