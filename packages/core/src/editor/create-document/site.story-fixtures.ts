import { delay } from 'msw'
import { HttpResponse } from 'msw/http'
import { fn } from 'storybook/test'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'
import type { CreatePageInput } from '#gql/graphql.js'

import {
  type CreatePageMutation,
  type FetchTemplateSubtreeQuery,
  mockCheckTreeSlugQueryBlocks,
  mockCreatePageMutationBlocks,
  mockFetchSubtreeQueryBlocks,
  mockFetchTemplateSubtreeQueryBlocks,
  mockTemplateDraftQueryBlocks,
} from '#cms/static/__mocks__/msw.js'
import { PAGE_SLUG_PATTERN } from '#cms/tree-core'
import { defineDocument, field } from '#schema'

type PageRow = NonNullable<NonNullable<CreatePageMutation['created']>['result']>
type TemplateRow = NonNullable<
  NonNullable<FetchTemplateSubtreeQuery['subtree']>['nodes'][number]
>

const pageRow = (name: string, slug: string) =>
  ({
    __typename: 'PageNode',
    rowId: `row-${slug || 'home'}`,
    parentId: null,
    slug,
    orderIndex: 'a0',
    sortPath: `a0-${slug}`,
    name,
    nodeType: 'document',
    icon: null,
    slugPath: slug,
    type: 'landing',
    documentId: `document-${slug || 'home'}`,
  }) satisfies PageRow

const templateFields = {
  parentId: null,
  orderIndex: 'a0',
  icon: null,
} as const

const TEMPLATES: TemplateRow[] = [
  {
    ...templateFields,
    __typename: 'TemplateFolder',
    rowId: 'row-campaigns',
    slug: 'campaigns',
    slugPath: 'campaigns',
    sortPath: 'a0',
    name: 'Campaigns',
    nodeType: 'folder',
  },
  {
    ...templateFields,
    __typename: 'Template',
    rowId: 'row-winter',
    parentId: 'row-campaigns',
    slug: 'winter',
    slugPath: 'campaigns/winter',
    sortPath: 'a0.a0',
    name: 'Winter campaign',
    nodeType: 'template',
    documentId: 'template-winter',
  },
]

function problemOf(slug: string, holder: PageRow | undefined) {
  if (!PAGE_SLUG_PATTERN.test(slug)) {
    return { problem: 'INVALID_SLUG', holderName: null } as const
  }
  return holder
    ? ({ problem: 'SLUG_CONFLICT', holderName: holder.name } as const)
    : { problem: null, holderName: null }
}

export const createSpy = fn<(input: CreatePageInput) => void>()

interface SiteOptions {
  /** A slug that someone else takes after its check found it free. */
  taken?: string
  /** How many creations fail before one gets through. */
  failures?: number
  /** How many times a template's values fail to load. */
  draftFailures?: number
}

/** Answers `times` requests with a network error. */
function failing(times: number) {
  let left = times
  return () => {
    left -= 1
    return left >= 0
  }
}

/** A site with a homepage and an About page. */
export function createSite({
  taken,
  failures = 0,
  draftFailures = 0,
}: SiteOptions = {}) {
  const creationFails = failing(failures)
  const draftFails = failing(draftFailures)
  const pages = [pageRow('Home', ''), pageRow('About us', 'about')]
  const holderOf = (slug: string) => pages.find((page) => page.slug === slug)
  return [
    mockFetchSubtreeQueryBlocks(() =>
      HttpResponse.json({
        data: {
          subtree: { __typename: 'DocumentTreeConnection', nodes: pages },
        },
      }),
    ),
    mockFetchTemplateSubtreeQueryBlocks(() =>
      HttpResponse.json({
        data: {
          subtree: { __typename: 'TemplateTreeConnection', nodes: TEMPLATES },
        },
      }),
    ),
    mockTemplateDraftQueryBlocks(({ variables }) => {
      if (draftFails()) return HttpResponse.error()
      return HttpResponse.json({
        data: {
          documentVariants: {
            __typename: 'DocumentVariantConnection',
            nodes: [
              {
                __typename: 'DocumentVariant',
                rowId: String(variables.documentId),
                draftMetadata: {
                  type: 'landing',
                  fields: { title: 'Winter sale', teaser: 'Up to half off' },
                },
              },
            ],
          },
        },
      })
    }),
    mockCheckTreeSlugQueryBlocks(async ({ variables: { slug } }) => {
      await delay(50)
      return HttpResponse.json({
        data: {
          checkTreeSlug: {
            __typename: 'TreeSlugCheck',
            slugPath: slug,
            ...problemOf(slug, holderOf(slug)),
          },
        },
      })
    }),
    mockCreatePageMutationBlocks(async ({ variables: { input } }) => {
      await delay(50)
      createSpy(input)
      if (creationFails()) return HttpResponse.error()
      if (input.slug === taken) pages.push(pageRow('Someone else', input.slug))
      if (holderOf(input.slug)) {
        return HttpResponse.json({
          errors: [{ message: 'Taken', extensions: { code: 'SLUG_CONFLICT' } }],
        })
      }
      const result = pageRow(input.name, input.slug)
      pages.push(result)
      return HttpResponse.json({
        data: {
          created: {
            __typename: 'CreatePagePayload',
            id: result.rowId,
            documentId: result.documentId,
            result,
          },
        },
      })
    }),
  ]
}

const landing = defineDocument({
  type: 'landing',
  displayLabel: 'Landing page',
  meta: field.object({
    title: field
      .string({ label: 'Title' })
      .min(1, { message: 'Please enter a title.' }),
    teaser: field.string({ label: 'Teaser', widget: 'textarea' }).optional(),
  }),
})

const plain = defineDocument({
  type: 'plain',
  displayLabel: 'Plain page',
  meta: field.object({}),
})

export const siteConfig: WorkspaceConfigValue = {
  schemaRegistry: {},
  componentRegistry: {} as WorkspaceConfigValue['componentRegistry'],
  documentTypeRegistry: { landing, plain },
}
