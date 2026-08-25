'use client'

import { useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { PixelSize } from '#ui/image-editor'

import { Button } from '#ui/button'
import { ImageEditor } from '#ui/image-editor'

import type { ImageEditValue } from './image-edit-value.js'

import { useAssetProxyBase } from '../proxy-context.js'
import { ASSET_EDITOR_PREVIEW_OPTIONS, assetProxyUrl } from '../proxy-url.js'
import { thumbhashToDataUrl } from '../thumbhash-placeholder.js'
import { ImageEditDetails } from './image-edit-details.js'
import { messages } from './image-edit-dialog.lang.js'
import styles from './styles.module.css'
import { useImageEditDraft } from './use-image-edit-draft.js'

export interface ImageEditDialogContentProps {
  assetId: string
  intrinsicSize: PixelSize
  thumbhash?: string | null
  value: ImageEditValue
  onApply: (value: ImageEditValue) => void
  onOpenChange: (open: boolean) => void
  readOnly?: boolean
}

export function ImageEditDialogContent({
  assetId,
  intrinsicSize,
  thumbhash,
  value,
  onApply,
  onOpenChange,
  readOnly,
}: ImageEditDialogContentProps) {
  const intl = useIntl()
  const base = useAssetProxyBase()
  const { draft, setAlt, setTransform, setPriority, cancel, apply } =
    useImageEditDraft(value, onApply, onOpenChange)
  const placeholderSrc = useMemo(
    () => thumbhashToDataUrl(thumbhash),
    [thumbhash],
  )

  return (
    <>
      <ImageEditor
        src={assetProxyUrl(assetId, ASSET_EDITOR_PREVIEW_OPTIONS, base)}
        alt={draft.alt ?? undefined}
        placeholderSrc={placeholderSrc}
        intrinsicSize={intrinsicSize}
        value={draft.transform}
        onValueCommit={setTransform}
        disabled={readOnly}
      />
      <ImageEditDetails
        alt={draft.alt ?? ''}
        onAltChange={setAlt}
        priority={draft.priority}
        onPriorityChange={setPriority}
        readOnly={readOnly}
      />
      <div className={styles['footer']}>
        <Button variant="secondary" onClick={cancel}>
          {intl.formatMessage(messages.cancel)}
        </Button>
        {!readOnly && (
          <Button onClick={apply}>{intl.formatMessage(messages.apply)}</Button>
        )}
      </div>
    </>
  )
}
