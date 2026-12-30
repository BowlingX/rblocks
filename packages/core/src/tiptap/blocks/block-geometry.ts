import { type Editor, isNodeEmpty } from '@tiptap/core'

import { selectedAssetNode } from '#tiptap/extensions/selected-asset-node.js'

import { blockIds } from './block-ids.js'

/** In the document's client coordinates. */
export interface BlockGeometry {
  readonly id: number
  readonly rect: { x: number; y: number; width: number; height: number }
  /** The first line's height. */
  readonly firstLine: number
  readonly isEmpty: boolean
  readonly isRightToLeft: boolean
}

const pixels = (length = '') => Number(length.replace('px', '') || Number.NaN)

function firstLineHeight(
  { lineHeight, fontSize }: CSSStyleDeclaration,
  height: number,
) {
  const line = pixels(lineHeight)
  const measured = Number.isNaN(line) ? pixels(fontSize) * 1.4 : line
  return Number.isNaN(measured) ? height : Math.min(measured, height)
}

export function measureBlocks(editor: Editor): BlockGeometry[] {
  const { state, view } = editor
  const ids = blockIds(editor)
  const blocks: BlockGeometry[] = []
  state.doc.forEach((node, pos, index) => {
    const element = view.nodeDOM(pos) as HTMLElement | null
    if (!element) return
    const { left, top, width, height } = element.getBoundingClientRect()
    const style = getComputedStyle(element)
    blocks.push({
      id: ids[index]!,
      rect: { x: left, y: top, width, height },
      firstLine: node.isTextblock ? firstLineHeight(style, height) : height,
      isEmpty: node.isTextblock && isNodeEmpty(node),
      isRightToLeft: style.direction === 'rtl',
    })
  })
  return blocks
}

/** Without its caption; null while the selection is on no asset block. */
export function measureSelectedAsset(editor: Editor) {
  const selected = selectedAssetNode(editor)
  const block =
    selected && (editor.view.nodeDOM(selected.pos) as HTMLElement | null)
  if (!block) return null
  const media = block.querySelector('img, video') ?? block
  const { left, top, width, height } = media.getBoundingClientRect()
  return { x: left, y: top, width, height }
}
