import { attributeSelector } from '#utils/attribute-selector'

import type { Column, RowData } from './table-features.js'

import { columnVar } from './column-size-vars.js'

/** Width of the column's widest rendered cell, measured under a `max-content` track. */
export function measureColumnContentWidth<TData extends RowData>(
  tableElement: HTMLTableElement,
  column: Column<TData>,
) {
  const property = columnVar(column.id, 'size')
  const previous = tableElement.style.getPropertyValue(property)
  tableElement.style.setProperty(property, 'max-content')
  let width = 0
  for (const cell of tableElement.querySelectorAll(
    attributeSelector('data-column-id', column.id),
  )) {
    width = Math.max(width, cell.getBoundingClientRect().width)
  }
  tableElement.style.setProperty(property, previous)
  return Math.ceil(width)
}
