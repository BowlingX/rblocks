import { useState } from 'react'

import { ApolloClient, HttpLink } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { delay, http, HttpResponse } from 'msw'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import * as z from 'zod'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import preview from '#.storybook/preview'
import {
  WorkspaceConfigProvider,
  type WorkspaceConfigValue,
} from '#app/workspace-config.jsx'
import { createCmsCache } from '#cms/apollo'
import {
  mockAssetWatermarkConfigQueryBlocks,
  mockReloadAssetGalleryAssetQueryBlocks,
  mockRenameAssetNodeMutationBlocks,
  mockUpdateAssetMetadataMutationBlocks,
} from '#cms/static/__mocks__/msw.js'
import { anchor } from '#fields/asset/anchor.js'
import { makeFragmentData } from '#gql'
import { createCustomField, field } from '#schema'
import { Button } from '#ui/button'
import { expectFooterPinned } from '#ui/form/form-pane/form-pane.story-fixtures.js'
import { Input } from '#ui/form/input'
import {
  type CustomControlProps,
  defineCustomControls,
} from '#ui/form/json-form'
import { Toast, Toaster } from '#ui/toast'

import { SAMPLE_THUMBHASH } from '../__fixtures__/gallery-story-mocks.js'
import { AssetGalleryAssetFragment } from '../operations.js'
import { AssetEditDialog } from './asset-edit-dialog.js'

const PREVIEW_URL = '/previews/sunset.jpg'
const WATERMARKED_PREVIEW_URL = '/previews/sunset-watermarked.jpg'

const baseAsset = {
  __typename: 'ImageAsset' as const,
  rowId: 'asset-1',
  state: 'ready' as const,
  classificationStatus: 'completed' as const,
  revision: 1,
  category: 'image' as const,
  contentType: 'image/jpeg',
  originalFilename: 'sunset.jpg',
  sizeBytes: String(2 * 1024 * 1024),
  altText: null,
  tags: ['sunset'],
  customMetadata: { credit: 'Jane' },
  caption: null,
  watermark: false,
  watermarkPosition: null,
  exif: {
    camera: 'FUJIFILM X-T5',
    lens: 'XF23mmF1.4 R',
    aperture: 'f/1.4',
    exposure: '1/250 s',
    iso: '320',
    focalLength: '23 mm',
    capturedAt: '2026-05-04T10:30:00',
  },
  createdAt: '2026-06-01T10:00:00Z',
  updatedAt: '2026-06-02T10:00:00Z',
  thumbnailUrl: null,
  previewUrl: PREVIEW_URL,
  downloadUrl: '/downloads/sunset.jpg',
  width: 1600,
  height: 900,
  thumbhash: SAMPLE_THUMBHASH,
}

const item: AssetGalleryItemFragment = {
  __typename: 'AssetNode',
  rowId: 'node-1',
  parentId: null,
  slug: 'sunset-jpg',
  name: 'sunset.jpg',
  orderIndex: 'a0',
  asset: makeFragmentData(
    baseAsset,
    AssetGalleryAssetFragment,
  ) as AssetGalleryItemFragment['asset'],
}

const updateSpy = fn()
const renameSpy = fn()
const watermarkConfigSpy = fn()

const TAKEN_NAME = 'Taken'
const RENAME_ERROR = 'permission denied for asset_write'

const renameHandler = mockRenameAssetNodeMutationBlocks(({ variables }) => {
  renameSpy(variables)
  if (variables.name === TAKEN_NAME) {
    return HttpResponse.json({ errors: [{ message: RENAME_ERROR }] })
  }
  return HttpResponse.json({
    data: {
      renameAssetNodeName: {
        __typename: 'RenameAssetNodeNamePayload' as const,
        result: {
          __typename: 'AssetNode' as const,
          rowId: 'node-1',
          parentId: null,
          slug: 'sunset-jpg',
          slugPath: 'sunset-jpg',
          orderIndex: 'a0',
          sortPath: 'a0',
          name: variables.name,
          nodeType: 'asset',
          assetId: 'asset-1',
        },
      },
    },
  })
})

