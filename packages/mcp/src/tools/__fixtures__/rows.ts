import { ResolvePageQuery } from '#graphql/operations.js'

import { STAMPS } from './stamps.js'
import { answer } from './tool-harness.js'

/** No page tree row matches. */
export function noPageRow() {
  return answer(ResolvePageQuery, { documentTrees: { nodes: [] } })
}

/** The page row "About" as `resolveTreeRow` sees it, with one baseline variant. */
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
