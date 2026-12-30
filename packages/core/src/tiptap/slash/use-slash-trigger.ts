'use client'

import { useEffect, useMemo } from 'react'

import type { Editor } from '@tiptap/core'
import type { Plugin } from '@tiptap/pm/state'

import { useEditorState } from '@tiptap/react'

import { onEditorView } from '#tiptap/extensions/on-editor-view.js'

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
  hint?: string
}

/**
 * Adds or removes the trigger plugin. A remount rebuilds the plugins from the extensions, dropping
 * one `registerPlugin` added, so it is installed per mounted view.
 */
function installTrigger(editor: Editor, plugin: Plugin, installed: boolean) {
  const others = editor.state.plugins.filter((existing) => existing !== plugin)
  editor.view.updateState(
    editor.state.reconfigure({
      plugins: installed ? [plugin, ...others] : others,
    }),
  )
}

export function useSlashTrigger({
  editor,
  menuKey,
  enabled,
  getHandler,
  hint,
}: UseSlashTriggerParams) {
  const trigger = useMemo(
    () => createSlashTrigger({ menuKey, getHandler, hint }),
    [menuKey, getHandler, hint],
  )

  useEffect(() => {
    if (!editor || !enabled) return
    return onEditorView(editor, () => {
      installTrigger(editor, trigger.plugin, true)
      return () => installTrigger(editor, trigger.plugin, false)
    })
  }, [editor, enabled, trigger])

  const state = useEditorState({
    editor,
    selector: ({ editor: ed }): SlashTriggerState | null =>
      ed ? (trigger.key.getState(ed.state) ?? null) : null,
  })

  return { trigger, state: state ?? null }
}
