import type {
  FetchDraftSymbolBySlugQueryVariables,
  FetchPublishedSymbolBySlugQuery,
} from '../../../core/src/cms/static/__mocks__/msw'
import type { BackendContext } from './operations'

import { previewMode, textNode } from './content'
import { backendQuery } from './graphql'
import { selectVariant, variantDocument } from './variants'

function symbolData(
  variables: FetchDraftSymbolBySlugQueryVariables,
  draft: boolean,
): NonNullable<FetchPublishedSymbolBySlugQuery['resolvePublishedSymbol']> {
  const mode = previewMode(draft, variables.context)
  return {
    resolvedDocument: {
      root: [textNode('symbol', `${mode} ${variables.slugPath}`)],
    },
    inlinedSymbolIds: [],
    document: variantDocument(selectVariant(variables).selected, mode),
  }
}

export function symbolHandlers(fixture: BackendContext) {
  return [
    backendQuery(
      fixture,
      'FetchDraftSymbolBySlug',
      true,
      (variables, draft) => ({
        resolveSymbol: {
          ...symbolData(variables, draft),
          __typename: 'Symbol',
        },
      }),
    ),
    backendQuery(
      fixture,
      'FetchPublishedSymbolBySlug',
      false,
      (variables, draft) => ({
        resolvePublishedSymbol: {
          ...symbolData(variables, draft),
          __typename: 'PublishedSymbolTree',
        },
      }),
    ),
  ]
}
