import { access, type Step } from 'postgraphile/grafast'
import { extendSchema } from 'postgraphile/utils'

import { assetsTypeDefs } from './assets.typedefs.js'
import { uploadMutationPlans, uploadQueryPlans } from './upload-plans.js'

export const AssetsPlugin = extendSchema((build) => {
  const assetResource = build.input.pgRegistry.pgResources['asset']
  if (!assetResource) throw new Error('pgResource missing for asset')
  const executor = assetResource.executor

  const assetPayload = {
    plans: {
      asset: ($result: Step<{ assetId: string | null }>) =>
        assetResource.get({ id: access($result, 'assetId') }),
    },
  }

  return {
    typeDefs: assetsTypeDefs,
    objects: {
      Query: { plans: uploadQueryPlans(executor) },
      Mutation: { plans: uploadMutationPlans(executor) },
      CreateAssetUploadPayload: assetPayload,
      CreateAssetMultipartUploadPayload: assetPayload,
      CompleteAssetMultipartUploadPayload: assetPayload,
      AbortAssetUploadPayload: assetPayload,
      FinalizeAssetUploadPayload: assetPayload,
      RetryAssetProcessingPayload: assetPayload,
    },
  }
}, 'AssetsPlugin')
