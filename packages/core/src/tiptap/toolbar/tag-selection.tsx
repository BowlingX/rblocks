'use client'

import { useCallback, useMemo } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { useIntl } from 'react-intl'

import {
  useBubbleMenuPortalProps,
  useBubbleMenuPositionerProps,
} from '#tiptap/bubble-menu/bubble-menu-element-context.jsx'
import { type TagValue, runToolbarCommand } from '#tiptap/toolbar-model'
import { tagState } from '#tiptap/toolbar-model/toolbar-state.js'
import { headingLevelOf } from '#tiptap/toolbar-model/tools.js'
import { Select, type SelectOption } from '#ui/form/select'
import { Toolbar } from '#ui/toolbar'

import styles from './styles.module.css'
import { messages } from './tag-selection.lang.js'

interface TagSelectProps {
  editor: Editor | null
  /** The block types to offer, in order. */
  values: readonly TagValue[]
}

export function TagSelection({ editor, values }: TagSelectProps) {
  const intl = useIntl()
  const portalProps = useBubbleMenuPortalProps()
  const positionerProps = useBubbleMenuPositionerProps()

  const options = useMemo(
    () =>
      values.map((value): SelectOption<TagValue> => {
        const level = headingLevelOf(value)
        return {
          value,
          label: level
            ? intl.formatMessage(messages.heading, { level })
            : intl.formatMessage(messages.paragraph),
        }
      }),
    [intl, values],
  )

  const triggerProps = useMemo(
    () => ({ 'aria-label': intl.formatMessage(messages.blockType) }),
    [intl],
  )

  const tag = useEditorState({
    editor,
    selector: ({ editor: ed }) => tagState(ed),
  })

  const handleChange = useCallback(
    (value: TagValue | null) => {
      if (value) runToolbarCommand(editor, { type: 'tag', tag: value })
    },
    [editor],
  )

  return (
    <Toolbar.Button
      render={
        <Select<SelectOption<TagValue>>
          options={options}
          value={tag ?? 'paragraph'}
          onValueChange={handleChange}
          triggerProps={triggerProps}
          triggerWrapperClassName={styles['headingSelectWrapper']}
          portalProps={portalProps}
          positionerProps={positionerProps}
        />
      }
    />
  )
}
