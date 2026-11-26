'use client'

import { useFragment as useCachedFragment } from '@apollo/client/react'
import { History, Settings2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AssetGalleryItemFragment as AssetGalleryItem } from '#gql/graphql.js'

import { assetCacheId } from '#cms/apollo'
import { useFragment as unmask } from '#gql/fragment-masking.js'
import { Tabs } from '#ui/layout/tabs'

import { AssetCategoryIcon } from '../asset-category-icon.js'
import {
  AssetGalleryAssetFragment,
  AssetGalleryItemFragment,
} from '../operations.js'
import { messages } from './asset-edit-dialog.lang.js'
import { AssetEditForm } from './asset-edit-form.js'
import { AssetPanel } from './asset-panel.js'
import { AssetReplaceScope } from './asset-replace.js'
import { AssetVersions } from './asset-versions.js'

export interface AssetEditDialogContentProps {
  item: AssetGalleryItem
  readOnly?: boolean
}

// `item` is the row as the dialog opened; the cache carries what a save changed, e.g. the preview rendition.
function useLiveAsset(item: AssetGalleryItem) {
  const opened = unmask(AssetGalleryAssetFragment, item.asset)
  const cached = useCachedFragment({
    fragment: AssetGalleryAssetFragment,
    fragmentName: 'AssetGalleryAsset',
    from: opened ? assetCacheId(opened.rowId) : null,
  })
  return cached.complete && opened ? cached.data : opened
}

function useLiveName(item: AssetGalleryItem) {
  const cached = useCachedFragment({
    fragment: AssetGalleryItemFragment,
    fragmentName: 'AssetGalleryItem',
    from: { __typename: 'AssetNode', rowId: item.rowId },
  })
  return (cached.data.name ?? item.name) || item.slug
}

export function AssetEditDialogContent({
  item,
  readOnly,
}: AssetEditDialogContentProps) {
  const intl = useIntl()
  const asset = useLiveAsset(item)
  const name = useLiveName(item)
  if (!asset) return null

  return (
    <AssetReplaceScope
      assetId={asset.rowId}
      category={asset.category}
      readOnly={readOnly}
    >
      <Tabs.Root orientation="vertical" defaultValue="asset">
        <Tabs.Item
          value="asset"
          label={intl.formatMessage(messages.tabAsset)}
          icon={<AssetCategoryIcon category={asset.category} />}
          padded
        >
          <AssetPanel asset={asset} />
        </Tabs.Item>
        <Tabs.Item
          value="settings"
          label={intl.formatMessage(messages.tabSettings)}
          icon={<Settings2 />}
        >
          <AssetEditForm
            nodeId={item.rowId}
            name={name}
            asset={asset}
            readOnly={readOnly}
          />
        </Tabs.Item>
        <Tabs.Item
          value="versions"
          label={intl.formatMessage(messages.tabVersions)}
          icon={<History />}
          padded
          fill
        >
          <AssetVersions
            assetId={asset.rowId}
            category={asset.category}
            readOnly={readOnly}
          />
        </Tabs.Item>
      </Tabs.Root>
    </AssetReplaceScope>
  )
}
