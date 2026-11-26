'use client'

import type { CSSProperties } from 'react'

import { useIntl } from 'react-intl'

import type { AssetGalleryAssetFragment } from '#gql/graphql.js'

import { originalDownloadUrl } from '#cms/assets/proxy-url.js'
import { thumbhashPlaceholderStyle } from '#cms/assets/thumbhash-placeholder.js'
import { Button } from '#ui/button'
import { Text } from '#ui/text'

import { assetSize, assetThumbhash } from '../asset-media.js'
import { messages } from './asset-edit-dialog.lang.js'
import { AssetFacts } from './asset-facts.js'
import { AssetReplace } from './asset-replace.js'
import styles from './styles.module.css'

function previewStyle(asset: AssetGalleryAssetFragment) {
  const size = assetSize(asset)
  return {
    ...thumbhashPlaceholderStyle(assetThumbhash(asset)),
    '--preview-ratio': size ? size.width / size.height : undefined,
  } as CSSProperties
}

interface AssetPanelProps {
  asset: AssetGalleryAssetFragment
}

export function AssetPanel({ asset }: AssetPanelProps) {
  const intl = useIntl()

  return (
    <>
      <div className={styles['imageFrame']}>
        {asset.previewUrl ? (
          // oxlint-disable-next-line next/no-img-element
          <img
            className={styles['preview']}
            src={asset.previewUrl}
            alt={asset.altText ?? ''}
            loading="lazy"
            decoding="async"
            style={previewStyle(asset)}
          />
        ) : (
          <div className={styles['previewFallback']}>
            <Text size="sm" variant="secondary">
              {asset.contentType}
            </Text>
          </div>
        )}
        <div className={styles['imageOverlay']}>
          {asset.downloadUrl && (
            <Button
              variant="secondary"
              size="sm"
              nativeButton={false}
              render={
                // oxlint-disable-next-line jsx_a11y/anchor-has-content, jsx_a11y/control-has-associated-label, react-doctor/anchor-has-content
                <a
                  href={originalDownloadUrl(asset.downloadUrl)}
                  download={asset.originalFilename}
                  target="_blank"
                  rel="noreferrer"
                />
              }
            >
              {intl.formatMessage(messages.download)}
            </Button>
          )}
        </div>
      </div>
      <div className={styles['fileRow']}>
        <Text size="sm" bold truncate>
          {asset.originalFilename}
        </Text>
        <AssetReplace />
      </div>
      <AssetFacts asset={asset} />
    </>
  )
}
