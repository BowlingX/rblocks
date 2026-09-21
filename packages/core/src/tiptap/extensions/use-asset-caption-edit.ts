'use client'

import {
  type ComponentProps,
  type DragEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import type { Editor } from '@tiptap/core'

import { NodeSelection } from '@tiptap/pm/state'
import { type NodeViewProps, useEditorState } from '@tiptap/react'

import { ASSET_CAPTION_MAX_LENGTH } from '#fields/asset/control-names.js'

import { ASSET_NODE_NAME } from './asset-attrs.js'

const CAPTION_SELECTOR = 'figcaption[contenteditable]'

/** Moves the caret into the caption of the selected asset node, if it has an editable one. */
export function focusSelectedCaption(editor: Editor) {
  const { selection } = editor.state
  if (!(selection instanceof NodeSelection)) return false
  if (selection.node.type.name !== ASSET_NODE_NAME) return false
  const dom = editor.view.nodeDOM(selection.from)
  const caption =
    dom instanceof HTMLElement
      ? dom.querySelector<HTMLElement>(CAPTION_SELECTOR)
      : null
  if (!caption) return false
  caption.focus()
  window.getSelection()?.selectAllChildren(caption)
  window.getSelection()?.collapseToEnd()
  return true
}

function preventDrag(event: DragEvent) {
  event.preventDefault()
}

type CaptionEditNode = Pick<
  NodeViewProps,
  'editor' | 'getPos' | 'updateAttributes'
>

function captionText(element: HTMLElement | null) {
  return (element?.textContent ?? '').replaceAll(/\s+/gu, ' ').trim()
}

/**
 * Props making a `<figcaption>` the inline editor of the node's `caption`. Only
 * typed text is written, on blur, so an inherited caption that is focused or
 * refreshed meanwhile never turns into an override.
 */
export function useAssetCaptionEdit(
  { editor, getPos, updateAttributes }: CaptionEditNode,
  label: string,
  caption: string | null,
) {
  const editable = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable,
  })
  const elementRef = useRef<HTMLElement>(null)
  const typedRef = useRef(false)
  const [focused, setFocused] = useState<{ caption: string | null } | null>(
    null,
  )

  const commit = useCallback(() => {
    setFocused(null)
    if (!typedRef.current) return
    typedRef.current = false
    const text = captionText(elementRef.current)
    updateAttributes({ caption: text.slice(0, ASSET_CAPTION_MAX_LENGTH) })
  }, [updateAttributes])

  const handleFocus = useCallback(() => setFocused({ caption }), [caption])

  const handleInput = useCallback(() => {
    typedRef.current = true
  }, [])

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const done = event.key === 'Enter' || event.key === 'Escape'
      if (!done || event.nativeEvent.isComposing) return
      // The document-level handler would end the edit session on Escape.
      event.preventDefault()
      event.stopPropagation()
      const element = elementRef.current
      if (event.key === 'Escape' && element && focused) {
        element.textContent = focused.caption
        typedRef.current = false
      }
      commit()
      const pos = getPos()
      if (pos !== undefined) editor.chain().setNodeSelection(pos).focus().run()
    },
    [commit, editor, focused, getPos],
  )

  useEffect(() => {
    if (!editable) elementRef.current?.blur()
  }, [editable])

  const props = useMemo(
    (): ComponentProps<'figcaption'> => ({
      ref: elementRef,
      contentEditable: editable ? 'plaintext-only' : false,
      suppressContentEditableWarning: true,
      draggable: false,
      tabIndex: -1,
      'aria-label': label,
      onFocus: handleFocus,
      onInput: handleInput,
      onBlur: commit,
      onKeyDown: handleKeyDown,
      onDragStart: preventDrag,
    }),
    [editable, label, handleFocus, handleInput, commit, handleKeyDown],
  )
  return { editable, props, caption: focused ? focused.caption : caption }
}