function orNull<T>(value: T | null | undefined) {
  return value ?? null
}

function watermarkConfigHandler(enabled: boolean) {
  return mockAssetWatermarkConfigQueryBlocks(() => {
    watermarkConfigSpy()
    return HttpResponse.json({
      data: {
        assetWatermarkConfig: {
          __typename: 'AssetWatermarkConfig' as const,
          enabled,
          position: 'se' as const,
          positions: ['nw', 'ne', 'se', 'sw'] as const,
        },
      },
    })
  })
}

const handlers = [
  http.get(PREVIEW_URL, () => delay('infinite')),
  http.get(WATERMARKED_PREVIEW_URL, () => delay('infinite')),
  renameHandler,
  watermarkConfigHandler(true),
  mockUpdateAssetMetadataMutationBlocks(({ variables }) => {
    updateSpy(variables)
    const watermark = variables.watermark === true
    return HttpResponse.json({
      data: {
        updateAssetMetadata: {
          __typename: 'UpdateAssetMetadataPayload' as const,
          result: {
            ...baseAsset,
            altText: orNull(variables.altText),
            tags: [variables.tags ?? []].flat(),
            customMetadata: variables.customMetadata,
            caption: orNull(variables.caption),
            watermark,
            watermarkPosition: orNull(variables.watermarkPosition),
            previewUrl: watermark ? WATERMARKED_PREVIEW_URL : PREVIEW_URL,
          },
        },
      },
    })
  }),
]

const storyClient = new ApolloClient({
  link: new HttpLink({ uri: '/api/graphql' }),
  cache: createCmsCache(),
})

const workspaceConfig: WorkspaceConfigValue = {
  schemaRegistry: {},
  componentRegistry: {},
}

function DialogHost({ readOnly }: { readOnly?: boolean }) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open edit dialog</Button>
      <AssetEditDialog
        item={item}
        open={open}
        onOpenChange={setOpen}
        readOnly={readOnly}
      />
    </>
  )
}

/**
 * Tabbed editing for a single asset against mocked `renameAssetNodeName` and
 * `updateAssetMetadata` resolvers: the asset tab (preview over its thumbhash,
 * facts + exif) and the settings tab (one form with the required name, built-in
 * alt text/tags plus workspace-provided custom schema fields, actions pinned to
 * the bottom).
 */
const meta = preview.meta({
  title: 'CMS/Assets/AssetEditDialog',
  component: AssetEditDialog,
  parameters: {
    layout: 'centered',
  },
  async beforeEach({ msw }) {
    watermarkConfigSpy.mockClear()
    msw.use(...handlers)
    await storyClient.clearStore()
  },
  decorators: [
    (Story) => (
      <ApolloProvider client={storyClient}>
        <WorkspaceConfigProvider value={workspaceConfig}>
          <Toast.Provider>
            <Story />
            <Toaster />
          </Toast.Provider>
        </WorkspaceConfigProvider>
      </ApolloProvider>
    ),
  ],
})

type Body = ReturnType<typeof within>

async function awaitSaved(body: Body, save: HTMLElement) {
  await waitFor(() => {
    expect(save).toBeDisabled()
    expect(body.getByRole('textbox', { name: 'Name' })).not.toHaveAttribute(
      'readonly',
    )
  })
}

async function awaitDialog(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body)
  await waitFor(
    () =>
      expect(body.getByRole('tab', { name: 'Settings' })).toBeInTheDocument(),
    { timeout: 10000 },
  )
  return body
}

async function openTab(body: Body, name: string) {
  await userEvent.click(body.getByRole('tab', { name }))
}

