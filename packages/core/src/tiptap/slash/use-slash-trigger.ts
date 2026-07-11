'use client'

import { useEffect, useMemo } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'

import {
  type SlashKeyHandler,
  type SlashTriggerState,
  createSlashTrigger,
} from './slash-trigger.js'

interface UseSlashTriggerParams {
  editor: Editor | null
  menuKey: string
  enabled: boolean
  getHandler: () => SlashKeyHandler | null
}

export function useSlashTrigger({
  editor,
  menuKey,
  enabled,
  getHandler,
}: UseSlashTriggerParams) {
  const trigger = useMemo(
    () => createSlashTrigger({ menuKey, getHandler }),
    [menuKey, getHandler],
  )

  useEffect(() => {
    if (!editor || !enabled) return
    editor.registerPlugin(trigger.plugin, (plugin, plugins) => [
      plugin,
      ...plugins,
    ])
    return () => {
      if (!editor.isDestroyed) editor.unregisterPlugin(trigger.key)
    }
  }, [editor, enabled, trigger])

  const state = useEditorState({
    editor,
    selector: ({ editor: ed }): SlashTriggerState | null =>
      ed ? (trigger.key.getState(ed.state) ?? null) : null,
  })

  return { trigger, state: state ?? null }
}
