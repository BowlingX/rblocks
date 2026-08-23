'use client'

import { useEffect, useRef, useState } from 'react'

import { createPortal } from 'react-dom'
import { FormattedMessage } from 'react-intl'

import type { StaticDocument } from '#cms/static/types.js'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { usePreviewSnapshot } from '#cms/preview'
import { ClientStaticRenderer } from '#cms/static/client-renderer.jsx'
import { Preview, usePreviewStore } from '#ui/preview'
import { Text } from '#ui/text'
import { usePortalContainer } from '#ui/theme'
import { isEditingText } from '#utils/is-editing-text.js'

import { PreviewSkeleton } from './preview-skeleton.js'
import { PreviewErrorState, PreviewNotFoundState } from './preview-states.js'
import { messages } from './preview.lang.js'
import styles from './styles.module.css'
import { usePreviewExit, useSimulatedDate } from './use-preview-mode.js'
import { usePreviewTarget } from './use-preview-target.js'

// The frame binds Escape itself (incl. inside its iframe); this covers the
// frame-less states so Escape always leaves the preview.
function useEscapeWhile(enabled: boolean, onEscape: () => void) {
  const onEscapeRef = useRef(onEscape)
  useEffect(() => {
    onEscapeRef.current = onEscape
  })

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || isEditingText()) return
        onEscapeRef.current()
      },
      { signal: controller.signal },
    )
    return () => controller.abort()
  }, [enabled])
}

function useReloadRefetch(refetch: () => void) {
  const frameKey = usePreviewStore((state) => state.frameKey)
  const lastFrameKey = useRef(frameKey)
  useEffect(() => {
    if (frameKey === lastFrameKey.current) return
    lastFrameKey.current = frameKey
    refetch()
  }, [frameKey, refetch])
}

function PreviewStateView({
  state,
  onRetry,
  onExit,
}: {
  state: 'error' | 'not-found' | 'loading'
  onRetry: () => void
  onExit: () => void
}) {
  useEscapeWhile(true, onExit)
  if (state === 'error') return <PreviewErrorState onRetry={onRetry} />
  if (state === 'not-found') return <PreviewNotFoundState />
  return <PreviewSkeleton />
}

interface ReadyFrameProps {
  document: StaticDocument
  revealKey: string
  onRetry: () => void
  onClose: () => void
}

function ReadyFrame({
  document,
  revealKey,
  onRetry,
  onClose,
}: ReadyFrameProps) {
  const config = useWorkspaceConfig()
  const [rendererReady, setRendererReady] = useState(false)
  const [renderFailed, setRenderFailed] = useState(false)
  const empty = document.root.length === 0

  useEffect(() => {
    setRenderFailed(false)
  }, [document])
  useEscapeWhile(renderFailed, onClose)

  if (renderFailed) return <PreviewErrorState onRetry={onRetry} />

  return (
    <Preview.Frame
      contentReady={empty || rendererReady}
      revealKey={revealKey}
      onClose={onClose}
    >
      {empty ? (
        <Text variant="secondary">
          <FormattedMessage {...messages.emptyPreview} />
        </Text>
      ) : (
        <ClientStaticRenderer
          document={document}
          registry={config.componentRegistry}
          resolve={config.resolve}
          resolveDocumentHref={config.resolveDocumentHref}
          onReadyChange={setRendererReady}
          onErrorChange={setRenderFailed}
        />
      )}
    </Preview.Frame>
  )
}

function PreviewFrameContent() {
  const { documentId, variantId, loading: targetLoading } = usePreviewTarget()
  const { value: at } = useSimulatedDate()
  const snapshot = usePreviewSnapshot(documentId, variantId, at)
  const exit = usePreviewExit()
  useReloadRefetch(snapshot.refetch)

  if (targetLoading) {
    return (
      <PreviewStateView
        state="loading"
        onRetry={snapshot.refetch}
        onExit={exit}
      />
    )
  }
  if (snapshot.status !== 'ready') {
    return (
      <PreviewStateView
        state={snapshot.status}
        onRetry={snapshot.refetch}
        onExit={exit}
      />
    )
  }
  return (
    <ReadyFrame
      document={snapshot.document}
      revealKey={`${documentId}:${variantId}:${at ?? ''}`}
      onRetry={snapshot.refetch}
      onClose={exit}
    />
  )
}

/**
 * Portaled above the app shell: `EditorLayout.Main` is its own stacking
 * context, so the overlay must escape it to cover the panels and the
 * floating bottom bar.
 */
export function PreviewOverlay() {
  const container = usePortalContainer()
  const overlayRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    overlayRef.current?.focus()
  }, [])
  if (!container) return null
  return createPortal(
    <div ref={overlayRef} tabIndex={-1} className={styles['overlay']}>
      <PreviewFrameContent />
    </div>,
    container,
  )
}