async function awaitForm(canvasElement: HTMLElement) {
  const body = await awaitDialog(canvasElement)
  await openTab(body, 'Settings')
  await waitFor(
    () =>
      expect(
        body.getByRole('textbox', { name: 'Alternative text' }),
      ).toBeInTheDocument(),
    { timeout: 10000 },
  )
  return body
}

/**
 * The asset tab shows the preview sized from the asset dimensions over its
 * thumbhash while the image is still pending, the download button, facts and
 * exif; the settings tab holds the seeded metadata form.
 */
export const Default = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    const body = await awaitDialog(canvasElement)

    const previewImage = canvasElement.ownerDocument.querySelector<HTMLElement>(
      `img[src="${PREVIEW_URL}"]`,
    )
    await expect(previewImage?.style.getPropertyValue('--preview-ratio')).toBe(
      String(1600 / 900),
    )
    await expect(previewImage?.style.backgroundImage).toContain(
      'data:image/png',
    )

    await expect(
      body.getByRole('button', { name: 'Download original' }),
    ).toHaveAttribute('href', '/downloads/sunset.jpg?original=1')

    await expect(body.getByText('sunset.jpg')).toBeInTheDocument()
    await expect(body.getByText('1600 × 900')).toBeInTheDocument()
    await expect(body.getByText('image/jpeg')).toBeInTheDocument()
    await expect(body.getByText('FUJIFILM X-T5')).toBeInTheDocument()
    await expect(body.getByText('f/1.4')).toBeInTheDocument()

    await openTab(body, 'Settings')
    await waitFor(() =>
      expect(
        body.getByRole('textbox', { name: 'Alternative text' }),
      ).toBeInTheDocument(),
    )
    const save = body.getByRole('button', { name: 'Save' })
    await expect(save).toBeDisabled()
    await expectFooterPinned(save)
  },
})

/**
 * Editing the alt text and committing a tag chip submits the split variables:
 * built-in fields at the top level, unknown seeded keys inside
 * `customMetadata`.
 */
export const EditAndSave = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    updateSpy.mockClear()
    renameSpy.mockClear()
    const body = await awaitForm(canvasElement)

    const altInput = body.getByRole('textbox', { name: 'Alternative text' })
    await userEvent.type(altInput, 'Golden hour over the bay')

    const tagInput = body.getByRole('combobox', { name: 'Tags' })
    await userEvent.type(tagInput, 'hero')
    const addTag = await body.findByRole('option', { name: 'Add "hero"' })
    await userEvent.click(addTag)
    await waitFor(() =>
      expect(body.getAllByRole('button', { name: 'Remove' })).toHaveLength(2),
    )

    const save = body.getByRole('button', { name: 'Save' })
    await expect(save).toBeEnabled()
    await userEvent.click(save)

    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith({
        assetId: 'asset-1',
        revision: 1,
        altText: 'Golden hour over the bay',
        caption: null,
        watermark: false,
        watermarkPosition: null,
        tags: ['sunset', 'hero'],
        customMetadata: { credit: 'Jane' },
      }),
    )
    await awaitSaved(body, save)
    await expect(renameSpy).not.toHaveBeenCalled()
  },
})

function CreditControl({
  value,
  onChange,
  onFocus,
  onBlur,
  id,
  disabled,
  readOnly,
}: CustomControlProps<string>) {
  return (
    <Input
      id={id}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
      onFocus={onFocus}
      onBlur={onBlur}
      disabled={disabled}
      readOnly={readOnly}
    />
  )
}

const creditControls = defineCustomControls({ creditInput: CreditControl })
const creditCustomField = createCustomField<typeof creditControls>()

const customSchemaConfig: WorkspaceConfigValue = {
  schemaRegistry: {},
  componentRegistry: {},
  assetMetadataSchema: z.object({
    credit: creditCustomField(field.string({ label: 'Credit' }), {
      control: { name: 'creditInput' },
    }).optional(),
  }),
  customControls: creditControls,
}

/**
 * A workspace-provided schema adds a `credit` field bound to a custom
 * control; the field seeds from `customMetadata` and round-trips edits back
 * into it on save.
 */
