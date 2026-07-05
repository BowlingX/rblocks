'use client'

import type { AssetGalleryAssetFragment } from '#gql/graphql.js'

import { AssetEditForm } from './asset-edit-form.js'
import { AssetNameField } from './asset-name-field.js'
import styles from './styles.module.css'

export interface AssetSettingsPanelProps {
  nodeId: string
  name: string
  asset: AssetGalleryAssetFragment
  readOnly?: boolean
}

export function AssetSettingsPanel({
  nodeId,
  name,
  asset,
  readOnly,
}: AssetSettingsPanelProps) {
  return (
    <div className={styles['tabPanel']}>
      <AssetNameField nodeId={nodeId} name={name} readOnly={readOnly} />
      <AssetEditForm asset={asset} readOnly={readOnly} />
    </div>
  )
}
