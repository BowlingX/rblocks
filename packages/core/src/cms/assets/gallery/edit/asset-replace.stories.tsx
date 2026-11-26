import { http, HttpResponse } from 'msw/http'
import { delay } from 'msw/utils/delay'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { openSubscriptions } from '#cms/apollo/apollo.story-fixtures.js'
import { SocketReconnectedContext } from '#cms/apollo/socket-reconnected.js'
import {
  AssetEditDialogHost,
  type DialogBody,
  PREVIEW_URL,
  awaitAssetDialog,
  baseAsset,
  openTab,
} from '#cms/assets/gallery/__fixtures__/asset-edit-story-fixtures.jsx'
import { uploadConfigHandler } from '#cms/assets/gallery/__fixtures__/gallery-story-mocks.js'
import { GalleryStoryProviders } from '#cms/assets/gallery/__fixtures__/gallery-story-providers.jsx'
import {
  type AssetChangedSubscription,
  mockAbortAssetUploadMutationBlocks,
  mockAssetChangedSubscriptionBlocks,
  mockAssetPendingReplacementQueryBlocks,
  mockAssetReplacementUploadQueryBlocks,
  mockAssetVersionsQueryBlocks,
  mockCreateAssetReplacementUploadMutationBlocks,
  mockFinalizeAssetUploadMutationBlocks,
  mockReloadAssetGalleryAssetQueryBlocks,
  mockRestoreAssetVersionMutationBlocks,
} from '#cms/static/__mocks__/msw.js'

import { AssetEditDialog } from './asset-edit-dialog.js'

const UPLOAD_ID = 'upload-1'
const REPLACED_NAME = 'dawn.jpg'
const EARLIER_NAME = 'sunrise.jpg'

const createSpy = fn()
const abortSpy = fn()
const restoreSpy = fn()
const assetChanges = openSubscriptions<AssetChangedSubscription>()

const reconnectListeners = new Set<() => void>()
const onSocketReconnect = (listener: () => void) => {
  reconnectListeners.add(listener)
  return () => {
    reconnectListeners.delete(listener)
  }
}
function reconnectSocket() {
  for (const listener of reconnectListeners) listener()
}

let pendingElsewhere = false
let startsElsewhereFirst = false
let promoted = false
let currentVersion = 2
let versionCount = 2

const uploadRow = (state: 'pending' | 'uploaded' | 'expired' | 'failed') => ({
  __typename: 'ImageAsset' as const,
  rowId: UPLOAD_ID,
  state,
  contentType: 'image/jpeg',
  originalFilename: REPLACED_NAME,
})

const assetList = <T,>(node: T) => ({
  __typename: 'AssetConnection' as const,
  nodes: [node],
})

function versionRow(version: number, originalFilename: string) {
  return {
    __typename: 'AssetVersion' as const,
    rowId: `version-${version}`,
    version,
    originalFilename,
    uploadedAt: `2026-06-0${version}T10:00:00Z`,
    replacedAt: version === currentVersion ? null : '2026-06-03T10:00:00Z',
    thumbnailUrl: null,
    downloadUrl: `/downloads/version-${version}`,
    uploadedByUser: {
      __typename: 'UserProfile' as const,
      name: 'Ada Lovelace',
      image: null,
      kind: 'user' as const,
    },
  }
}

const VERSION_NAMES = [EARLIER_NAME, baseAsset.originalFilename, REPLACED_NAME]

function versionList() {
  return {
    __typename: 'AssetVersionConnection' as const,
    nodes: VERSION_NAMES.slice(0, versionCount).map((name, index) =>
      versionRow(index + 1, name),
    ),
  }
}

