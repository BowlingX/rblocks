'use client'

import { type ReactNode, createContext, use, useCallback } from 'react'

import { useFileInput } from '@uppy/react'
import { type MessageDescriptor, useIntl } from 'react-intl'

import type { AssetKind } from '#cms/assets'

import { useUploadConfig } from '#cms/assets/gallery/use-gallery-upload-setup.js'
import {
  type AssetUploadConfigValue,
  AssetUppyProvider,
} from '#cms/assets/upload/index.js'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Progress } from '#ui/progress'

import { messages } from './asset-edit-dialog.lang.js'
import styles from './styles.module.css'
import { useAssetReplace } from './use-asset-replace.js'

type Replace = ReturnType<typeof useAssetReplace>

const ReplaceContext = createContext<Replace | null>(null)

const PROGRESS_LABELS: Partial<Record<Replace['status'], MessageDescriptor>> = {
  uploading: messages.replaceUploading,
  processing: messages.replaceProcessing,
}

function ReplaceControls({
  uppy,
  status,
  progress,
  failed,
  errorMessage,
  cancel,
}: Replace) {
  const intl = useIntl()
  const { getButtonProps, getInputProps } = useFileInput()
  const browse = getButtonProps().onClick
  const pick = useCallback(() => {
    uppy.cancelAll()
    browse()
  }, [uppy, browse])
  const progressLabel = PROGRESS_LABELS[status]

  return (
    <>
      <input {...getInputProps()} hidden />
      {status === 'uploading' ? (
        <Button size="sm" onClick={cancel}>
          {intl.formatMessage(messages.replaceCancel)}
        </Button>
      ) : (
        <Button size="sm" disabled={status === 'processing'} onClick={pick}>
          {intl.formatMessage(messages.replace)}
        </Button>
      )}
      {progressLabel && (
        <Progress.Root value={progress} className={styles['replaceProgress']}>
          <Progress.Label>{intl.formatMessage(progressLabel)}</Progress.Label>
          <Progress.Bar size="sm" />
        </Progress.Root>
      )}
      {failed && (
        <Alert variant="destructive" className={styles['replaceError']}>
          {errorMessage ?? intl.formatMessage(messages.replaceFailed)}
        </Alert>
      )}
    </>
  )
}

/** "Replace file" for the asset of the `AssetReplaceScope` around it, with the progress or failure of the new file; nothing where that scope leaves replacing out. */
export function AssetReplace() {
  const replace = use(ReplaceContext)
  return replace && <ReplaceControls {...replace} />
}

function ActiveReplaceScope({
  assetId,
  config,
  children,
}: {
  assetId: string
  config: AssetUploadConfigValue
  children: ReactNode
}) {
  const replace = useAssetReplace(assetId, config)
  return (
    <AssetUppyProvider uppy={replace.uppy}>
      <ReplaceContext value={replace}>{children}</ReplaceContext>
    </AssetUppyProvider>
  )
}

interface AssetReplaceScopeProps {
  assetId: string
  /** The kind of file the asset holds; its replacement has to be of the same kind. */
  category: AssetKind
  /** Leaves replacing out (missing `asset_write` permission). */
  readOnly?: boolean
  children: ReactNode
}

/** Holds the replacement of an asset's file, so it keeps running while the `AssetReplace` below is unmounted, e.g. on another tab. */
export function AssetReplaceScope({
  assetId,
  category,
  readOnly = false,
  children,
}: AssetReplaceScopeProps) {
  const { config, loading } = useUploadConfig(readOnly, [category])
  if (!config) return loading ? null : children
  return (
    <ActiveReplaceScope assetId={assetId} config={config}>
      {children}
    </ActiveReplaceScope>
  )
}
