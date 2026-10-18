import type {
  FetchDraftPageBySlugQueryVariables,
  FetchPublishedPageBySlugQuery,
} from '../../../core/src/cms/static/__mocks__/msw'
import type { BackendContext } from './operations'

import { node, previewMode, richtext, textNode } from './content'
import { backendQuery } from './graphql'
import { selectVariant, variantDocument } from './variants'

function pageData(
  variables: FetchDraftPageBySlugQueryVariables,
  draft: boolean,
): Omit<
  NonNullable<FetchPublishedPageBySlugQuery['resolvePublishedPage']>,
  '__typename'
> {
  const { selected, pin } = selectVariant(variables)
  const mode = previewMode(draft, {
    at: variables.context?.at ?? null,
    variants: pin ? [pin.rowId] : null,
  })
  return {
    resolvedDocument: {
      root: [
        textNode('page', `${mode} page ${variables.slugPath}`),
        {
          id: 'inline',
          type: '$symbol-ref',
          props: {},
          children: [textNode('inline-body', `${mode} inline symbol`)],
        },
        node('pages', 'subpages', { title: richtext('Pages'), pages: {} }),
        node('posts', 'blogPosts', {
          eyebrow: richtext('Posts'),
          title: richtext('Collection content'),
          posts: {},
        }),
      ],
    },
    inlinedSymbolIds: [],
    document: variantDocument(selected, mode),
  }
}

export function pageHandlers(fixture: BackendContext) {
  return [
    backendQuery(fixture, 'FetchDraftPageBySlug', true, (variables, draft) => ({
      resolvePage: { __typename: 'PageNode', ...pageData(variables, draft) },
    })),
    backendQuery(
      fixture,
      'FetchPublishedPageBySlug',
      false,
      (variables, draft) => ({
        resolvePublishedPage: {
          __typename: 'PublishedTree',
          ...pageData(variables, draft),
        },
      }),
    ),
  ]
}