export const CustomSchema = meta.story({
  render: () => <DialogHost />,
  decorators: [
    (Story) => (
      <WorkspaceConfigProvider value={customSchemaConfig}>
        <Story />
      </WorkspaceConfigProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    updateSpy.mockClear()
    const body = await awaitForm(canvasElement)

    const creditInput = body.getByRole('textbox', { name: 'Credit' })
    await expect(creditInput).toHaveValue('Jane')

    await userEvent.clear(creditInput)
    await userEvent.type(creditInput, 'Ansel Adams')

    await userEvent.click(body.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith({
        assetId: 'asset-1',
        revision: 1,
        altText: null,
        caption: null,
        watermark: false,
        watermarkPosition: null,
        tags: ['sunset'],
        customMetadata: { credit: 'Ansel Adams' },
      }),
    )
  },
})

const nestedSchemaConfig: WorkspaceConfigValue = {
  schemaRegistry: {},
  componentRegistry: {},
  assetMetadataSchema: field.object({
    badge: field
      .discriminatedUnion(
        'show',
        [
          field.object({
            show: z.literal(true),
            position: anchor({ label: 'Badge position' }),
          }),
          z.object({ show: z.literal(false) }),
        ],
        { label: 'Badge', discriminatorLabel: 'Show badge' },
      )
      .optional(),
  }),
}

const defaultedSchemaConfig: WorkspaceConfigValue = {
  schemaRegistry: {},
  componentRegistry: {},
  assetMetadataSchema: z.object({
    licensed: field.boolean({ label: 'Licensed' }),
  }),
}

/** A custom field the stored metadata lacks shows its default without counting as a change. */
export const DefaultedCustomField = meta.story({
  render: () => <DialogHost />,
  decorators: [
    (Story) => (
      <WorkspaceConfigProvider value={defaultedSchemaConfig}>
        <Story />
      </WorkspaceConfigProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const body = await awaitForm(canvasElement)
    const licensed = await body.findByRole('switch', { name: 'Licensed' })
    const save = body.getByRole('button', { name: 'Save' })
    await userEvent.click(licensed)
    await waitFor(() => expect(save).toBeEnabled())
    await userEvent.click(licensed)
    await waitFor(() => expect(save).toBeDisabled())
  },
})

/** Custom fields live in the Metadata group; a nested union opens in its own editor and reveals the position only once the switch is on. */
export const NestedUnionSchema = meta.story({
  render: () => <DialogHost />,
  decorators: [
    (Story) => (
      <WorkspaceConfigProvider value={nestedSchemaConfig}>
        <Story />
      </WorkspaceConfigProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    updateSpy.mockClear()
    const body = await awaitForm(canvasElement)

    await expect(body.queryByText('Badge position')).not.toBeInTheDocument()
    await userEvent.click(body.getByText('(empty)'))
    await userEvent.click(
      await body.findByRole('switch', { name: 'Show badge' }),
    )
    await userEvent.click(
      await body.findByRole('radio', { name: 'Bottom right' }),
    )
    await userEvent.click(body.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          customMetadata: {
            credit: 'Jane',
            badge: { show: true, position: 'se' },
          },
        }),
      ),
    )
  },
})

/** Until the watermark config has answered, the settings tab shows a skeleton and no half-built form. */
export const ConfigLoading = meta.story({
  render: () => <DialogHost />,
  async beforeEach({ msw }) {
    msw.use(mockAssetWatermarkConfigQueryBlocks(() => delay('infinite')))
  },
  play: async ({ canvasElement }) => {
    const body = await awaitDialog(canvasElement)
    await openTab(body, 'Settings')

    await expect(await body.findByLabelText('Loading form')).toBeVisible()
    await expect(
      body.queryByRole('textbox', { name: 'Alternative text' }),
    ).not.toBeInTheDocument()
    await expect(body.getByRole('button', { name: 'Save' })).toBeDisabled()
  },
})

