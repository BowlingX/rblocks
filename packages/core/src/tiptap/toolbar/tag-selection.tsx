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
import { HEADING_LEVELS } from '#tiptap/schema'
import { Select, type SelectOption } from '#ui/form/select'
import { Toolbar } from '#ui/toolbar'

import { liveEditor } from './live-editor.js'
import styles from './styles.module.css'
import { messages } from './tag-selection.lang.js'

type TagValue = 'paragraph' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

interface TagSelectProps {
  editor: Editor | null
  singleBlock?: SingleBlockConfig | null
}

export function TagSelection({ editor, singleBlock }: TagSelectProps) {
  const intl = useIntl()
  const portalProps = useBubbleMenuPortalProps()
  const positionerProps = useBubbleMenuPositionerProps()

  const options = useMemo(() => {
    const all: readonly SelectOption<TagValue>[] = [
      { value: 'paragraph', label: intl.formatMessage(messages.paragraph) },
      ...HEADING_LEVELS.map((level) => ({
        value: `h${level}` as TagValue,
        label: intl.formatMessage(messages.heading, { level }),
      })),
    ]
    return singleBlock?.tag === 'heading'
      ? all.filter((o) => o.value !== 'paragraph')
      : all
  }, [intl, singleBlock])

  const triggerProps = useMemo(
    () => ({ 'aria-label': intl.formatMessage(messages.blockType) }),
    [intl],
  )

  const state = useEditorState({
    editor,
    selector: ({ editor: ed }): { value: TagValue } => {
      const live = liveEditor(ed)
      if (!live) return { value: 'paragraph' }
      for (const level of HEADING_LEVELS) {
        if (live.isActive('heading', { level })) {
          return { value: `h${level}` as TagValue }
        }
      }
      return { value: 'paragraph' }
    },
  })

  const handleChange = useCallback(
    (value: TagValue | null) => {
      if (!editor || !value) return
      if (value === 'paragraph') {
        editor.chain().focus().setParagraph().run()
        return
      }
      const level = Number.parseInt(value.slice(1), 10) as 1 | 2 | 3 | 4 | 5 | 6
      editor.chain().focus().setHeading({ level }).run()
    },
    [editor],
  )

  return (
    <Toolbar.Button
      render={
        <Select<SelectOption<TagValue>>
          options={options}
          value={state?.value ?? 'paragraph'}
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
