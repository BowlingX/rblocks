'use client'

import { useCallback, useMemo } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'

import type { SingleBlockConfig } from '#schema'

import { Select, type SelectOption } from '#ui/form/select'
import { Toolbar } from '#ui/toolbar'

import styles from './styles.module.css'

type TagValue = 'paragraph' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

interface TagSelectProps {
  editor: Editor | null
  singleBlock?: SingleBlockConfig | null
}

const ALL_OPTIONS: readonly SelectOption<TagValue>[] = [
  { value: 'paragraph', label: 'Paragraph' },
  { value: 'h1', label: 'Heading 1' },
  { value: 'h2', label: 'Heading 2' },
  { value: 'h3', label: 'Heading 3' },
  { value: 'h4', label: 'Heading 4' },
  { value: 'h5', label: 'Heading 5' },
  { value: 'h6', label: 'Heading 6' },
]

const HEADING_ONLY_OPTIONS = ALL_OPTIONS.filter((o) => o.value !== 'paragraph')

const TRIGGER_PROPS = { 'aria-label': 'Block type' } as const

export function TagSelection({ editor, singleBlock }: TagSelectProps) {
  const options = useMemo(
    () => (singleBlock?.tag === 'heading' ? HEADING_ONLY_OPTIONS : ALL_OPTIONS),
    [singleBlock],
  )

  const state = useEditorState({
    editor,
    selector: ({ editor: ed }): { value: TagValue } => {
      if (!ed) return { value: 'paragraph' }
      for (const level of [1, 2, 3, 4, 5, 6] as const) {
        if (ed.isActive('heading', { level })) {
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
          triggerProps={TRIGGER_PROPS}
          triggerWrapperClassName={styles['headingSelectWrapper']}
        />
      }
    />
  )
}