/** With watermarks switched off on the server the group is absent and a save keeps the asset's stored setting. */
export const WatermarkDisabled = meta.story({
  render: () => <DialogHost />,
  async beforeEach({ msw }) {
    msw.use(watermarkConfigHandler(false))
  },
  play: async ({ canvasElement }) => {
    const body = await awaitForm(canvasElement)
    await waitFor(() => expect(watermarkConfigSpy).toHaveBeenCalled())
    await expect(
      body.queryByRole('switch', { name: 'Show watermark' }),
    ).not.toBeInTheDocument()
  },
})

/** The watermark picker offers only the server's positions, and a save swaps the preview for the returned rendition. */
export const Watermark = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    updateSpy.mockClear()
    const body = await awaitForm(canvasElement)

    await expect(body.queryByRole('radiogroup')).not.toBeInTheDocument()
    await userEvent.click(
      await body.findByRole('switch', { name: 'Show watermark' }),
    )
    await expect(await body.findByRole('radio', { name: 'Top' })).toBeDisabled()
    await expect(
      body.getByRole('radio', { name: 'Bottom right' }),
    ).toHaveAttribute('data-inherited')

    await userEvent.click(body.getByRole('radio', { name: 'Top left' }))
    await userEvent.click(body.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ watermark: true, watermarkPosition: 'nw' }),
      ),
    )

    await openTab(body, 'Asset')
    await waitFor(() =>
      expect(
        canvasElement.ownerDocument.querySelector(
          `img[src="${WATERMARKED_PREVIEW_URL}"]`,
        ),
      ).toBeInTheDocument(),
    )
  },
})

async function awaitSaveForm(canvasElement: HTMLElement) {
  updateSpy.mockClear()
  renameSpy.mockClear()
  const body = await awaitForm(canvasElement)
  return { body, save: body.getByRole('button', { name: 'Save' }) }
}

async function typeName(body: Body, name: string) {
  const nameInput = body.getByRole('textbox', { name: 'Name' })
  await userEvent.clear(nameInput)
  if (name) await userEvent.type(nameInput, name)
  await userEvent.tab()
  return nameInput
}

/**
 * The name is a field of the form: nothing is renamed before Save, a save of
 * the name alone calls only `renameAssetNodeName` with the trimmed value, and
 * Reset returns to the last saved name.
 */
export const RenameOnSave = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    const { body, save } = await awaitSaveForm(canvasElement)
    const reset = body.getByRole('button', { name: 'Reset' })

    await expect(body.getByRole('textbox', { name: 'Name' })).toHaveValue(
      'sunset.jpg',
    )
    await typeName(body, 'Draft')
    await expect(renameSpy).not.toHaveBeenCalled()
    await userEvent.click(reset)
    await waitFor(() =>
      expect(body.getByRole('textbox', { name: 'Name' })).toHaveValue(
        'sunset.jpg',
      ),
    )

    await typeName(body, ' Sunset over the bay ')
    await expect(renameSpy).not.toHaveBeenCalled()
    await userEvent.click(save)
    await awaitSaved(body, save)
    await expect(renameSpy).toHaveBeenCalledOnce()
    await expect(renameSpy).toHaveBeenCalledWith({
      rowId: 'node-1',
      name: 'Sunset over the bay',
    })
    await expect(updateSpy).not.toHaveBeenCalled()

    await typeName(body, 'Another draft')
    await userEvent.click(reset)
    await waitFor(() =>
      expect(body.getByRole('textbox', { name: 'Name' })).toHaveValue(
        'Sunset over the bay',
      ),
    )
    await expect(renameSpy).toHaveBeenCalledOnce()
  },
})

async function expectNameRejected(body: Body, name: string) {
  const nameInput = await typeName(body, name)
  await userEvent.click(body.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(nameInput).toHaveFocus())
  await expect(nameInput).toHaveAttribute('aria-invalid', 'true')
  await userEvent.hover(body.getByRole('button', { name: 'Error message' }))
  await expect(await body.findByText('Enter a name')).toBeInTheDocument()
}

