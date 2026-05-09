'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { FieldProps, RJSFSchema } from '@rjsf/utils'
import type { JSONContent } from '@tiptap/core'
import type * as Y from 'yjs'

import { EditorContent, useEditor } from '@tiptap/react'
import { clsx } from 'clsx'

import type { RichTextFieldMeta, SingleBlockConfig } from '#schema'

import { RichtextBubbleMenu } from '#tiptap/bubble-menu'
import editorResetStyles from '#tiptap/editor-reset.module.css'
import { useTiptapExtensions } from '#tiptap/extensions'
import { FieldLabel } from '#ui/form/field'
import { useYjsFormContext } from '#ui/form/json-form/theme/yjs-form-context.jsx'
import { useFormPopupElement } from '#ui/popover'
import { usePortalContainer } from '#ui/theme'
import { isProseMirrorJson, isRichTextPlaceholder } from '#yjs'

import styles from './richtext-field.module.css'

type EditorMode = 'collaborative' | 'standalone'

function idToFieldPath(id: string) {
  return id.replace(/^root_/, '').replaceAll('_', '.')
}

interface RichTextFieldOptions {
  singleBlock?: SingleBlockConfig
  features?: RichTextFieldMeta['features']
}

/**
 * RichTextField - Custom field component for richtext content.
 *
 * Unlike the widget version, this field handles objects directly:
 * - When XmlFragment exists: collaborative mode, formData shows placeholder
 * - When no fragment: standalone mode, formData contains JSONContent object
 *
 * The proxy handles converting JSONContent objects to XmlFragments when stored.
 */
export function RichTextField<T = unknown, S extends RJSFSchema = RJSFSchema>({
  fieldPathId,
  formData,
  onChange,
  disabled,
  readonly,
  uiSchema,
  schema,
}: FieldProps<T, S>) {
  const id = fieldPathId.$id
  const fieldPath = idToFieldPath(id)
  const yjsContext = useYjsFormContext()

  const thisFieldTypeId = `${id}_type`
  const labelId = `${thisFieldTypeId}_label`

  // Extract options from uiSchema
  const options = (uiSchema?.['ui:options'] ?? {}) as RichTextFieldOptions
  const singleBlock = options.singleBlock ?? null
  const featuresConfig = options.features
  const portalContainer = usePortalContainer()
  // When the field is rendered inside a form popover popup, append the
  // bubble menu to the popup itself so a click on the toolbar isn't treated
  // as an outside-press by Base UI's dismiss logic.
  const formPopupElement = useFormPopupElement()
  const bubbleMenuAppendTo = formPopupElement ?? portalContainer

  // Detect current fragment - check on every render to catch transitions
  const currentFragment = useMemo(() => {
    // If formData has actual JSON content (during reorder transition), or, in case of a new item,
    if (
      (!isRichTextPlaceholder(formData) && isProseMirrorJson(formData)) ||
      // case when a new item is added
      (formData && Object.keys(formData).length === 0)
    )
      return null

    const richText = yjsContext?.getRichText(fieldPath)
    return richText?.fragment ?? null
  }, [yjsContext, fieldPath, formData])

  // Track mode - starts based on initial fragment availability
  const [mode, setMode] = useState<EditorMode>(() =>
    currentFragment ? 'collaborative' : 'standalone',
  )

  // Track the fragment we're using
  const [fragment, setFragment] = useState<Y.XmlFragment | null>(
    currentFragment,
  )

  // Track focus state for restoration after mode transition
  const focusStateRef = useRef<{
    hadFocus: boolean
    selectionAnchor: number
  } | null>(null)

  // Reference to the current editor for focus tracking
  const editorRef = useRef<ReturnType<typeof useEditor>>(null)
  // Reference to the bubble menu's portal element so we can detect when
  // focus is moving into the menu (clicking a toolbar button) and avoid
  // hiding it prematurely.
  const bubbleMenuRef = useRef<HTMLDivElement | null>(null)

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
  }, [mode, fragment, currentFragment])

  const extensions = useTiptapExtensions({
    singleBlock,
    features: featuresConfig,
    fragment: mode === 'collaborative' ? fragment : null,
  })

  // Stable onUpdate handler
  const handleUpdate = useCallback(
    ({ editor: ed }: { editor: unknown }) => {
      if (mode !== 'standalone') return
      const json = (ed as { getJSON: () => JSONContent }).getJSON()
      // In standalone mode, store the actual content as an object
      // Args: newValue, path (empty = this field), errorSchema, id
      onChange(json as T, fieldPathId.path, undefined, id)
    },
    [mode, id, onChange, fieldPathId],
  )

  // Create TipTap editor
  // Note: fragment is in deps to recreate editor when transitioning to collaborative
  const editor = useEditor(
    {
      extensions,
      content:
        mode === 'standalone' && isProseMirrorJson(formData)
          ? (formData as JSONContent)
          : undefined,
      immediatelyRender: false,
      editable: !disabled && !readonly,
      editorProps: {
        attributes: {
          class: clsx(styles['editor'], editorResetStyles['editor']),
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-labelledby': labelId,
        },
      },
      onUpdate: mode === 'standalone' ? handleUpdate : undefined,
    },
    [extensions, disabled, readonly, fragment, id],
  )

  useEffect(() => {
    editorRef.current = editor
  }, [editor])

  // The bubble-menu plugin only re-evaluates `shouldShow` on editor state
  // changes, so a blur to a sibling input (e.g. another field in the same
  // popover) leaves the toolbar visible. Dispatch a `hide` meta on blur to
  // close it explicitly — but skip when focus is moving INTO the bubble
  // menu itself (clicking a toolbar button), otherwise the click target is
  // removed before the click registers.
  useEffect(() => {
    if (!editor) return
    const onBlur = ({ event }: { event: FocusEvent }) => {
      if (editor.isDestroyed) return
      const next = event.relatedTarget as Node | null
      if (next && bubbleMenuRef.current?.contains(next)) return
      editor.view.dispatch(
        editor.state.tr.setMeta(`richtext-bubble-${id}`, 'hide'),
      )
    }
    editor.on('blur', onBlur)
    return () => {
      editor.off('blur', onBlur)
    }
  }, [editor, id])

  // Restore focus after mode transition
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
  }, [editor])

  const title = schema.title ?? uiSchema?.['ui:title']
  const description = schema.description ?? uiSchema?.['ui:description']

  const handleLabelClick = useCallback(() => {
    editor?.commands.focus()
  }, [editor])

  // Note: We don't require yjsContext for standalone mode.
  // When yjsContext is null, the field operates in standalone mode only,
  // which is still functional (just without collaborative editing support).

  return (
    <div className={styles['fieldWrapper']} data-field-type="richtext">
      {title && (
        <FieldLabel
          id={labelId}
          helperText={description}
          onClick={handleLabelClick}
        >
          {title}
        </FieldLabel>
      )}
      <div
        id={thisFieldTypeId}
        className={styles['container']}
        data-mode={mode}
      >
        <EditorContent editor={editor} />
        <RichtextBubbleMenu
          ref={bubbleMenuRef}
          editor={editor}
          singleBlock={singleBlock}
          features={featuresConfig}
          appendTo={bubbleMenuAppendTo}
          pluginKey={`richtext-bubble-${id}`}
        />
      </div>
    </div>
  )
}
