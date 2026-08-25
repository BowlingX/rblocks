import { useState } from 'react'

import { ApolloClient, HttpLink } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { delay, graphql, http, HttpResponse } from 'msw'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { z } from 'zod'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import preview from '#.storybook/preview'
import {
  WorkspaceConfigProvider,
  type WorkspaceConfigValue,
} from '#app/workspace-config.jsx'
import { createCmsCache } from '#cms/apollo'
import { makeFragmentData } from '#gql'
import { createCustomField, field } from '#schema'
import { Button } from '#ui/button'
import { Input } from '#ui/form/input'
import {
  type CustomControlProps,
  defineCustomControls,
} from '#ui/form/json-form'
import { Toast, Toaster } from '#ui/toast'

import { mockUpdateAssetMetadataMutationBlocks } from '../../../static/__mocks__/msw.js'
import { SAMPLE_THUMBHASH } from '../__fixtures__/gallery-story-mocks.js'
import { AssetGalleryAssetFragment } from '../operations.js'
import { AssetEditDialog } from './asset-edit-dialog.js'

const PREVIEW_URL = '/previews/sunset.jpg'

const baseAsset = {
  __typename: 'ImageAsset' as const,
  rowId: 'asset-1',
  state: 'ready' as const,
  classificationStatus: 'completed' as const,
  category: 'image' as const,
  contentType: 'image/jpeg',
  originalFilename: 'sunset.jpg',
  sizeBytes: String(2 * 1024 * 1024),
  altText: null,
  tags: ['sunset'],
  customMetadata: { credit: 'Jane' },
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

const renameHandler = graphql
  .link('/api/graphql')
  .mutation('RenameAssetNode', ({ variables }) => {
    renameSpy(variables)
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
            name: variables['name'],
            nodeType: 'asset',
            assetId: 'asset-1',
          },
        },
      },
    })
  })

const handlers = [
  http.get(PREVIEW_URL, () => delay('infinite')),
  mockUpdateAssetMetadataMutationBlocks(({ variables }) => {
    updateSpy(variables)
    const tags = Array.isArray(variables.tags)
      ? variables.tags
      : variables.tags == null
        ? []
        : [variables.tags]
    return HttpResponse.json({
      data: {
        updateAssetMetadata: {
          __typename: 'UpdateAssetMetadataPayload' as const,
          result: {
            ...baseAsset,
            altText: variables.altText ?? null,
            tags,
            customMetadata: variables.customMetadata,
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
 * Tabbed editing for a single asset against a mocked `updateAssetMetadata`
 * resolver: the asset tab (preview over its thumbhash, facts + exif) and the
 * settings tab (name + metadata form, built-in alt text/tags plus
 * workspace-provided custom schema fields).
 */
const meta = preview.meta({
  title: 'CMS/Assets/AssetEditDialog',
  component: AssetEditDialog,
  parameters: {
    layout: 'centered',
  },
  beforeEach({ msw }) {
    msw.use(...handlers)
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
    ).toHaveAttribute('href', '/downloads/sunset.jpg')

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
    await expect(body.getByRole('button', { name: 'Save' })).toBeDisabled()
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
        altText: 'Golden hour over the bay',
        tags: ['sunset', 'hero'],
        customMetadata: { credit: 'Jane' },
      }),
    )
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
        altText: null,
        tags: ['sunset'],
        customMetadata: { credit: 'Ansel Adams' },
      }),
    )
  },
})

/**
 * The Settings tab exposes an editable node name. Committing a new value
 * (blur) fires `renameAssetNodeName` for the node, independently of the
 * metadata form.
 */
export const RenameAsset = meta.story({
  beforeEach({ msw }) {
    msw.use(renameHandler)
  },
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    renameSpy.mockClear()
    const body = await awaitDialog(canvasElement)

    await openTab(body, 'Settings')
    const nameInput = await body.findByRole('textbox', { name: 'Name' })
    await expect(nameInput).toHaveValue('sunset.jpg')

    await userEvent.clear(nameInput)
    await userEvent.type(nameInput, 'Sunset over the bay')
    await userEvent.tab()

    await waitFor(() =>
      expect(renameSpy).toHaveBeenCalledWith({
        rowId: 'node-1',
        name: 'Sunset over the bay',
      }),
    )
  },
})
