'use client'

import { memo, useRef } from 'react'

import { CanvasFrame, type CanvasFrameProps } from '#frame'

import { useEditorStore } from '../editor-store-context.js'
import { useRichTextEditingStore } from '../richtext/richtext-store-context.js'
import { useActiveDocument } from '../use-active-document.js'
import { useGestureForwarding } from './use-gesture-forwarding.js'

type EditorIframeProps = Omit<
  CanvasFrameProps,
  'docKey' | 'loading' | 'interactive' | 'register' | 'ref'
>

/** A canvas frame of the editor: registered in its store, revealed per open document, interactive while a field in it is edited. */
export const EditorIframe = memo(function EditorIframe(
  props: EditorIframeProps,
) {
  const registerIframe = useEditorStore((s) => s.registerIframe)
  const interactive = useRichTextEditingStore(
    (s) => s.isEditing && s.iframeId === props.id,
  )
  const { doc, loading } = useActiveDocument()
  const iframeRef = useRef<HTMLIFrameElement>(null)
  useGestureForwarding(iframeRef, interactive)

  return (
    <CanvasFrame
      {...props}
      ref={iframeRef}
      docKey={doc?.ydoc.guid ?? null}
      loading={loading}
      interactive={interactive}
      register={registerIframe}
    />
  )
})
