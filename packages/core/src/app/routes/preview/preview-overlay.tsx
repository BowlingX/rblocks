'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { createPortal } from 'react-dom'
import { FormattedMessage } from 'react-intl'

import type { StaticDocument } from '#cms/static/types.js'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { type PreviewSnapshotRead, usePreviewSnapshot } from '#cms/preview'
import { ClientStaticRenderer } from '#cms/static/client-renderer.jsx'
import { Preview, usePreviewStore } from '#ui/preview'
import { shortcuts, useShortcut } from '#ui/shortcuts'
import { Text } from '#ui/text'
import { usePortalContainer } from '#ui/theme'

import {
  PreviewErrorState,
  PreviewNoLiveState,
  PreviewNotFoundState,
  PreviewNoVariantState,
} from './preview-states.js'
import { messages } from './preview.lang.js'
import styles from './styles.module.css'
import { usePreviewExit } from './use-preview-mode.js'
import { usePreviewResolution } from './use-preview-resolution.js'
import { usePreviewTarget } from './use-preview-target.js'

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
  state: 'error' | 'not-found' | 'no-live' | 'no-variant'
  onRetry: () => void
  onExit: () => void
}) {
  useShortcut(shortcuts.exitPreview, onExit)
  if (state === 'error') return <PreviewErrorState onRetry={onRetry} />
  if (state === 'no-live') return <PreviewNoLiveState />
  if (state === 'no-variant') return <PreviewNoVariantState />
  return <PreviewNotFoundState />
}

function isEmptyDocument(document: StaticDocument | null) {
  return document != null && document.root.length === 0
}

function usePreviewResolve(read: PreviewSnapshotRead | null) {
  const { resolve, resolveWith } = useWorkspaceConfig()
  return useMemo(
    () =>
      (read &&
        resolveWith?.({
          drafts: !read.published,
          context: read.context,
          askForParent: false,
        })) ??
      resolve,
    [read, resolve, resolveWith],
  )
}

interface DocumentContentProps {
  document: StaticDocument | null
  read: PreviewSnapshotRead | null
  revealKey: string
  onReadyChange: (ready: boolean) => void
  onError: () => void
}

// Keyed by identity so a source/variant/date switch never shows the previous tree.
function DocumentContent({
  document,
  read,
  revealKey,
  onReadyChange,
  onError,
}: DocumentContentProps) {
  const config = useWorkspaceConfig()
  const resolve = usePreviewResolve(read)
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
      resolve={resolve}
      resolveDocumentHref={config.resolveDocumentHref}
      onReadyChange={onReadyChange}
      onError={onError}
    />
  )
}

interface DocumentFrameProps {
  loading: boolean
  document: StaticDocument | null
  read: PreviewSnapshotRead | null
  revealKey: string
  onRetry: () => void
  onClose: () => void
}

function DocumentFrame({
  loading,
  document,
  read,
  revealKey,
  onRetry,
  onClose,
}: DocumentFrameProps) {
  const [rendererReady, setRendererReady] = useState(false)
  const [failedDocument, setFailedDocument] = useState<StaticDocument | null>(
    null,
  )
  const renderFailed = document !== null && failedDocument === document
  const handleRenderError = useCallback(
    () => setFailedDocument(document),
    [document],
  )
  const retry = useCallback(() => {
    setFailedDocument(null)
    onRetry()
  }, [onRetry])

  if (renderFailed) {
    return <PreviewStateView state="error" onRetry={retry} onExit={onClose} />
  }

  return (
    <Preview.Frame
      loading={loading}
      contentReady={rendererReady || isEmptyDocument(document)}
      revealKey={revealKey}
      onClose={onClose}
    >
      <DocumentContent
        document={document}
        read={read}
        revealKey={revealKey}
        onReadyChange={setRendererReady}
        onError={handleRenderError}
      />
    </Preview.Frame>
  )
}

function frameStateFor(
  status: 'error' | 'not-found',
  read: PreviewSnapshotRead | null,
) {
  if (status === 'error') return status
  if (read?.published) return 'no-live'
  return read?.context.variants ? 'not-found' : 'no-variant'
}

function usePreviewFrame() {
  const { documentId, loading: targetLoading } = usePreviewTarget()
  const { source, read } = usePreviewResolution()
  const snapshot = usePreviewSnapshot(documentId, read)
  const reloading = useReload(snapshot.refetch)
  return {
    read,
    snapshot,
    loading: targetLoading || reloading || snapshot.status === 'loading',
    revealKey: `${documentId}:${source}:${JSON.stringify(read)}`,
  }
}

function PreviewFrameContent() {
  const { read, snapshot, loading, revealKey } = usePreviewFrame()
  const exit = usePreviewExit()

  if (snapshot.status === 'error' || snapshot.status === 'not-found') {
    return (
      <PreviewStateView
        state={frameStateFor(snapshot.status, read)}
        onRetry={snapshot.refetch}
        onExit={exit}
      />
    )
  }
  return (
    <DocumentFrame
      loading={loading}
      document={snapshot.document}
      read={read}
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
