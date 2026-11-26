'use client'

import { useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { AssetOverridesMeta } from '#schema'
import type { ImageTransform, PixelSize } from '#ui/image-editor'

import { Button } from '#ui/button'
import { FormPane } from '#ui/form/form-pane'
import { ImageEditor } from '#ui/image-editor'

import type { ImageEditValue } from './image-edit-value.js'

import { useAssetProxyBase } from '../proxy-context.js'
import { ASSET_EDITOR_PREVIEW_OPTIONS, assetProxyUrl } from '../proxy-url.js'
import { thumbhashToDataUrl } from '../thumbhash-placeholder.js'
import { messages } from './image-edit-dialog.lang.js'
import { ImageEditForm } from './image-edit-form.js'
import styles from './styles.module.css'
import { useImageEditDraft } from './use-image-edit-draft.js'

/** Which parts of a placement the dialog offers beside alt text and priority. */
export interface ImageEditFeatures {
  /** `false` hides the crop canvas. */
  imageEdit?: boolean
  caption?: boolean
  /** The field's `overridable` asset metadata keys with their picked schema. */
  overrides?: AssetOverridesMeta | null
}

export interface ImageEditDialogContentProps extends ImageEditFeatures {
  assetId: string
  /** Absent hides the crop canvas, which cannot work without it. */
  intrinsicSize: PixelSize | null
  thumbhash?: string | null
  /** Changes with the asset, so the canvas never shows a cached earlier file. */
  version?: string
  value: ImageEditValue
  onApply: (value: ImageEditValue) => void
  onOpenChange: (open: boolean) => void
  readOnly?: boolean
}

interface ImageEditCanvasProps {
  assetId: string
  intrinsicSize: PixelSize
  thumbhash?: string | null
  version?: string
  alt: string | null
  value: ImageTransform
  onValueCommit: (value: ImageTransform) => void
  readOnly?: boolean
}

function ImageEditCanvas({
  assetId,
  intrinsicSize,
  thumbhash,
  version,
  alt,
  value,
  onValueCommit,
  readOnly,
}: ImageEditCanvasProps) {
  const base = useAssetProxyBase()
  const placeholderSrc = useMemo(
    () => thumbhashToDataUrl(thumbhash),
    [thumbhash],
  )
  return (
    <ImageEditor
      className={styles['canvas']}
      src={assetProxyUrl(assetId, ASSET_EDITOR_PREVIEW_OPTIONS, base, {
        clean: true,
        version,
      })}
      alt={alt ?? undefined}
      placeholderSrc={placeholderSrc}
      intrinsicSize={intrinsicSize}
      value={value}
      onValueCommit={onValueCommit}
      disabled={readOnly}
    />
  )
}

export function ImageEditDialogContent({
  assetId,
  intrinsicSize,
  thumbhash,
  version,
  value,
  onApply,
  onOpenChange,
  readOnly,
  caption,
  overrides,
}: ImageEditDialogContentProps) {
  const intl = useIntl()
  const edit = useImageEditDraft(value, onApply, onOpenChange)
  const { draft, cancel, apply } = edit

  return (
    <>
      {intrinsicSize ? (
        <ImageEditCanvas
          assetId={assetId}
          intrinsicSize={intrinsicSize}
          thumbhash={thumbhash}
          version={version}
          alt={draft.alt}
          value={draft.transform}
          onValueCommit={edit.setTransform}
          readOnly={readOnly}
        />
      ) : null}
      <ImageEditForm
        assetId={assetId}
        caption={caption}
        overrides={overrides}
        initial={value}
        draft={draft}
        onChange={edit.patch}
        readOnly={readOnly}
      />
      <FormPane.Footer className={styles['footer']}>
        <Button variant="ghost" size="sm" onClick={cancel}>
          {intl.formatMessage(messages.cancel)}
        </Button>
        {!readOnly && (
          <Button size="sm" onClick={apply}>
            {intl.formatMessage(messages.apply)}
          </Button>
        )}
      </FormPane.Footer>
    </>
  )
}