const handlers = [
  http.get(PREVIEW_URL, () => delay('infinite')),
  http.put('/mock-upload/*', () =>
    HttpResponse.text('', { status: 200, headers: { ETag: '"etag-dawn"' } }),
  ),
  mockAssetChangedSubscriptionBlocks(assetChanges.resolver),
  uploadConfigHandler(),
  mockAssetPendingReplacementQueryBlocks(() =>
    HttpResponse.json({
      data: {
        assets: assetList({
          __typename: 'ImageAsset' as const,
          rowId: baseAsset.rowId,
          replacementUpload: pendingElsewhere ? uploadRow('pending') : null,
        }),
      },
    }),
  ),
  mockAssetReplacementUploadQueryBlocks(() =>
    HttpResponse.json({
      data: {
        assets: {
          __typename: 'AssetConnection' as const,
          nodes: promoted
            ? []
            : [
                {
                  ...uploadRow('failed'),
                  errorReason: 'mime_mismatch' as const,
                },
              ],
        },
      },
    }),
  ),
  mockCreateAssetReplacementUploadMutationBlocks(({ variables }) => {
    createSpy(variables.input)
    if (startsElsewhereFirst) {
      pendingElsewhere = true
      return HttpResponse.json({
        errors: [
          {
            message: 'in flight',
            extensions: { code: 'ASSET_REPLACE_IN_FLIGHT' },
          },
        ],
      })
    }
    return HttpResponse.json({
      data: {
        createAssetReplacementUpload: {
          __typename: 'CreateAssetUploadPayload' as const,
          asset: uploadRow('pending'),
          method: 'PUT',
          url: new URL(`/mock-upload/${UPLOAD_ID}`, window.location.origin)
            .href,
          headers: { 'content-type': variables.input.contentType },
          expiresAt: '2026-01-01T00:00:00Z',
        },
      },
    })
  }),
  mockFinalizeAssetUploadMutationBlocks(() =>
    HttpResponse.json({
      data: {
        finalizeAssetUpload: {
          __typename: 'FinalizeAssetUploadPayload' as const,
          asset: uploadRow('uploaded'),
        },
      },
    }),
  ),
  mockAbortAssetUploadMutationBlocks(({ variables }) => {
    abortSpy(variables)
    pendingElsewhere = false
    return HttpResponse.json({
      data: {
        abortAssetUpload: {
          __typename: 'AbortAssetUploadPayload' as const,
          asset: uploadRow('expired'),
        },
      },
    })
  }),
  mockReloadAssetGalleryAssetQueryBlocks(() => {
    if (promoted) {
      versionCount = 3
      currentVersion = 3
    }
    return HttpResponse.json({
      data: {
        assets: assetList({
          ...baseAsset,
          originalFilename: promoted
            ? REPLACED_NAME
            : baseAsset.originalFilename,
          replacementUpload: pendingElsewhere ? uploadRow('pending') : null,
          versions: versionList(),
        }),
      },
    })
  }),
  mockAssetVersionsQueryBlocks(() =>
    HttpResponse.json({
      data: {
        assets: assetList({
          __typename: 'ImageAsset' as const,
          rowId: baseAsset.rowId,
          versions: versionList(),
        }),
      },
    }),
  ),
  mockRestoreAssetVersionMutationBlocks(({ variables }) => {
    restoreSpy(variables)
    currentVersion = 1
    return HttpResponse.json({
      data: {
        restoreAssetVersion: {
          __typename: 'RestoreAssetVersionPayload' as const,
          result: {
            ...baseAsset,
            originalFilename: EARLIER_NAME,
            versions: versionList(),
          },
        },
      },
    })
  }),
]

/** Replacing the file of an asset and its version list, against mocked upload and version resolvers. */
const meta = preview.meta({
  title: 'CMS/Assets/AssetReplace',
  component: AssetEditDialog,
  parameters: { layout: 'centered' },
  async beforeEach({ msw }) {
    pendingElsewhere = false
    startsElsewhereFirst = false
    promoted = false
    currentVersion = 2
    versionCount = 2
    createSpy.mockClear()
    abortSpy.mockClear()
    restoreSpy.mockClear()
    msw.use(...handlers)
  },
  decorators: [
    (Story) => (
      <GalleryStoryProviders
        workspaceConfig={{ schemaRegistry: {}, componentRegistry: {} }}
      >
        <SocketReconnectedContext value={onSocketReconnect}>
          <Story />
        </SocketReconnectedContext>
      </GalleryStoryProviders>
    ),
  ],
})

async function chooseReplacement(canvasElement: HTMLElement) {
  const body = await awaitAssetDialog(canvasElement)
  await waitFor(() =>
    expect(body.getByRole('button', { name: 'Replace file' })).toBeEnabled(),
  )
  const input =
    canvasElement.ownerDocument.querySelector<HTMLInputElement>(
      'input[type="file"]',
    )
  await userEvent.upload(
    input!,
    new File(['jpg-bytes'], REPLACED_NAME, { type: 'image/jpeg' }),
  )
  return body
}

