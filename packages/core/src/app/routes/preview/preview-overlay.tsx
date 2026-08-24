'use client'

import { useEffect, useRef, useState } from 'react'

import { createPortal } from 'react-dom'
import { FormattedMessage, useIntl } from 'react-intl'

import type { StaticDocument } from '#cms/static/types.js'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { usePreviewSnapshot } from '#cms/preview'
import { ClientStaticRenderer } from '#cms/static/client-renderer.jsx'
import { Preview, usePreviewStore } from '#ui/preview'
import { Text } from '#ui/text'
import { usePortalContainer } from '#ui/theme'
import { useToast } from '#ui/toast'
import { isEditingText } from '#utils/is-editing-text.js'

import {
  PreviewErrorState,
  PreviewNoLiveState,
  PreviewNotFoundState,
} from './preview-states.js'
import { messages } from './preview.lang.js'
import styles from './styles.module.css'
import { useHostNavigationLock } from './use-host-navigation-lock.js'
import { usePreviewExit } from './use-preview-mode.js'
import { usePreviewResolution } from './use-preview-resolution.js'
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

function useReload(refetch: () => Promise<void>) {
  const frameKey = usePreviewStore((state) => state.frameKey)
  const [settledFrameKey, setSettledFrameKey] = useState(frameKey)
  const reloading = frameKey !== settledFrameKey
  useEffect(() => {
    if (!reloading) return
    let cancelled = false
    const settle = () => {
      if (!cancelled) setSettledFrameKey(frameKey)
    }
    void refetch().finally(settle)
    return () => {
      cancelled = true
    }
  }, [reloading, frameKey, refetch])
  return reloading
}

function PreviewStateView({
  state,
  onRetry,
  onExit,
}: {
  state: 'error' | 'not-found' | 'no-live'
  onRetry: () => void
  onExit: () => void
}) {
  useEscapeWhile(true, onExit)
  if (state === 'error') return <PreviewErrorState onRetry={onRetry} />
  if (state === 'no-live') return <PreviewNoLiveState />
  return <PreviewNotFoundState />
}

function isEmptyDocument(document: StaticDocument | null) {
  return document != null && document.root.length === 0
}

interface DocumentContentProps {
  document: StaticDocument | null
  revealKey: string
  onReadyChange: (ready: boolean) => void
  onErrorChange: (failed: boolean) => void
}

// Keyed by identity so a source/variant/date switch never shows the previous tree.
function DocumentContent({
  document,
  revealKey,
  onReadyChange,
  onErrorChange,
}: DocumentContentProps) {
  const config = useWorkspaceConfig()
  if (!document) return null
  if (isEmptyDocument(document)) {
    return (
      <Text variant="secondary">
        <FormattedMessage {...messages.emptyPreview} />
      </Text>
    )
  }
  return (
    <ClientStaticRenderer
      key={revealKey}
      document={document}
      registry={config.componentRegistry}
      resolve={config.resolve}
      resolveDocumentHref={config.resolveDocumentHref}
      onReadyChange={onReadyChange}
      onErrorChange={onErrorChange}
    />
  )
}

function useBlockedNavigationToast() {
  const intl = useIntl()
  const toast = useToast()

  return () =>
    toast.add({
      id: 'preview-navigation-blocked',
      title: intl.formatMessage(messages.navigationBlocked),
      description: intl.formatMessage(messages.navigationBlockedDescription),
      type: 'info',
    })
}

interface DocumentFrameProps {
  loading: boolean
  document: StaticDocument | null
  revealKey: string
  onRetry: () => void
  onClose: () => void
}

function DocumentFrame({
  loading,
  document,
  revealKey,
  onRetry,
  onClose,
}: DocumentFrameProps) {
  const notifyBlockedNavigation = useBlockedNavigationToast()
  const markInteraction = useHostNavigationLock(notifyBlockedNavigation)
  const [rendererReady, setRendererReady] = useState(false)
  const [renderFailed, setRenderFailed] = useState(false)

  useEffect(() => {
    setRenderFailed(false)
  }, [document])
  useEscapeWhile(renderFailed, onClose)

  if (renderFailed) return <PreviewErrorState onRetry={onRetry} />

  return (
    <Preview.Frame
      loading={loading}
      contentReady={rendererReady || isEmptyDocument(document)}
      revealKey={revealKey}
      onClose={onClose}
      onBlockedNavigation={notifyBlockedNavigation}
      onInteraction={markInteraction}
    >
      <DocumentContent
        document={document}
        revealKey={revealKey}
        onReadyChange={setRendererReady}
        onErrorChange={setRenderFailed}
      />
    </Preview.Frame>
  )
}

function snapshotRevealKey(
  documentId: string | null,
  source: string,
  renderVariantId: string | null,
  at: string | null,
) {
  return `${documentId}:${source}:${renderVariantId ?? 'live'}:${at ?? ''}`
}

function frameStateFor(status: 'error' | 'not-found', publishedRoot: boolean) {
  return status === 'not-found' && publishedRoot ? 'no-live' : status
}

function usePreviewFrame() {
  const { documentId, loading: targetLoading } = usePreviewTarget()
  const {
    source,
    at,
    renderVariantId,
    publishedRoot,
    publishedSymbols,
    resolving,
  } = usePreviewResolution()
  const snapshot = usePreviewSnapshot(
    documentId,
    renderVariantId,
    at,
    publishedRoot,
    publishedSymbols,
  )
  const reloading = useReload(snapshot.refetch)
  return {
    publishedRoot,
    snapshot,
    loading:
      targetLoading || resolving || reloading || snapshot.status === 'loading',
    revealKey: snapshotRevealKey(documentId, source, renderVariantId, at),
  }
}

function PreviewFrameContent() {
  const { publishedRoot, snapshot, loading, revealKey } = usePreviewFrame()
  const exit = usePreviewExit()

  if (snapshot.status === 'error' || snapshot.status === 'not-found') {
    return (
      <PreviewStateView
        state={frameStateFor(snapshot.status, publishedRoot)}
        onRetry={snapshot.refetch}
        onExit={exit}
      />
    )
  }
  return (
    <DocumentFrame
      loading={loading}
      document={snapshot.document}
      revealKey={revealKey}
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
