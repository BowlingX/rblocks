'use client'

import { useCallback, useMemo } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { useIntl } from 'react-intl'

import type { SingleBlockConfig } from '#schema'

import {
  useBubbleMenuPortalProps,
  useBubbleMenuPositionerProps,
} from '#tiptap/bubble-menu/bubble-menu-element-context.jsx'
import { Select, type SelectOption } from '#ui/form/select'
import { Toolbar } from '#ui/toolbar'

import styles from './styles.module.css'
import { messages } from './tag-selection.lang.js'
import {
  type TagValue,
  headingLevelOf,
  runToolbarCommand,
  tagState,
  tagValues,
} from './toolbar-model.js'

interface TagSelectProps {
  editor: Editor | null
  singleBlock?: SingleBlockConfig | null
}

export function TagSelection({ editor, singleBlock }: TagSelectProps) {
  const intl = useIntl()
  const portalProps = useBubbleMenuPortalProps()
  const positionerProps = useBubbleMenuPositionerProps()

  const options = useMemo(
    () =>
      tagValues(singleBlock).map((value): SelectOption<TagValue> => {
        const level = headingLevelOf(value)
        return {
          value,
          label: level
            ? intl.formatMessage(messages.heading, { level })
            : intl.formatMessage(messages.paragraph),
        }
      }),
    [intl, singleBlock],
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