async function pickReplacement(canvasElement: HTMLElement) {
  const body = await chooseReplacement(canvasElement)
  await waitFor(() =>
    expect(body.getByText('Processing the new file')).toBeInTheDocument(),
  )
  return body
}

function publishUpload(
  event: string,
  asset: NonNullable<AssetChangedSubscription['assetChanged']>['asset'] = null,
) {
  promoted ||= event === 'delete'
  assetChanges.publish({
    data: {
      assetChanged: {
        __typename: 'AssetChangedPayload',
        event,
        id: UPLOAD_ID,
        asset,
      },
    },
  })
}

async function cancelRunningUpload(body: DialogBody) {
  await userEvent.click(await body.findByRole('button', { name: 'Cancel' }))
  await waitFor(() =>
    expect(abortSpy).toHaveBeenCalledWith({ assetId: UPLOAD_ID }),
  )
  await waitFor(() =>
    expect(body.getByRole('button', { name: 'Replace file' })).toBeEnabled(),
  )
}

async function openVersions(canvasElement: HTMLElement) {
  const body = await awaitAssetDialog(canvasElement)
  await openTab(body, 'Versions')
  await waitFor(() =>
    expect(
      body.getByRole('row', { name: /sunrise\.jpg/u }),
    ).toBeInTheDocument(),
  )
  return body
}

async function openRowActions(body: DialogBody, filename: RegExp) {
  await userEvent.click(
    within(body.getByRole('row', { name: filename })).getByRole('button', {
      name: 'Actions',
    }),
  )
  return within(await body.findByRole('menu'))
}

/** A picked file uploads and is processed; once its upload row is gone, the dialog shows the new file. */
export const ReplaceFile = meta.story({
  render: () => <AssetEditDialogHost />,
  play: async ({ canvasElement }) => {
    const body = await pickReplacement(canvasElement)
    await expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        assetId: baseAsset.rowId,
        filename: REPLACED_NAME,
      }),
    )
    await expect(
      body.getByRole('button', { name: 'Replace file' }),
    ).toBeDisabled()

    await waitFor(
      () => {
        publishUpload('delete')
        expect(body.getByText(REPLACED_NAME)).toBeInTheDocument()
      },
      { timeout: 5000 },
    )
    await waitFor(() =>
      expect(body.queryByText('Processing the new file')).toBeNull(),
    )
  },
})

/** A replacement keeps running while another tab is open, and the version list takes up the new file. */
export const ReplaceFromAnotherTab = meta.story({
  render: () => <AssetEditDialogHost />,
  play: async ({ canvasElement }) => {
    const body = await pickReplacement(canvasElement)
    await openTab(body, 'Versions')
    await waitFor(
      () => {
        publishUpload('delete')
        expect(
          body.getByRole('row', { name: /dawn\.jpg/u }),
        ).toBeInTheDocument()
      },
      { timeout: 5000 },
    )
  },
})

/** A file the server rejects shows why, and another file can be picked. */
export const ReplaceFails = meta.story({
  render: () => <AssetEditDialogHost />,
  play: async ({ canvasElement }) => {
    const body = await pickReplacement(canvasElement)
    await waitFor(
      () => {
        publishUpload('update', {
          __typename: 'ImageAsset',
          rowId: UPLOAD_ID,
          state: 'failed',
          errorReason: 'mime_mismatch',
          classificationStatus: 'pending',
          replacesAssetId: baseAsset.rowId,
        })
        expect(
          body.getByText('The file content does not match its file type.'),
        ).toBeInTheDocument()
      },
      { timeout: 5000 },
    )
    await expect(
      body.getByRole('button', { name: 'Replace file' }),
    ).toBeEnabled()
  },
})

/** A replacement applied while the socket was down shows the new file once the socket reconnects. */
export const ReplaceAppliedAfterReconnect = meta.story({
  render: () => <AssetEditDialogHost />,
  play: async ({ canvasElement }) => {
    const body = await pickReplacement(canvasElement)
    expect(body.queryByText(REPLACED_NAME)).toBeNull()

    promoted = true
    reconnectSocket()
    await waitFor(() =>
      expect(body.getByText(REPLACED_NAME)).toBeInTheDocument(),
    )
    await waitFor(() =>
      expect(body.queryByText('Processing the new file')).toBeNull(),
    )
  },
})

