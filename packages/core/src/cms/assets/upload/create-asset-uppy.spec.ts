import type { ApolloClient } from '@apollo/client'

import { CombinedGraphQLErrors } from '@apollo/client'
import { createIntl } from 'react-intl'
import { describe, expect, it, vi } from 'vitest'

import { createAssetUppy, type AssetUppy } from './create-asset-uppy.js'
import {
  AbortAssetUploadMutation,
  CreateAssetReplacementUploadMutation,
  CreateAssetUploadMutation,
  FinalizeAssetUploadMutation,
} from './operations.js'
import { assetUploadConfigFixture } from './upload-config-fixture.js'

const intl = createIntl({ locale: 'en', defaultLocale: 'en' })

interface CreateCall {
  slug: string
  orderIndex: string
  parentId: string | null
}

const FIXED_ANSWERS = new Map<unknown, unknown>([
  [AbortAssetUploadMutation, { data: { abortAssetUpload: { asset: null } } }],
  [
    CreateAssetReplacementUploadMutation,
    {
      data: {
        createAssetReplacementUpload: {
          asset: { rowId: 'upload-1' },
          url: 'https://storage.test/replacement-1',
          headers: {},
        },
      },
    },
  ],
])

interface Harness {
  uppy: AssetUppy
  mutate: ReturnType<typeof vi.fn>
  createCalls: () => CreateCall[]
}

function createHarness({
  failCreateWithSlugConflict = 0,
  failFinalize = false,
  getParentId,
  getSeedOrderIndex,
  replaces,
}: {
  failCreateWithSlugConflict?: number
  failFinalize?: boolean
  getParentId?: () => string | null
  getSeedOrderIndex?: () => string | null
  replaces?: string
} = {}): Harness {
  let conflictsLeft = failCreateWithSlugConflict
  const createInputs: CreateCall[] = []
  let assetCounter = 0

  const mutate = vi.fn(
    async ({
      mutation,
      variables,
    }: {
      mutation: unknown
      variables: Record<string, unknown>
    }) => {
      if (mutation === CreateAssetUploadMutation) {
        const input = variables['input'] as {
          slug: string
          orderIndex: string
          contentType: string
          filename: string
          parentId: string | null
        }
        if (conflictsLeft > 0) {
          conflictsLeft -= 1
          throw new CombinedGraphQLErrors({
            errors: [
              { message: 'conflict', extensions: { code: 'SLUG_CONFLICT' } },
            ],
          })
        }
        createInputs.push({
          slug: input.slug,
          orderIndex: input.orderIndex,
          parentId: input.parentId,
        })
        assetCounter += 1
        return {
          data: {
            createAssetUpload: {
              asset: {
                rowId: `asset-${assetCounter}`,
                state: 'pending',
                contentType: input.contentType,
                originalFilename: input.filename,
              },
              method: 'PUT',
              url: `https://storage.test/upload-${assetCounter}`,
              headers: { 'content-type': input.contentType },
              expiresAt: '2026-01-01T00:00:00Z',
            },
          },
        }
      }
      if (mutation === FinalizeAssetUploadMutation) {
        if (failFinalize) {
          throw new CombinedGraphQLErrors({
            errors: [
              {
                message: 'too large',
                extensions: { code: 'ASSET_TOO_LARGE' },
              },
            ],
          })
        }
        return { data: { finalizeAssetUpload: { asset: null } } }
      }
      return FIXED_ANSWERS.get(mutation) ?? { data: {} }
    },
  )

  const client = { mutate, query: vi.fn() } as unknown as ApolloClient
  const uppy = createAssetUppy({
    client,
    config: assetUploadConfigFixture,
    intl,
    autoProceed: false,
    getParentId,
    getSeedOrderIndex,
    replaces,
  })
  return { uppy, mutate, createCalls: () => createInputs }
}

interface AwsS3Options {
  getUploadParameters: (
    file: unknown,
    options: { signal?: AbortSignal },
  ) => Promise<{ url: string }>
}

function awsS3Options(uppy: AssetUppy): AwsS3Options {
  const plugin = uppy.getPlugin('AwsS3Multipart') as unknown as {
    opts: AwsS3Options
  }
  return plugin.opts
}

function addPng(uppy: AssetUppy, name: string): string {
  return uppy.addFile({
    name,
    type: 'image/png',
    data: new Blob(['x'], { type: 'image/png' }),
  })
}

async function flush() {
  await new Promise((resolve) => setTimeout(resolve, 0))
}

function abortedAssetIds(mutate: Harness['mutate']) {
  return mutate.mock.calls.flatMap(([args]) => {
    const { mutation, variables } = args as {
      mutation: unknown
      variables: { assetId?: string }
    }
    return mutation === AbortAssetUploadMutation ? [variables.assetId] : []
  })
}

