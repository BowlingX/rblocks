'use client'

import { Image, Info, Settings2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { useFragment } from '#gql/fragment-masking.js'
import { Tabs } from '#ui/layout/tabs'

import { AssetGalleryAssetFragment } from '../operations.js'
import { messages } from './asset-edit-dialog.lang.js'
import { AssetImagePanel } from './asset-image-panel.js'
import { AssetInfoPanel } from './asset-info-panel.js'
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

  return (
    <Tabs.Root orientation="vertical" defaultValue="image">
      <Tabs.Item
        value="image"
        label={intl.formatMessage(messages.tabImage)}
        icon={<Image />}
      >
        <AssetImagePanel asset={asset} />
      </Tabs.Item>
      <Tabs.Item
        value="info"
        label={intl.formatMessage(messages.tabInfo)}
        icon={<Info />}
      >
        <AssetInfoPanel asset={asset} />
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
