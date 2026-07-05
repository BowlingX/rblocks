'use client'

import { type CSSProperties, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { AssetGalleryAssetFragment } from '#gql/graphql.js'

import { Button } from '#ui/button'
import { Text } from '#ui/text'

import { thumbhashToDataUrl } from '../grid/thumbhash-placeholder.js'
import { messages } from './asset-edit-dialog.lang.js'
import styles from './styles.module.css'

export interface AssetImagePanelProps {
  asset: AssetGalleryAssetFragment
}

export function AssetImagePanel({ asset }: AssetImagePanelProps) {
  const intl = useIntl()
  const thumbhash = asset.__typename === 'ImageAsset' ? asset.thumbhash : null
  const placeholderStyle = useMemo<CSSProperties | undefined>(() => {
    const dataUrl = thumbhashToDataUrl(thumbhash)
    return dataUrl ? { backgroundImage: `url(${dataUrl})` } : undefined
  }, [thumbhash])

  return (
    <div className={styles['tabPanel']}>
      <div className={styles['imageFrame']}>
        {asset.previewUrl ? (
          // oxlint-disable-next-line next/no-img-element
          <img
            className={styles['preview']}
            src={asset.previewUrl}
            alt={asset.altText ?? ''}
            loading="lazy"
            decoding="async"
            style={placeholderStyle}
          />
        ) : (
          <div className={styles['previewFallback']}>
            <Text size="sm" variant="secondary">
              {asset.contentType}
            </Text>
          </div>
        )}
        {asset.downloadUrl && (
          <div className={styles['imageOverlay']}>
            <Button
              variant="secondary"
              size="sm"
              nativeButton={false}
              render={
                // oxlint-disable-next-line jsx_a11y/anchor-has-content, jsx_a11y/control-has-associated-label
                <a
                  href={asset.downloadUrl}
                  download={asset.originalFilename}
                  target="_blank"
                  rel="noreferrer"
                />
              }
            >
              {intl.formatMessage(messages.download)}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
