import { pool } from '@rblocks/backend/pg/pool'
import { drainJobs } from '@rblocks/backend/worker/run'
import { splitExtension } from '@rblocks/core/cms/assets'
import { generateNKeysBetween } from 'fractional-indexing'

import type { Api } from '#api.js'
import type { SeedActor } from '#db.js'

import { graphql } from '#gql/gql.js'

import type { SampleFile } from './images.js'

import { putPresigned } from './put.js'

/** The first root key in the asset tree; the planned folders follow it. */
export const BRAND_LIBRARY_KEY = 'a0'

const AddAssetFolder = graphql(`
  mutation SeedAddAssetFolder(
    $slug: String!
    $name: String!
    $parentId: UUID
    $orderIndex: String!
  ) {
    addAssetNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pNodeType: folder
        pOrderIndex: $orderIndex
        pName: $name
      }
    ) {
      result {
        rowId
      }
    }
  }
`)

const CreateUpload = graphql(`
  mutation SeedCreateAssetUpload($input: CreateAssetUploadInput!) {
    createAssetUpload(input: $input) {
      asset {
        rowId
      }
      method
      url
      headers
    }
  }
`)

const FinalizeUpload = graphql(`
  mutation SeedFinalizeAssetUpload($assetId: UUID!) {
    finalizeAssetUpload(assetId: $assetId) {
      asset {
        rowId
      }
    }
  }
`)

export const DescribeAsset = graphql(`
  mutation SeedDescribeAsset($input: UpdateAssetMetadataInput!) {
    updateAssetMetadata(input: $input) {
      clientMutationId
    }
  }
`)

export async function addAssetFolder(
  api: Api,
  actor: SeedActor,
  folder: {
    slug: string
    name: string
    parentId: string | null
    orderIndex: string
  },
) {
  const { addAssetNode } = await api.as(actor)(AddAssetFolder, folder)
  return addAssetNode!.result!.rowId
}

async function upload(
  api: Api,
  actor: SeedActor,
  folderId: string,
  file: SampleFile,
  orderIndex: string,
) {
  const run = api.as(actor)
  const { createAssetUpload } = await run(CreateUpload, {
    input: {
      parentId: folderId,
      slug: splitExtension(file.filename)[0],
      name: file.name,
      filename: file.filename,
      contentType: file.contentType,
      sizeBytes: String(file.bytes.length),
      orderIndex,
    },
  })
  await putPresigned(createAssetUpload!, file.bytes)
  const assetId = createAssetUpload!.asset!.rowId
  await run(FinalizeUpload, { assetId })
  return assetId
}

async function assertReady(ids: readonly string[]) {
  const { rows } = await pool.query<{ id: string; state: string }>(
    `select id, state from app_public.asset
     where id = any($1::uuid[]) and state <> 'ready'`,
    [ids],
  )
  if (rows.length > 0) {
    throw new Error(`Asset processing failed: ${JSON.stringify(rows)}`)
  }
}

/** Uploads the originals through the upload API and the processAsset job; returns their ids. */
export async function uploadOriginals(
  api: Api,
  uploaders: readonly SeedActor[],
  files: readonly SampleFile[],
) {
  const folderId = await addAssetFolder(api, uploaders[0]!, {
    slug: 'brand-library',
    name: 'Brand library',
    parentId: null,
    orderIndex: BRAND_LIBRARY_KEY,
  })
  const keys = generateNKeysBetween(null, null, files.length)
  const ids: string[] = []
  for (const [index, file] of files.entries()) {
    ids.push(
      await upload(
        api,
        uploaders[index % uploaders.length]!,
        folderId,
        file,
        keys[index]!,
      ),
    )
  }
  await drainJobs(pool, ['processAsset'])
  await assertReady(ids)
  const run = api.as(uploaders[0]!)
  for (const [index, file] of files.entries()) {
    await run(DescribeAsset, {
      input: {
        pAssetId: ids[index]!,
        pAltText: file.alt || null,
        pTags: file.tags,
        pCustomMetadata: { copyright: 'Adonis Hotels' },
      },
    })
  }
  return ids
}
