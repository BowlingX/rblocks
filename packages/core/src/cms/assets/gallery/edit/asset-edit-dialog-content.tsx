'use client'

import { Settings2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { useFragment } from '#gql/fragment-masking.js'
import { Tabs } from '#ui/layout/tabs'

import { assetCategoryIcon } from '../grid/asset-thumbnail-cell.js'
import { AssetGalleryAssetFragment } from '../operations.js'
import { messages } from './asset-edit-dialog.lang.js'
import { AssetPanel } from './asset-panel.js'
import { AssetSettingsPanel } from './asset-settings-panel.js'

export interface AssetEditDialogContentProps {
  item: AssetGalleryItemFragment
  readOnly?: boolean
}

export function AssetEditDialogContent({
  item,
  readOnly,
}: AssetEditDialogContentProps) {
  const intl = useIntl()
  const asset = useFragment(AssetGalleryAssetFragment, item.asset)
  if (!asset) return null

  const AssetIcon = assetCategoryIcon(asset.category)

  return (
    <Tabs.Root orientation="vertical" padded defaultValue="asset">
      <Tabs.Item
        value="asset"
        label={intl.formatMessage(messages.tabAsset)}
        icon={<AssetIcon />}
      >
        <AssetPanel asset={asset} />
      </Tabs.Item>
      <Tabs.Item
        value="settings"
        label={intl.formatMessage(messages.tabSettings)}
        icon={<Settings2 />}
      >
        <AssetSettingsPanel
          nodeId={item.rowId}
          name={item.name ?? item.slug}
          asset={asset}
          readOnly={readOnly}
        />
      </Tabs.Item>
    </Tabs.Root>
  )
}
