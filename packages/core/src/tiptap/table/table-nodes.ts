import type { Extensions } from '@tiptap/core'
import type { DOMOutputSpec, Node as PMNode } from '@tiptap/pm/model'

import { mergeAttributes } from '@tiptap/core'
import {
  Table,
  TableCell,
  type TableCellOptions,
  TableHeader,
  type TableHeaderOptions,
  type TableOptions,
  TableRow,
  type TableRowOptions,
} from '@tiptap/extension-table'
import { Plugin } from '@tiptap/pm/state'
import { TableView } from '@tiptap/pm/tables'

import type { RichTextNodeClasses } from '#schema'

import { classOrEmpty } from '#tiptap/extensions/class-or-empty.js'

import { isCellColor } from './cell-color.js'
import {
  COLUMN_AUTO_WIDTH,
  COLUMN_MIN_WIDTH,
  columnLayout,
} from './table-columns.js'
import { handleRightToLeftKeys } from './table-keys.js'
import { TABLE_NODE_NAME } from './table-name.js'

function backgroundAttribute() {
  return {
    default: null,
    parseHTML: (element: HTMLElement) => {
      const color = element.dataset['background']
      return isCellColor(color) ? color : null
    },
    renderHTML: ({ background }: Record<string, unknown>) =>
      isCellColor(background)
        ? {
            'data-background': background,
            style: `background-color: ${background}`,
          }
        : {},
  }
}

interface Enabled {
  /** Whether pasted markup makes the node; stored documents always do. */
  enabled: boolean
}

const BodyRow = TableRow.extend<TableRowOptions & Enabled>({
  parseHTML() {
    return this.options.enabled ? this.parent!() : []
  },
})

const ColoredCell = TableCell.extend<TableCellOptions & Enabled>({
  addAttributes() {
    return { ...this.parent?.(), background: backgroundAttribute() }
  },
  parseHTML() {
    return this.options.enabled ? this.parent!() : []
  },
})

const ColoredHeader = TableHeader.extend<TableHeaderOptions & Enabled>({
  addAttributes() {
    return { ...this.parent?.(), background: backgroundAttribute() }
  },
  parseHTML() {
    return this.options.enabled ? this.parent!() : []
  },
})

/** Inline, as a page's own typography may size tables by their content. */
const TABLE_LAYOUT = 'fixed'

const pixels = (width: number | null) => (width === null ? '' : `${width}px`)

class ColumnsView extends TableView {
  constructor(node: PMNode, attributes: Record<string, unknown>) {
    super(node, COLUMN_AUTO_WIDTH)
    this.table.style.tableLayout = TABLE_LAYOUT
    for (const [name, value] of Object.entries(attributes)) {
      if (value != null) this.table.setAttribute(name, String(value))
    }
  }
}

/** In a wrapper that scrolls it sideways. */
function renderTable(
  node: PMNode,
  attributes: Record<string, unknown>,
): DOMOutputSpec {
  const { columns, width, minWidth } = columnLayout(node)
  const size =
    width === null
      ? `min-width: ${pixels(minWidth)}`
      : `width: ${pixels(width)}`
  const style = `table-layout: ${TABLE_LAYOUT}; ${size}`
  return [
    'div',
    { class: 'tableWrapper' },
    [
      'table',
      mergeAttributes(attributes, { style }),
      [
        'colgroup',
        {},
        ...columns.map((column) => [
          'col',
          column ? { style: `width: ${pixels(column)}` } : {},
        ]),
      ],
      ['tbody', 0],
    ],
  ]
}

/**
 * Outside the `block` group, so only the document holds tables. A plugin brings
 * the node view, as one of the extension makes every editor rebuild its document
 * as it mounts.
 */
const DocumentTable = Table.extend<TableOptions & Enabled>({
  group: '',

  parseHTML() {
    return this.options.enabled ? this.parent!() : []
  },

  renderHTML({ node, HTMLAttributes }) {
    return renderTable(
      node,
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes),
    )
  },

  addNodeView: null,

  addProseMirrorPlugins() {
    const { HTMLAttributes } = this.options
    return [
      new Plugin({
        props: {
          nodeViews: {
            [TABLE_NODE_NAME]: (node) => new ColumnsView(node, HTMLAttributes),
          },
          handleKeyDown: handleRightToLeftKeys,
        },
      }),
      ...(this.parent?.() ?? []),
    ]
  },
})

/** Part of every schema, as the shared document loses nodes its schema lacks; `enabled` lets pasted tables in. */
export function tableExtensions(
  classes: RichTextNodeClasses,
  enabled: boolean,
): Extensions {
  const options = (className: string | undefined) => ({
    ...classOrEmpty(className),
    enabled,
  })
  return [
    DocumentTable.configure({
      ...options(classes.table),
      cellMinWidth: COLUMN_MIN_WIDTH,
    }),
    BodyRow.configure(options(classes.tableRow)),
    ColoredHeader.configure(options(classes.tableHeader)),
    ColoredCell.configure(options(classes.tableCell)),
  ]
}
