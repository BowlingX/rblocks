import { ResolvePageQuery } from '#graphql/operations.js'

import { STAMPS } from './stamps.js'
import { answer } from './tool-harness.js'

export function noPageRow() {
  return answer(ResolvePageQuery, { documentTrees: { nodes: [] } })
}

export function aboutPageRow() {
  return answer(ResolvePageQuery, {
    documentTrees: {
      nodes: [
        {
          rowId: 'r1',
          name: 'About',
          ...STAMPS,
          slugPath: 'about',
          type: 'page',
          documentId: 'd1',
          defaultVariant: { rowId: 'v1' },
        },
      ],
    },
  })
}
