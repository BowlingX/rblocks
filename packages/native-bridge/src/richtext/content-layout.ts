import {
  type BlockGeometry,
  measureBlocks,
  measureSelectedAsset,
} from '@rblocks/core/internal/tiptap/blocks/index.js'
import {
  measureTables,
  type TableGeometry,
} from '@rblocks/core/internal/tiptap/table/index.js'

import type { ContentLayout, Rect } from '#protocol'

import type { FieldEditor } from './richtext-store.js'

type Project = (rect: Rect) => Rect

/** In its document's client coordinates. */
interface MeasuredContent {
  blocks: BlockGeometry[]
  tables: TableGeometry[]
  caretBlock: number | null
  asset: Rect | null
}

/** Without the blocks, beside which only the canvas shows a control. */
export function measureTools(editor: FieldEditor): MeasuredContent {
  return {
    blocks: [],
    tables: measureTables(editor),
    caretBlock: null,
    asset: measureSelectedAsset(editor),
  }
}

export function measureContent(editor: FieldEditor): MeasuredContent {
  const { $head } = editor.state.selection
  const caretBlock = $head.index(0)
  return {
    ...measureTools(editor),
    blocks: measureBlocks(editor),
    caretBlock: caretBlock < $head.node(0).childCount ? caretBlock : null,
  }
}

const NOWHERE = { x: 0, y: 0, width: 0, height: 0 }

/** `project` moves and never scales. */
export function placeContent(
  { blocks, tables, caretBlock, asset }: MeasuredContent,
  project: Project,
): ContentLayout {
  const toX = (x: number) => project({ ...NOWHERE, x }).x
  const toY = (y: number) => project({ ...NOWHERE, y }).y
  return {
    caretBlock,
    asset: asset && project(asset),
    blocks: blocks.map(({ rect, ...block }) => ({
      ...block,
      rect: project(rect),
    })),
    tables: tables.map(({ visible, columns, rows, ...table }) => ({
      ...table,
      joinedRows: [...table.joinedRows],
      joinedColumns: [...table.joinedColumns],
      visible: {
        left: toX(visible.left),
        right: toX(visible.right),
        bottom: toY(visible.bottom),
      },
      columns: columns.map((x) => toX(x)),
      rows: rows.map((y) => toY(y)),
    })),
  }
}
