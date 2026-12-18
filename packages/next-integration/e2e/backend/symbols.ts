import type {
  BackendContext,
  FetchDraftSymbolBySlugQueryVariables,
  FetchPublishedSymbolBySlugQuery,
} from './operations'

import { previewMode, textNode } from './content'
import { backendQuery } from './graphql'
import { selectVariant, variantDocument } from './variants'

function symbolData(
  variables: FetchDraftSymbolBySlugQueryVariables,
  draft: boolean,
): Omit<
  NonNullable<FetchPublishedSymbolBySlugQuery['resolvePublishedSymbol']>,
  '__typename'
> {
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
