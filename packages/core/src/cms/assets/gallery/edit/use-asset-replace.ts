'use client'

import { useEffect } from 'react'

import type { ApolloClient } from '@apollo/client'

import { useApolloClient, useQuery } from '@apollo/client/react'
import { useUppyState } from '@uppy/react'
import { noop } from 'es-toolkit'
import { useIntl } from 'react-intl'

import type { AssetState } from '#gql/graphql.js'

import { useOnSocketReconnect } from '#cms/apollo/socket-reconnected.js'
import { ReloadAssetGalleryAssetQuery } from '#cms/assets/gallery/operations.js'
import {
  type AssetProcessingEntry,
  type AssetUploadConfigValue,
  type AssetUppy,
  type UploadFileStatus,
  describeUpload,
  useAssetProcessing,
  useAssetUppy,
} from '#cms/assets/upload/index.js'
import {
  AbortAssetUploadMutation,
  AssetPendingReplacementQuery,
  AssetReplacementUploadQuery,
} from '#cms/assets/upload/operations.js'

type AssetReplaceStatus = 'idle' | 'uploading' | 'processing' | 'failed'

const OWN_STATUS: Record<UploadFileStatus, AssetReplaceStatus> = {
  queued: 'uploading',
  uploading: 'uploading',
  processing: 'processing',
  analyzing: 'processing',
  ready: 'processing',
  failed: 'failed',
}

const PENDING_STATUS: Record<AssetState, AssetReplaceStatus> = {
  pending: 'uploading',
  uploaded: 'processing',
  processing: 'processing',
  ready: 'idle',
  failed: 'idle',
  expired: 'idle',
}

function uploadIdOf(uppy: AssetUppy) {
  return uppy.getFiles().at(0)?.meta.assetId
}

function elsewhereStatus(
  pending: { rowId: string; state: AssetState } | null | undefined,
  states: ReadonlyMap<string, AssetProcessingEntry>,
) {
  if (!pending) return 'idle'
  return PENDING_STATUS[states.get(pending.rowId)?.state ?? pending.state]
}

function replaceStatus(
  own: UploadFileStatus | undefined,
  elsewhere: AssetReplaceStatus,
) {
  if (own && own !== 'failed') return OWN_STATUS[own]
  if (elsewhere !== 'idle') return elsewhere
  return own ? 'failed' : 'idle'
}

function reloadAsset(client: ApolloClient, assetId: string) {
  return client
    .query({
      query: ReloadAssetGalleryAssetQuery,
      variables: { id: assetId },
      fetchPolicy: 'network-only',
    })
    .catch(noop)
}

async function readUpload(client: ApolloClient, uploadId: string) {
  const { data } = await client.query({
    query: AssetReplacementUploadQuery,
    variables: { uploadId },
    fetchPolicy: 'network-only',
  })
  return data?.assets?.nodes.at(0)
}

function useReplaceTracking(
  assetId: string,
  uppy: AssetUppy,
  pendingId: string | undefined,
) {
  const client = useApolloClient()

  async function settle(uploadId?: string) {
    await reloadAsset(client, assetId)
    if (uploadId && uploadId === uploadIdOf(uppy)) uppy.cancelAll()
  }

  const { states, record } = useAssetProcessing({
    tracks: (id) => id === uploadIdOf(uppy) || id === pendingId,
    onGone: (id) => {
      settle(id).catch(noop)
    },
  })

  async function recheck() {
    const uploadId = uploadIdOf(uppy)
    const upload = uploadId ? await readUpload(client, uploadId) : null
    if (upload) record(upload)
    else await settle(uploadId)
  }
  useOnSocketReconnect(() => {
    recheck().catch(noop)
  })

  return states
}

function useLeftoverCheck(assetId: string, failed: boolean) {
  const client = useApolloClient()
  useEffect(() => {
    if (failed) void reloadAsset(client, assetId)
  }, [client, assetId, failed])
}

function useCancelReplace(uppy: AssetUppy, elsewhereId: string | undefined) {
  const client = useApolloClient()
  return () => {
    uppy.cancelAll()
    if (!elsewhereId) return
    client
      .mutate({
        mutation: AbortAssetUploadMutation,
        variables: { assetId: elsewhereId },
      })
      .catch(noop)
  }
}

/** Uploads a new file for an asset and follows the upload, or one started elsewhere, until the asset serves it. */
export function useAssetReplace(
  assetId: string,
  config: AssetUploadConfigValue,
) {
  const intl = useIntl()
  const uppy = useAssetUppy(config, { replaces: assetId })
  const file = useUppyState(uppy, (state) => Object.values(state.files).at(0))
  const { data } = useQuery(AssetPendingReplacementQuery, {
    variables: { assetId },
    fetchPolicy: 'cache-and-network',
  })
  const pending = data?.assets?.nodes.at(0)?.replacementUpload
  const states = useReplaceTracking(assetId, uppy, pending?.rowId)

  const own =
    file && describeUpload(intl, file, states.get(file.meta.assetId ?? ''))
  const failed = own?.status === 'failed'
  useLeftoverCheck(assetId, failed)

  return {
    uppy,
    /** What the asset's replacement is doing; an upload still running on the server outranks an own failure. */
    status: replaceStatus(own?.status, elsewhereStatus(pending, states)),
    /** Percent uploaded while the own file is `uploading`; null for an upload started elsewhere. */
    progress: own?.progress ?? null,
    /** Whether the own upload failed; `errorMessage` says why. */
    failed,
    errorMessage: own?.errorMessage,
    /** Stops the upload that is sending its file, wherever it was started. */
    cancel: useCancelReplace(uppy, own && !failed ? undefined : pending?.rowId),
  }
}
