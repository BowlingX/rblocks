'use client'

import { type DragEvent, useCallback, useState } from 'react'

import { cx } from 'cva'
import { FormattedMessage, useIntl } from 'react-intl'

import type { PageDocument, SchemaRegistry } from '#cms'

import { DRAG_TYPE_CREATE } from '#ui/dnd-constants'

import { messages } from './empty-structure-drop-zone.lang.js'
import styles from './empty-structure-drop-zone.module.css'

interface Props {
  doc: PageDocument<SchemaRegistry>
}

/**
 * Drop target shown when the StructureTree is empty (root has no children).
 * Accepts a component drag from the add-component popover and appends a new
 * node at the root of the document.
 */
export function EmptyStructureDropZone({ doc }: Props) {
  const intl = useIntl()
  const [over, setOver] = useState(false)

  const handleDragEnter = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (event.dataTransfer.types.includes(DRAG_TYPE_CREATE)) {
      event.preventDefault()
      setOver(true)
    }
  }, [])

  const handleDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (event.dataTransfer.types.includes(DRAG_TYPE_CREATE)) {
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
    }
  }, [])

  const handleDragLeave = useCallback(() => {
    setOver(false)
  }, [])

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      const componentType = event.dataTransfer.getData(DRAG_TYPE_CREATE)
      if (!componentType) return
      event.preventDefault()
      event.stopPropagation()
      setOver(false)
      doc.addNode('root', componentType)
    },
    [doc],
  )

  return (
    <section
      className={cx(styles['root'], over && styles['over'])}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      aria-label={intl.formatMessage(messages.emptyOutline)}
    >
      <strong>
        <FormattedMessage defaultMessage="Drop a component here" />
      </strong>
      <span>
        <FormattedMessage defaultMessage="or use the + button above" />
      </span>
    </section>
  )
}
