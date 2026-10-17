import { graphql } from '#gql/gql.js'
import { uuid7 } from '#random.js'
import { daysFromNow } from '#time.js'
import { createVariants, type PlannedVariant } from '#write/variants.js'

import {
  asPublishers,
  eachAs,
  liveContent,
  livePages,
  pick,
  siteLinks,
  type World,
} from './world.js'

const UpdateSettings = graphql(`
  mutation SeedUpdateVariantSettings(
    $input: UpdateDocumentVariantSettingsInput!
  ) {
    updateDocumentVariantSettings(input: $input) {
      clientMutationId
    }
  }
`)

const DeleteVariant = graphql(`
  mutation SeedDeleteDocumentVariant($input: DeleteDocumentVariantInput!) {
    deleteDocumentVariant(input: $input) {
      clientMutationId
    }
  }
`)

const UnpublishVariant = graphql(`
  mutation SeedUnpublishVariant($input: QueueVariantUnpublishInput!) {
    queueVariantUnpublish(input: $input) {
      clientMutationId
    }
  }
`)

function liveVariants(world: World, count: number): PlannedVariant[] {
  const gone = world.deletedVariants
  const variants = livePages(world, 'campaign', 'hotel', 'listing').flatMap(
    (page) =>
      page.variantIds
        .filter((id) => !gone.has(id))
        .map((variantId) => ({ page, variantId })),
  )
  return pick(world, variants, count)
}

/** Seasonal variants for campaign pages, each with its own content. */
export function addVariants(world: World, count: number) {
  const variants = pick(world, livePages(world, 'campaign'), count).map(
    (page) => {
      const variantId = uuid7(world.faker, Date.now())
      page.variantIds.push(variantId)
      return { page, variantId }
    },
  )
  return createVariants(
    world.api,
    world.actorAt,
    liveContent(world),
    siteLinks(world),
    variants,
  )
}

/** Campaigns get renamed and rescheduled to run from recently into the coming weeks. */
export function editVariantSettings(world: World, count: number) {
  return eachAs(
    asPublishers(world),
    liveVariants(world, count),
    UpdateSettings,
    ({ variantId }) => ({
      input: {
        pVariantId: variantId,
        pDisplayName: `${world.faker.word.adjective()} offer`,
        pStartAt: daysFromNow(-world.faker.number.int({ min: 1, max: 10 })),
        pEndAt: daysFromNow(world.faker.number.int({ min: 5, max: 90 })),
      },
    }),
  )
}

export function deleteVariants(world: World, count: number) {
  return eachAs(
    asPublishers(world),
    liveVariants(world, count),
    DeleteVariant,
    ({ variantId }) => ({ input: { pVariantId: variantId } }),
    ({ variantId }) => world.deletedVariants.add(variantId),
  )
}

export function unpublishVariants(world: World, count: number) {
  return eachAs(
    asPublishers(world),
    liveVariants(world, count),
    UnpublishVariant,
    ({ variantId }) => ({ input: { pVariantId: variantId } }),
  )
}
