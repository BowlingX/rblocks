import type { Faker } from '@faker-js/faker'

import { generateNKeysBetween } from 'fractional-indexing'

import type { ActorAt } from '#actors.js'
import type { Api } from '#api.js'
import type { PageLink } from '#content/richtext.js'
import type { PlannedPage } from '#plan/site.js'

import { graphql } from '#gql/gql.js'
import { DAY } from '#time.js'
import { pageState, type SiteContent, storeDocuments } from '#write/content.js'

const CreateVariant = graphql(`
  mutation SeedCreateDocumentVariant($input: CreateDocumentVariantInput!) {
    createDocumentVariant(input: $input) {
      result {
        rowId
      }
    }
  }
`)

const NAMES = [
  'Summer',
  'Winter sale',
  'Easter',
  'Black Friday',
  'Early booking',
  'Last minute',
  'Honeymoon',
  'Autumn escape',
]

interface Window {
  /** Start, in days from now. */
  start: [number, number]
  /** Length in days. */
  length: [number, number]
}

/** Ended, running and upcoming campaigns relative to the real now; the rest have no window. */
const WINDOWS: { weight: number; value: Window | null }[] = [
  { weight: 30, value: { start: [-400, -60], length: [7, 50] } },
  { weight: 20, value: { start: [-30, -1], length: [35, 90] } },
  { weight: 25, value: { start: [3, 120], length: [7, 60] } },
  { weight: 25, value: null },
]

/** Keys after the baseline's `a0` by position in the page's variant list, where deleted ids keep their slot. */
function variantKey(page: PlannedPage, variantId: string) {
  const position = page.variantIds.indexOf(variantId)
  return generateNKeysBetween('a0', null, position + 1)[position]!
}

function scheduleFor(faker: Faker, now: number) {
  const window = faker.helpers.weightedArrayElement(WINDOWS)
  if (!window) return { pStartAt: null, pEndAt: null }
  const days = ([min, max]: [number, number]) =>
    faker.number.int({ min, max }) * DAY
  const start = now + days(window.start)
  return {
    pStartAt: new Date(start).toISOString(),
    pEndAt: new Date(start + days(window.length)).toISOString(),
  }
}

export interface PlannedVariant {
  page: PlannedPage
  variantId: string
}

export function plannedVariants(pages: readonly PlannedPage[]) {
  return pages.flatMap((page) =>
    page.variantIds.map((variantId) => ({ page, variantId })),
  )
}

/**
 * Variants of pages, each with its own content: created through the API (which copies the
 * baseline), then stored with a fresh build of the page.
 */
export async function createVariants(
  api: Api,
  actorAt: ActorAt,
  content: SiteContent,
  site: readonly PageLink[],
  variants: readonly PlannedVariant[],
) {
  const { faker } = content
  const now = Date.now()
  for (const [index, { page, variantId }] of variants.entries()) {
    await api.as(actorAt(index))(CreateVariant, {
      input: {
        pDocumentId: page.documentId,
        pVariantId: variantId,
        pDisplayName: `${faker.helpers.arrayElement(NAMES)} ${new Date(now).getUTCFullYear()}`,
        pOrderIndex: variantKey(page, variantId),
        ...scheduleFor(faker, now),
      },
    })
  }
  await storeDocuments(actorAt, variants, ({ page, variantId }) =>
    pageState(content, page, site, variantId),
  )
}
