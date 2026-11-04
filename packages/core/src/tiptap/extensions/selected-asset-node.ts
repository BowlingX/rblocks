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

/** Shows or hides the caption of the selected asset node: shown inherits it again, hidden stores `false`; false while no asset node is selected. */
export function showSelectedAssetCaption(
  editor: Editor | null | undefined,
  shown: boolean,
) {
  if (!editor || !selectedAssetNode(editor)) return false
  return editor
    .chain()
    .focus()
    .updateAttributes(ASSET_NODE_NAME, { caption: shown ? null : false })
    .run()
}
