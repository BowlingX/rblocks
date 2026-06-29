'use client'

import { memo, useEffect, useMemo, useRef } from 'react'

import type * as Y from 'yjs'

import { EditorContent, useEditor } from '@tiptap/react'

import type {
  RichTextFieldMeta,
  RichTextNodeClasses,
  SingleBlockConfig,
} from '#schema'

import { useIframeId } from '#editor/iframe/iframe-id-context.js'
import { useRichTextEditingStore } from '#editor/richtext/richtext-store.js'
import { useEditorStore } from '#editor/store.js'
import { getScale } from '#editor/utils.js'
import {
  buildIframeVirtualElement,
  RichtextBubbleMenu,
} from '#tiptap/bubble-menu'
import bubbleStyles from '#tiptap/bubble-menu/styles.module.css'
import editorResetStyles from '#tiptap/editor-reset.module.css'
import { useTiptapExtensions } from '#tiptap/extensions'
import { usePortalContainer } from '#ui/theme'

import { isInsideSymbol, useRendererContext } from './context.js'
import { useRichTextOverlayPosition } from './use-richtext-overlay-position.js'

interface ReadonlyTiptapViewProps {
  fragment: Y.XmlFragment
  fieldPath: string
  nodeId: string
  nodeClasses?: RichTextNodeClasses | null
  singleBlock?: SingleBlockConfig | null
  features?: RichTextFieldMeta['features']
}

const wrapperStyleInactive = { display: 'contents' } as const
const wrapperStyleActive = {
  display: 'contents',
  pointerEvents: 'auto',
} as const
const editorAttributes = {
  class: editorResetStyles['editor']!,
  style: 'outline: none;',
}

export const ReadonlyTiptapView = memo(function ReadonlyTiptapView({
  fragment,
  fieldPath,
  nodeId,
  nodeClasses,
  singleBlock,
  features,
}: ReadonlyTiptapViewProps) {
  const extensions = useTiptapExtensions({
    nodeClasses,
    singleBlock,
    fragment,
    features,
  })
  const portalContainer = usePortalContainer()

  const editor = useEditor(
    {
      extensions,
      editable: false,
      immediatelyRender: false,
      editorProps: { attributes: editorAttributes },
    },
    [extensions],
  )

  const { doc, symbolPath } = useRendererContext()
  const editable = !isInsideSymbol(symbolPath)
  const iframeId = useIframeId()
  const isCanvasTransforming = useEditorStore((s) => s.isCanvasTransforming)
  const isActiveForField = useRichTextEditingStore(
    (s) =>
      s.isEditing &&
      s.iframeId === iframeId &&
      s.nodeId === nodeId &&
      s.fieldPath === fieldPath,
  )
  const isActive = editable && isActiveForField

  const prevIsActiveRef = useRef<boolean | null>(null)
  useEffect(() => {
    if (!editor) return
    editor.setEditable(isActive)

    const wasActive = prevIsActiveRef.current
    prevIsActiveRef.current = isActive
    // Note:
    // Skip the transition side-effects on first mount and on no-op
    // re-renders. The blur + selection clear below must only fire when
    // the user *leaves* an active edit — otherwise a render that just
    // happens to start with `isActive === false` will steal the document
    // selection from whatever element is actually focused (e.g. a
    // sibling input in the popover form), leaving it focused but with
    // no caret until the browser regains focus.
    if (wasActive === null || wasActive === isActive) return

    if (isActive) {
      editor.commands.focus('end')
      return
    }
    editor.commands.blur()
    const sel = editor.view.dom.ownerDocument.getSelection()
    if (sel && sel.anchorNode && editor.view.dom.contains(sel.anchorNode)) {
      sel.removeAllRanges()
    }
  }, [editor, isActive])

  useEffect(() => {
    if (!isActive || !editor) return
    const ownerDoc = editor.view.dom.ownerDocument
    const controller = new AbortController()
    const fieldNode = editor.view.dom.closest('[data-richtext-field]')
    if (fieldNode) {
      // Make sure that links, buttons or other elements do not react on any clicks while edited
      // TODO: Block more events?
      fieldNode.parentElement?.addEventListener(
        'click',
        (e) => {
          e.preventDefault()
          e.stopPropagation()
        },
        { signal: controller.signal },
      )
    }
    ownerDoc.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Tab') {
          e.preventDefault()
        }
        if (e.key === 'Escape') {
          e.preventDefault()
          useRichTextEditingStore.getState().stopEditing()
        }
      },
      { signal: controller.signal },
    )
    return () => controller.abort()
  }, [isActive, editor])

  const bubblePluginKey = `richtext-bubble-${nodeId}-${fieldPath}`
  const wasTransformingRef = useRef(false)

  useEffect(() => {
    const wasTransforming = wasTransformingRef.current
    wasTransformingRef.current = isCanvasTransforming
    // Only dispatch on the trailing edge — when a transform actually ends
    // — so the menu repositions against fresh virtual-element coords.
    if (!isActive || !editor || isCanvasTransforming || !wasTransforming) {
      return
    }
    editor.view.dispatch(
      editor.state.tr.setMeta(bubblePluginKey, 'updatePosition'),
    )
  }, [isActive, editor, isCanvasTransforming, bubblePluginKey])

  useRichTextOverlayPosition({ editor, isActive, iframeId, doc, nodeId })

  const getReferencedVirtualElement = useMemo(() => {
    if (!editor) return
    return () => {
      const iframeWin = editor.view.dom.ownerDocument.defaultView
      const iframeEl = iframeWin?.frameElement as HTMLIFrameElement | null
      if (!iframeEl) return null
      const ref = useEditorStore.getState().transformedElementRef
      return buildIframeVirtualElement({
        editor,
        iframeEl,
        getScale: () => (ref ? getScale(ref) : 1),
      })
    }
  }, [editor])

  return (
    <>
      <EditorContent
        data-richtext-field={editable ? fieldPath : undefined}
        editor={editor}
        style={isActive ? wrapperStyleActive : wrapperStyleInactive}
      />
      {isActive && (
        <RichtextBubbleMenu
          editor={editor}
          singleBlock={singleBlock}
          features={features}
          appendTo={portalContainer}
          getReferencedVirtualElement={getReferencedVirtualElement}
          pluginKey={bubblePluginKey}
          className={isCanvasTransforming ? bubbleStyles['hidden'] : undefined}
        />
      )}
    </>
  )
})
