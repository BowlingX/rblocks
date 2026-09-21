import type { ComponentType } from 'react'

import { ApolloClient, ApolloLink } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { expect, waitFor, within } from 'storybook/test'

import type { AssetRecord, AssetRecords } from '#cms/assets/asset-records.js'

import { createCmsCache } from '#cms/apollo'
import { AssetRecordsContext } from '#cms/assets/asset-records-context.js'
import { SAMPLE_THUMBHASH } from '#cms/assets/gallery/__fixtures__/gallery-story-mocks.js'
import { AssetWatermarkConfigQuery } from '#fields/asset/operations.js'

export const ASSET_ID = '019f9fff-3882-703d-9ffe-f91cf3decf2a'

const libraryRecord: AssetRecord = {
  mimeType: 'image/jpeg',
  width: 4000,
  height: 3000,
  thumbhash: SAMPLE_THUMBHASH,
  altText: 'A harbour',
  caption: 'Harbour at dawn',
  customMetadata: {
    copyright: 'Library owner',
    badge: { show: true, position: 'ne' },
  },
  watermark: true,
  watermarkPosition: 'ne',
  updatedAt: '2026-01-01T00:00:00Z',
}

function watermarkConfigClient(enabled: boolean) {
  const client = new ApolloClient({
    link: ApolloLink.empty(),
    cache: createCmsCache(),
  })
  client.writeQuery({
    query: AssetWatermarkConfigQuery,
    data: {
      assetWatermarkConfig: {
        __typename: 'AssetWatermarkConfig',
        enabled,
        position: 'se',
        positions: ['nw', 'ne', 'se', 'sw'],
      },
    },
  })
  return client
}

/** Serves the library record, with `patch` on top, for every asset id, beside a server whose watermarks are `watermarks`. */
export function withAssetRecord(
  patch?: Partial<AssetRecord>,
  watermarks: 'enabled' | 'disabled' = 'enabled',
) {
  const record = { ...libraryRecord, ...patch }
  const client = watermarkConfigClient(watermarks === 'enabled')
  const records: AssetRecords = {
    read: () => record,
    load: () => Promise.resolve(),
    subscribe: () => () => {},
    gone: () => false,
    watch: () => () => {},
  }
  return function AssetRecordDecorator(Story: ComponentType) {
    return (
      <ApolloProvider client={client}>
        <AssetRecordsContext value={records}>
          <Story />
        </AssetRecordsContext>
      </ApolloProvider>
    )
  }
}

export const withLibraryRecord = withAssetRecord()

const goneRecords: AssetRecords = {
  read: () => null,
  load: () => Promise.resolve(),
  subscribe: () => () => {},
  gone: () => true,
  watch: () => () => {},
}

/** Every asset id answers as deleted from the library. */
export function withGoneAsset(Story: ComponentType) {
  return (
    <AssetRecordsContext value={goneRecords}>
      <Story />
    </AssetRecordsContext>
  )
}

/** Waits for the lazily loaded editor inside the dialog, and returns its body. */
export async function awaitImageEditDialog(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body)
  await waitFor(
    () =>
      expect(
        body.getByRole('button', { name: /rotate right/iu }),
      ).toBeInTheDocument(),
    { timeout: 10000 },
  )
  return body
}