/** An empty or whitespace-only name blocks the save and focuses the field with its error. */
export const NameRequired = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    const { body } = await awaitSaveForm(canvasElement)

    await expectNameRejected(body, '')
    await expectNameRejected(body, '   ')
    await expect(renameSpy).not.toHaveBeenCalled()
    await expect(updateSpy).not.toHaveBeenCalled()
  },
})

/**
 * A rejected rename lands on the name field while the metadata of the same
 * save is stored; the next save retries the name alone.
 */
export const RenameFailure = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    const { body, save } = await awaitSaveForm(canvasElement)

    await userEvent.type(
      body.getByRole('textbox', { name: 'Alternative text' }),
      'Golden hour',
    )
    const nameInput = await typeName(body, TAKEN_NAME)
    await userEvent.click(save)

    await body.findByText(RENAME_ERROR)
    await waitFor(() => expect(nameInput).toHaveFocus())
    await expect(nameInput).toHaveAttribute('aria-invalid', 'true')
    await expect(body.queryByRole('alert')).not.toBeInTheDocument()
    await expect(save).toBeEnabled()
    await expect(updateSpy).toHaveBeenCalledOnce()

    await typeName(body, 'Free')
    await waitFor(() =>
      expect(body.queryByText(RENAME_ERROR)).not.toBeInTheDocument(),
    )
    await userEvent.click(save)
    await awaitSaved(body, save)
    await expect(renameSpy).toHaveBeenLastCalledWith({
      rowId: 'node-1',
      name: 'Free',
    })
    await expect(updateSpy).toHaveBeenCalledOnce()
  },
})

/** A save the server rejects is reported above the dialog; the edits stay. */
export const SaveFailure = meta.story({
  render: () => <DialogHost />,
  async beforeEach({ msw }) {
    msw.use(
      mockUpdateAssetMetadataMutationBlocks(() =>
        HttpResponse.json({ errors: [{ message: 'Storage is unavailable.' }] }),
      ),
    )
  },
  play: async ({ canvasElement }) => {
    const { body, save } = await awaitSaveForm(canvasElement)

    await userEvent.type(
      body.getByRole('textbox', { name: 'Alternative text' }),
      'Golden hour',
    )
    await userEvent.click(save)

    await body.findByText('Saving the asset metadata failed.')
    await expect(save).toBeEnabled()
  },
})

/** A save that lost to someone else's change offers a reload, which re-seeds the form from the stored asset. */
export const ConflictReload = meta.story({
  render: () => <DialogHost />,
  async beforeEach({ msw }) {
    msw.use(
      mockUpdateAssetMetadataMutationBlocks(() =>
        HttpResponse.json({
          errors: [
            {
              message: 'This asset changed since you opened it.',
              extensions: { code: 'ASSET_CONFLICT' },
            },
          ],
        }),
      ),
      mockReloadAssetGalleryAssetQueryBlocks(() =>
        HttpResponse.json({
          data: {
            assets: {
              __typename: 'AssetConnection' as const,
              nodes: [{ ...baseAsset, altText: 'Their alt', revision: 2 }],
            },
          },
        }),
      ),
    )
  },
  play: async ({ canvasElement }) => {
    const { body, save } = await awaitSaveForm(canvasElement)

    await userEvent.type(
      body.getByRole('textbox', { name: 'Alternative text' }),
      'My alt',
    )
    await userEvent.click(save)
    await userEvent.click(await body.findByRole('button', { name: 'Reload' }))

    await waitFor(() =>
      expect(
        body.getByRole('textbox', { name: 'Alternative text' }),
      ).toHaveValue('Their alt'),
    )
    await expect(body.getByRole('button', { name: 'Save' })).toBeDisabled()
  },
})
