'use client'

import { memo } from 'react'

import type { Editor } from '@tiptap/core'

import { useIntl } from 'react-intl'

import type { BlockField } from '#tiptap/blocks'

import { AddBlockButton } from '#tiptap/block-picker'
import { TableMenuButton, useIsInTable } from '#tiptap/content-controls'
import { RichtextToolbar } from '#tiptap/toolbar'

import { messages } from './editor-dialog.lang.js'
import styles from './editor-dialog.module.css'

interface StandingToolbarProps extends BlockField {
  editor: Editor
}

/** The + first, then the field's tools, then the menu of the caret's table. */
export const StandingToolbar = memo(function StandingToolbar(
  props: StandingToolbarProps,
) {
  const intl = useIntl()
  const { editor, singleBlock, features, assets, tables } = props
  const isInTable = useIsInTable(editor)
  return (
    <RichtextToolbar
      editor={editor}
      singleBlock={singleBlock}
      features={features}
      assets={assets}
      variant="flat"
      aria-label={intl.formatMessage(messages.tools)}
      className={styles['tools']}
      before={<AddBlockButton {...props} />}
      after={isInTable && <TableMenuButton editor={editor} tables={tables} />}
    />
  )
})
