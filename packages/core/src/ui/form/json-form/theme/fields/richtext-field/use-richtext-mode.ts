'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'

import type { FieldPathList, FieldProps, RJSFSchema } from '@rjsf/utils'
import type { JSONContent } from '@tiptap/core'
import type { Editor } from '@tiptap/react'
import type * as Y from 'yjs'

import { useDeepCompareMemo } from '@rjsf/utils'

import { useYjsFormContext } from '#ui/form/json-form/theme/yjs-form-context.js'
import { isProseMirrorJson, isRichTextPlaceholder } from '#yjs'

export type RichTextEditorMode = 'collaborative' | 'standalone'

interface FocusState {
  hadFocus: boolean
  selectionAnchor: number
}

export function useRichTextMode({
  formData,
  fieldPath,
  editorRef,
}: {
  formData: unknown
  fieldPath: FieldPathList
  editorRef: RefObject<Editor | null>
}) {
  const yjsContext = useYjsFormContext()
  const focusStateRef = useRef<FocusState | null>(null)
  const stableFieldPath = useDeepCompareMemo(fieldPath)

  // Detect current fragment - check on every render to catch transitions
  const currentFragment = useMemo(() => {
    // If formData has actual JSON content (during reorder transition), or, in case of a new item,
    if (
      (!isRichTextPlaceholder(formData) && isProseMirrorJson(formData)) ||
      // case when a new item is added
      (formData && Object.keys(formData as object).length === 0)
    )
      return null

    const richText = yjsContext?.getRichText(stableFieldPath)
    return richText?.fragment ?? null
  }, [yjsContext, stableFieldPath, formData])

  const [mode, setMode] = useState<RichTextEditorMode>(() =>
    currentFragment ? 'collaborative' : 'standalone',
  )

  const [fragment, setFragment] = useState<Y.XmlFragment | null>(
    currentFragment,
  )

  // Sync mode + fragment state when the underlying fragment changes
  // (same-field async load, or component reused for a different field)
  useEffect(() => {
    const targetMode = currentFragment ? 'collaborative' : 'standalone'
    if (mode === targetMode && fragment === currentFragment) {
      return
    }

    if (targetMode === 'collaborative') {
      const currentEditor = editorRef.current
      if (currentEditor?.isFocused) {
        focusStateRef.current = {
          hadFocus: true,
          selectionAnchor: currentEditor.state.selection.anchor,
        }
      }
    }

    setMode(targetMode)
    setFragment(currentFragment)
  }, [mode, fragment, currentFragment, editorRef])

  return { mode, fragment, focusStateRef }
}

export function useFocusRestore(
  editor: Editor | null,
  focusStateRef: RefObject<FocusState | null>,
  editorRef: RefObject<Editor | null>,
) {
  useEffect(() => {
    editorRef.current = editor
  }, [editor, editorRef])

  useEffect(() => {
    if (!editor || !focusStateRef.current) return

    const { hadFocus, selectionAnchor } = focusStateRef.current
    focusStateRef.current = null

    if (hadFocus) {
      requestAnimationFrame(() => {
        if (!editor.isDestroyed) {
          editor.commands.focus()
          // Try to restore selection position, clamped to valid range
          const maxPos = editor.state.doc.content.size
          const safePos = Math.min(selectionAnchor, maxPos)
          if (safePos > 0) {
            editor.commands.setTextSelection(safePos)
          }
        }
      })
    }
  }, [editor, focusStateRef])
}

export function useStandaloneUpdate<T, S extends RJSFSchema>(
  mode: RichTextEditorMode,
  props: Pick<FieldProps<T, S>, 'onChange' | 'fieldPathId'>,
) {
  const { onChange, fieldPathId } = props
  const id = fieldPathId.$id
  return useCallback(
    ({ editor: ed }: { editor: unknown }) => {
      if (mode !== 'standalone') return
      const json = (ed as { getJSON: () => JSONContent }).getJSON()
      // In standalone mode, store the actual content as an object
      // Args: newValue, path (empty = this field), errorSchema, id
      onChange(json as T, fieldPathId.path, undefined, id)
    },
    [mode, id, onChange, fieldPathId],
  )
}