const UPLOADED = { status: 200, body: {}, uploadURL: '' }

describe('createAssetUppy', () => {
  it('presigns via createAssetUpload and stores the asset id in file meta', async () => {
    const { uppy } = createHarness()
    const id = addPng(uppy, 'photo.png')
    const result = await awsS3Options(uppy).getUploadParameters(
      uppy.getFile(id),
      {},
    )
    expect(result.url).toContain('https://storage.test/upload-1')
    expect(uppy.getFile(id).meta.assetId).toBe('asset-1')
  })

  it('uploads a replacement through createAssetReplacementUpload, one file at a time', async () => {
    const { uppy, mutate } = createHarness({ replaces: 'asset-live' })
    const id = addPng(uppy, 'photo.png')
    const result = await awsS3Options(uppy).getUploadParameters(
      uppy.getFile(id),
      {},
    )
    expect(result.url).toBe('https://storage.test/replacement-1')
    expect(mutate).toHaveBeenCalledWith({
      mutation: CreateAssetReplacementUploadMutation,
      variables: {
        input: {
          assetId: 'asset-live',
          filename: 'photo.png',
          contentType: 'image/png',
          sizeBytes: '1',
        },
      },
    })
    expect(uppy.getFile(id).meta.assetId).toBe('upload-1')
    expect(() => addPng(uppy, 'second.png')).toThrow(/only upload 1 file/u)
  })

  it('abandons the pending asset of a failed attempt before retrying', async () => {
    const { uppy, mutate } = createHarness()
    const id = addPng(uppy, 'photo.png')
    const options = awsS3Options(uppy)
    await options.getUploadParameters(uppy.getFile(id), {})
    await options.getUploadParameters(uppy.getFile(id), {})

    expect(abortedAssetIds(mutate)).toEqual(['asset-1'])
    expect(uppy.getFile(id).meta.assetId).toBe('asset-2')
  })

  it('dedupes slugs within a batch and keeps orderIndex strictly increasing', async () => {
    const { uppy, createCalls } = createHarness()
    const first = addPng(uppy, 'photo.png')
    const second = addPng(uppy, 'photo.png')
    const options = awsS3Options(uppy)
    await options.getUploadParameters(uppy.getFile(first), {})
    await options.getUploadParameters(uppy.getFile(second), {})

    const calls = createCalls()
    expect(calls.map((call) => call.slug)).toEqual(['photo.png', 'photo-2.png'])
    expect(calls[1]!.orderIndex > calls[0]!.orderIndex).toBe(true)
  })

  it('appends after the seed order index read at upload time', async () => {
    let seed: string | null = 'a4'
    const { uppy, createCalls } = createHarness({
      getSeedOrderIndex: () => seed,
    })
    const first = addPng(uppy, 'one.png')
    const second = addPng(uppy, 'two.png')
    const options = awsS3Options(uppy)
    await options.getUploadParameters(uppy.getFile(first), {})
    seed = 'a1'
    await options.getUploadParameters(uppy.getFile(second), {})

    const calls = createCalls()
    expect(calls[0]!.orderIndex > 'a4').toBe(true)
    expect(calls[1]!.orderIndex > calls[0]!.orderIndex).toBe(true)
  })

  it('retries slug conflicts with a suffixed slug', async () => {
    const { uppy, createCalls, mutate } = createHarness({
      failCreateWithSlugConflict: 1,
    })
    const id = addPng(uppy, 'photo.png')
    await awsS3Options(uppy).getUploadParameters(uppy.getFile(id), {})

    expect(
      mutate.mock.calls.filter(
        ([args]) =>
          (args as { mutation: unknown }).mutation ===
          CreateAssetUploadMutation,
      ),
    ).toHaveLength(2)
    expect(createCalls()[0]!.slug).toBe('photo-2.png')
  })

  it('gives up on persistent slug conflicts', async () => {
    const { uppy } = createHarness({ failCreateWithSlugConflict: 99 })
    const id = addPng(uppy, 'photo.png')
    await expect(
      awsS3Options(uppy).getUploadParameters(uppy.getFile(id), {}),
    ).rejects.toThrow('conflict')
  })

  it('finalizes on upload success and marks failures on the file', async () => {
    const { uppy } = createHarness({ failFinalize: true })
    const id = addPng(uppy, 'photo.png')
    await awsS3Options(uppy).getUploadParameters(uppy.getFile(id), {})

    uppy.emit('upload-success', uppy.getFile(id), UPLOADED)
    await flush()

    const file = uppy.getFile(id)
    expect(file.error).toBeTruthy()
    expect(file.meta.serverErrorCode).toBe('ASSET_TOO_LARGE')
  })

  it('aborts an upload that failed to finalize once its file is removed', async () => {
    const { uppy, mutate } = createHarness({ failFinalize: true })
    const id = addPng(uppy, 'photo.png')
    await awsS3Options(uppy).getUploadParameters(uppy.getFile(id), {})
    uppy.emit('upload-success', uppy.getFile(id), UPLOADED)
    await flush()

    uppy.removeFile(id)
    await flush()

    expect(abortedAssetIds(mutate)).toEqual(['asset-1'])
  })

  it('aborts an upload that was registered after its file was removed', async () => {
    const { uppy, mutate } = createHarness()
    const id = addPng(uppy, 'photo.png')
    const registering = awsS3Options(uppy).getUploadParameters(
      uppy.getFile(id),
      {},
    )
    uppy.removeFile(id)

    await expect(registering).rejects.toThrow('cancelled')
    expect(abortedAssetIds(mutate)).toEqual(['asset-1'])
  })

  it('aborts a pending upload exactly once when the file is removed', async () => {
    const { uppy, mutate } = createHarness()
    const id = addPng(uppy, 'photo.png')
    await awsS3Options(uppy).getUploadParameters(uppy.getFile(id), {})

    uppy.removeFile(id)
    await flush()

    expect(abortedAssetIds(mutate)).toEqual(['asset-1'])
  })

  it('does not abort files whose upload already finalized', async () => {
    const { uppy, mutate } = createHarness()
    const id = addPng(uppy, 'photo.png')
    await awsS3Options(uppy).getUploadParameters(uppy.getFile(id), {})

    uppy.emit('upload-success', uppy.getFile(id), UPLOADED)
    await flush()
    uppy.removeFile(id)
    await flush()

    expect(abortedAssetIds(mutate)).toEqual([])
  })

  it('maps upload-phase server errors to their error code', async () => {
    const { uppy } = createHarness()
    const id = addPng(uppy, 'photo.png')
    uppy.emit(
      'upload-error',
      uppy.getFile(id),
      new CombinedGraphQLErrors({
        errors: [
          { message: 'limit', extensions: { code: 'ASSET_PENDING_LIMIT' } },
        ],
      }),
    )
    await flush()
    expect(uppy.getFile(id).meta.serverErrorCode).toBe('ASSET_PENDING_LIMIT')
  })

  it('falls back to the generic code for unrecognized upload errors', async () => {
    const { uppy } = createHarness()
    const id = addPng(uppy, 'photo.png')
    uppy.emit('upload-error', uppy.getFile(id), new Error('network down'))
    await flush()
    expect(uppy.getFile(id).meta.serverErrorCode).toBe('generic')
  })

  it('rejects forbidden file types with the localized message', () => {
    const { uppy } = createHarness()
    expect(() =>
      uppy.addFile({
        name: 'archive.zip',
        type: 'application/zip',
        data: new Blob(['x'], { type: 'application/zip' }),
      }),
    ).toThrow('This file type is not accepted.')
  })

  it('rejects files above their per-type size cap', () => {
    const { uppy } = createHarness()
    const restricted = vi.fn()
    uppy.on('restriction-failed', restricted)

    const oversized = new Blob(['x'], { type: 'image/png' })
    Object.defineProperty(oversized, 'size', { value: 51 * 1024 * 1024 })

    expect(() =>
      uppy.addFile({ name: 'huge.png', type: 'image/png', data: oversized }),
    ).toThrow(/exceeds the maximum size/u)
    expect(restricted).toHaveBeenCalled()
    expect(Object.keys(uppy.getState().files)).toHaveLength(0)
  })

  it('uploads to the root when no getParentId option is provided', async () => {
    const { uppy, createCalls } = createHarness()
    const id = addPng(uppy, 'photo.png')
    await awsS3Options(uppy).getUploadParameters(uppy.getFile(id), {})
    expect(createCalls()[0]!.parentId).toBeNull()
  })

  it('reads the target folder from getParentId at upload time', async () => {
    let folder: string | null = null
    const { uppy, createCalls } = createHarness({ getParentId: () => folder })
    const first = addPng(uppy, 'first.png')
    const second = addPng(uppy, 'second.png')
    const options = awsS3Options(uppy)

    folder = 'folder-1'
    await options.getUploadParameters(uppy.getFile(first), {})
    folder = 'folder-2'
    await options.getUploadParameters(uppy.getFile(second), {})

    expect(createCalls().map((call) => call.parentId)).toEqual([
      'folder-1',
      'folder-2',
    ])
  })
})
