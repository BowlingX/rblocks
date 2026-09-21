import type { Editor } from '@tiptap/core'

import { NodeSelection } from '@tiptap/pm/state'

import {
  ASSET_NODE_NAME,
  readAssetNodeAttrs,
} from '../extensions/asset-attrs.js'
import { liveEditor } from './live-editor.js'

/** The asset node the selection sits on, else null. */
export function selectedAssetNode(editor: Editor | null) {
  const selection = liveEditor(editor)?.state.selection
  if (!(selection instanceof NodeSelection)) return null
  if (selection.node.type.name !== ASSET_NODE_NAME) return null
  return {
    pos: selection.from,
    attrs: readAssetNodeAttrs(selection.node.attrs),
  }
}
