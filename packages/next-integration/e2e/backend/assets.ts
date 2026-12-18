import type { BackendContext } from './operations'

import { serviceToken } from './constants'
import { previewMode } from './content'
import { asArray, backendQuery } from './graphql'

const src =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="tan"/></svg>',
  )

export function assetsHandler(fixture: BackendContext) {
  return backendQuery(
    fixture,
    'AssetDelivery',
    (_, authorization) => authorization !== `Bearer ${serviceToken}`,
    (variables, draft) => ({
      assetDelivery: asArray(variables.requests).map(({ id, transform }) => ({
        __typename: 'AssetDeliveryRow',
        id,
        transform: transform ?? null,
        kind: 'image',
        mimeType: 'image/svg+xml',
        width: 1600,
        height: 900,
        thumbhash: null,
        src,
        sources: [],
        downloadUrl: src,
        altText: `${previewMode(draft)} article cover`,
        caption: null,
        customMetadata: {},
      })),
    }),
  )
}
