'use client'

import { useCallback, useMemo } from 'react'

import { useApolloClient, useQuery } from '@apollo/client/react'
import { Download } from 'lucide-react'
import { useIntl } from 'react-intl'

import type {
  AssetCategory,
  AssetVersionRowFragment as AssetVersionRow,
} from '#gql/graphql.js'

import { useQueryRefresh } from '#cms/apollo/use-query-refresh.js'
import { AssetThumbnailFrame } from '#cms/assets/asset-thumbnail-frame.jsx'
import {
  AssetVersionRowFragment,
  AssetVersionsQuery,
  RestoreAssetVersionMutation,
} from '#cms/assets/gallery/operations.js'
import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { restoreConfirmCopy, restoreRowAction } from '#editor/restore'
import { useFailureToast } from '#errors/use-failure-toast.js'
import { useFragment } from '#gql/fragment-masking.js'
import { Badge } from '#ui/badge'
import {
  type CellContext,
  DataGrid,
  createActionsColumn,
  createDataGridColumns,
  createDateColumn,
  createUserColumn,
  useDataGridCount,
} from '#ui/data-grid'
import { Dialog, useConfirmAction } from '#ui/dialog'
import { inlineRow } from '#ui/shared/inline-row.js'
import { truncate } from '#ui/shared/truncate.js'
import { saveUrl } from '#utils/save-url.js'

import { messages } from './asset-edit-dialog.lang.js'
import styles from './styles.module.css'

type Cell = CellContext<AssetVersionRow, unknown>

const getRowId = (row: AssetVersionRow) => row.rowId

const RESTORE_COPY = restoreConfirmCopy(
  messages.versionRestoreTitle,
  messages.versionRestoreDescription,
)

const DOWNLOAD_ICON = <Download />

function FileCell({ row, category }: Cell & { category: AssetCategory }) {
  const intl = useIntl()
  const { originalFilename, replacedAt, thumbnailUrl } = row.original
  return (
    <span className={inlineRow()}>
      <AssetThumbnailFrame src={thumbnailUrl} category={category} />
      <span className={styles['versionFile']}>
        <span className={truncate()} title={originalFilename}>
          {originalFilename}
        </span>
        {!replacedAt && (
          <Badge variant="success" className={styles['versionCurrent']}>
            {intl.formatMessage(messages.versionCurrent)}
          </Badge>
        )}
      </span>
    </span>
  )
}

function useVersionColumns(
  category: AssetCategory,
  onRestore: ((row: AssetVersionRow) => void) | undefined,
) {
  const intl = useIntl()
  return useMemo(
    () =>
      createDataGridColumns<AssetVersionRow>([
        {
          id: 'file',
          header: intl.formatMessage(messages.versionFile),
          minSize: 180,
          cell: (cell) => <FileCell {...cell} category={category} />,
        },
        createUserColumn<AssetVersionRow>({
          id: 'uploadedBy',
          header: intl.formatMessage(messages.versionUploadedBy),
          size: 130,
          user: (row) => row.uploadedByUser,
        }),
        createDateColumn<AssetVersionRow>({
          id: 'uploadedAt',
          header: intl.formatMessage(messages.versionUploaded),
          accessorFn: (row) => row.uploadedAt,
          size: 100,
        }),
        createActionsColumn<AssetVersionRow>((row) => {
          const { downloadUrl, originalFilename } = row
          return [
            ...(downloadUrl
              ? [
                  {
                    id: 'download',
                    label: intl.formatMessage(messages.versionDownload),
                    icon: DOWNLOAD_ICON,
                    onSelect: () => saveUrl(downloadUrl, originalFilename),
                  },
                ]
              : []),
            ...(onRestore && row.replacedAt
              ? [restoreRowAction(intl, () => onRestore(row))]
              : []),
          ]
        }),
      ]),
    [intl, category, onRestore],
  )
}

function useRestoreVersion() {
  const client = useApolloClient()
  const reportFailure = useFailureToast(messages.versionRestoreFailed)
  const restore = useCallback(
    async (row: AssetVersionRow) => {
      await client
        .mutate({
          mutation: RestoreAssetVersionMutation,
          variables: { versionId: row.rowId },
        })
        .catch(reportFailure)
    },
    [client, reportFailure],
  )
  return useConfirmAction(RESTORE_COPY, restore, (row) => ({
    name: row.originalFilename,
  }))
}

interface AssetVersionsProps {
  assetId: string
  /** Picks the icon of versions without a thumbnail. */
  category: AssetCategory
  /** Lists and downloads only (missing `asset_write` permission). */
  readOnly?: boolean
}

/** The files an asset has had, newest first; an earlier one can be downloaded or made the current file again. */
export function AssetVersions({
  assetId,
  category,
  readOnly = false,
}: AssetVersionsProps) {
  const intl = useIntl()
  const listQuery = useQuery(AssetVersionsQuery, {
    variables: { id: assetId },
    fetchPolicy: 'cache-and-network',
  })
  const { data, loading } = listQuery
  const refresh = useQueryRefresh(listQuery, data !== undefined)
  const nodes = useFragment(
    AssetVersionRowFragment,
    useCompactNodes(data?.assets?.nodes.at(0)?.versions.nodes),
  )
  const versions = useMemo(
    () => nodes.toSorted((a, b) => b.version - a.version),
    [nodes],
  )
  const { request, dialog } = useRestoreVersion()
  const columns = useVersionColumns(category, readOnly ? undefined : request)
  const count = useDataGridCount(messages.versionCount)

  return (
    <>
      <DataGrid.Root<AssetVersionRow>
        aria-label={intl.formatMessage(messages.tabVersions)}
        fill
        columns={columns}
        data={versions}
        getRowId={getRowId}
        fluidColumnId="file"
        enableSorting={false}
        estimateRowSize={56}
        isLoading={loading && data === undefined}
        {...refresh}
        skeletonRows={2}
        count={count}
        emptyState={intl.formatMessage(messages.versionsEmpty)}
      />
      <Dialog.Confirm {...dialog} />
    </>
  )
}
