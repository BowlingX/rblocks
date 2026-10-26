import { HttpResponse } from 'msw/http'

import { mockFetchDocumentVariantsQueryBlocks } from '../static/__mocks__/msw.js'

export const emptyDocumentVariantsHandler =
  mockFetchDocumentVariantsQueryBlocks(() =>
    HttpResponse.json({
      data: {
        documentVariants: {
          __typename: 'DocumentVariantConnection' as const,
          nodes: [],
        },
      },
    }),
  )
