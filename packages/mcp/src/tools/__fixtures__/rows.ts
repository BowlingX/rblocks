import { ResolvePageQuery } from '#graphql/operations.js'

import { STAMPS } from './stamps.js'
import { answer } from './tool-harness.js'

export function noPageRow() {
  return answer(ResolvePageQuery, { documentTrees: { nodes: [] } })
}

export function aboutPageRow(name = 'About') {
  return answer(ResolvePageQuery, {
    documentTrees: {
      nodes: [
        {
          __typename: 'PageNode',
          rowId: 'r1',
          name,
          ...STAMPS,
          slugPath: 'about',
          type: 'page',
          documentId: 'd1',
          defaultVariant: { rowId: 'v1' },
          document: null,
        },
      ],
    },
  })
}
