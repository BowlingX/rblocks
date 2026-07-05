'use client'

import { type MessageDescriptor, useIntl } from 'react-intl'

import type { AssetGalleryAssetFragment } from '#gql/graphql.js'

import { formatBytes } from '#ui/format-bytes'
import { Text } from '#ui/text'

import { messages } from './asset-edit-dialog.lang.js'
import styles from './styles.module.css'

const EXIF_ROWS: ReadonlyArray<{
  key: 'camera' | 'lens' | 'aperture' | 'exposure' | 'iso' | 'focalLength'
  label: MessageDescriptor
}> = [
  { key: 'camera', label: messages.exifCamera },
  { key: 'lens', label: messages.exifLens },
  { key: 'aperture', label: messages.exifAperture },
  { key: 'exposure', label: messages.exifExposure },
  { key: 'iso', label: messages.exifIso },
  { key: 'focalLength', label: messages.exifFocalLength },
]

const DATE_FORMAT = { dateStyle: 'medium', timeStyle: 'short' } as const

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles['fact']}>
      <Text variant="secondary" size="sm" render={<dt />}>
        {label}
      </Text>
      <Text size="sm" render={<dd />}>
        {value}
      </Text>
    </div>
  )
}

function assetDimensions(asset: AssetGalleryAssetFragment) {
  if (asset.__typename !== 'ImageAsset' && asset.__typename !== 'VideoAsset') {
    return null
  }
  if (asset.width == null || asset.height == null) return null
  return `${asset.width} × ${asset.height}`
}

export interface AssetInfoPanelProps {
  asset: AssetGalleryAssetFragment
}

export function AssetInfoPanel({ asset }: AssetInfoPanelProps) {
  const intl = useIntl()
  const exif = asset.exif
  const dimensions = assetDimensions(asset)

  return (
    <div className={styles['tabPanel']}>
      <Text size="sm" bold truncate>
        {asset.originalFilename}
      </Text>
      <dl className={styles['facts']}>
        {dimensions && (
          <Fact
            label={intl.formatMessage(messages.dimensions)}
            value={dimensions}
          />
        )}
        {asset.sizeBytes != null && (
          <Fact
            label={intl.formatMessage(messages.fileSize)}
            value={formatBytes(intl, Number(asset.sizeBytes))}
          />
        )}
        <Fact
          label={intl.formatMessage(messages.fileType)}
          value={asset.contentType}
        />
        <Fact
          label={intl.formatMessage(messages.created)}
          value={intl.formatDate(asset.createdAt, DATE_FORMAT)}
        />
        <Fact
          label={intl.formatMessage(messages.updated)}
          value={intl.formatDate(asset.updatedAt, DATE_FORMAT)}
        />
      </dl>
      {exif && (
        <>
          <Text variant="secondary" size="sm" bold>
            {intl.formatMessage(messages.exifHeading)}
          </Text>
          <dl className={styles['facts']}>
            {EXIF_ROWS.map(({ key, label }) => {
              const value = exif[key]
              return value ? (
                <Fact
                  key={key}
                  label={intl.formatMessage(label)}
                  value={value}
                />
              ) : null
            })}
            {exif.capturedAt && (
              <Fact
                label={intl.formatMessage(messages.exifCaptured)}
                value={intl.formatDate(exif.capturedAt, DATE_FORMAT)}
              />
            )}
          </dl>
        </>
      )}
    </div>
  )
}