/** A replacement that failed while the socket was down shows why once the socket reconnects. */
export const ReplaceFailedAfterReconnect = meta.story({
  render: () => <AssetEditDialogHost />,
  play: async ({ canvasElement }) => {
    const body = await pickReplacement(canvasElement)

    reconnectSocket()
    await waitFor(() =>
      expect(
        body.getByText('The file content does not match its file type.'),
      ).toBeInTheDocument(),
    )
    await expect(
      body.getByRole('button', { name: 'Replace file' }),
    ).toBeEnabled()
  },
})

/** A file refused because another upload got there first shows that upload, which can be cancelled. */
export const ReplaceWhileUploadRuns = meta.story({
  async beforeEach() {
    startsElsewhereFirst = true
  },
  render: () => <AssetEditDialogHost />,
  play: async ({ canvasElement }) => {
    const body = await chooseReplacement(canvasElement)
    await waitFor(() =>
      expect(
        body.getByText(/A new file for this asset is still uploading/u),
      ).toBeInTheDocument(),
    )
    await cancelRunningUpload(body)
    expect(
      body.queryByText(/A new file for this asset is still uploading/u),
    ).toBeNull()
  },
})

/** An upload started in another session shows as running and can be cancelled. */
export const UploadElsewhere = meta.story({
  async beforeEach() {
    pendingElsewhere = true
  },
  render: () => <AssetEditDialogHost />,
  play: async ({ canvasElement }) => {
    const body = await awaitAssetDialog(canvasElement)
    await waitFor(() =>
      expect(body.getByText('Uploading the new file')).toBeInTheDocument(),
    )
    await cancelRunningUpload(body)
  },
})

/** The versions tab lists every file the asset has had and marks the current one. */
export const Versions = meta.story({
  render: () => <AssetEditDialogHost />,
  play: async ({ canvasElement }) => {
    const body = await openVersions(canvasElement)
    await expect(
      within(body.getByRole('row', { name: /sunset\.jpg/u })).getByText(
        'Current',
      ),
    ).toBeInTheDocument()
    await expect(body.getByText('2 versions')).toBeInTheDocument()

    const menu = await openRowActions(body, /sunset\.jpg/u)
    await expect(
      menu.getByRole('menuitem', { name: 'Download' }),
    ).toBeInTheDocument()
    await expect(menu.queryByRole('menuitem', { name: 'Restore' })).toBeNull()
  },
})

/** Restoring an earlier file asks first, then makes it the current one. */
export const RestoreVersion = meta.story({
  render: () => <AssetEditDialogHost />,
  play: async ({ canvasElement }) => {
    const body = await openVersions(canvasElement)
    const menu = await openRowActions(body, /sunrise\.jpg/u)
    await userEvent.click(menu.getByRole('menuitem', { name: 'Restore' }))

    const confirm = within(await body.findByRole('alertdialog'))
    await expect(
      confirm.getByText('Restore “sunrise.jpg”?'),
    ).toBeInTheDocument()
    await userEvent.click(confirm.getByRole('button', { name: 'Restore' }))

    await waitFor(() =>
      expect(restoreSpy).toHaveBeenCalledWith({ versionId: 'version-1' }),
    )
    await waitFor(() =>
      expect(
        within(body.getByRole('row', { name: /sunrise\.jpg/u })).getByText(
          'Current',
        ),
      ).toBeInTheDocument(),
    )
  },
})

/** Without `asset_write` the file cannot be replaced and versions only download. */
export const ReadOnly = meta.story({
  render: () => <AssetEditDialogHost readOnly />,
  play: async ({ canvasElement }) => {
    const body = await openVersions(canvasElement)
    const menu = await openRowActions(body, /sunrise\.jpg/u)
    await expect(menu.queryByRole('menuitem', { name: 'Restore' })).toBeNull()
    await userEvent.keyboard('{Escape}')

    await openTab(body, 'Asset')
    await expect(
      body.queryByRole('button', { name: 'Replace file' }),
    ).toBeNull()
  },
})
