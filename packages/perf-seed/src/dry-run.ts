import { randomUUID } from 'node:crypto'

import { times } from './arrays.js'
import { ORIGINAL_COUNT } from './bootstrap/index.js'
import { loadOfferCatalog } from './content/catalog.js'
import { planSeed, type SeedPlan, simulationStart } from './plan/index.js'
import { fakerFor } from './random.js'
import { createSiteContent, pageLinks, pageState } from './write/content.js'

const SAMPLE_PAGES = 500

function planSummary(plan: SeedPlan) {
  const documents = plan.pages.filter((page) => page.documentId)
  return {
    pages: documents.length,
    folders: plan.pages.length - documents.length,
    variants: documents.reduce((sum, page) => sum + page.variantIds.length, 0),
    symbols: plan.symbols.entries.length,
    templates: plan.templates.entries.length,
    assets: plan.assets.assets.length,
    categories: plan.items.categories.length,
    authors: plan.items.authors.length,
    posts: plan.items.posts,
    redirects: plan.items.redirects,
  }
}

/** Prints what the seed would write and times building pages with made-up references; writes nothing. */
export async function dryRun(seed: number, scale: number) {
  const plan = planSeed(seed, scale, ORIGINAL_COUNT, simulationStart())
  console.table(planSummary(plan))
  const content = createSiteContent({
    faker: fakerFor(seed, 'content'),
    catalog: await loadOfferCatalog(),
    images: times(50, () => randomUUID()),
    items: {
      categories: new Map(
        plan.items.categories.map((category) => [category.name, randomUUID()]),
      ),
      authors: times(20, () => randomUUID()),
      posts: times(50, () => randomUUID()),
    },
    pages: plan.pages,
    symbols: plan.symbols.entries,
    templates: plan.templates.entries,
  })
  const site = pageLinks(plan.pages)
  const sample = plan.pages
    .filter((page) => page.documentId)
    .slice(0, SAMPLE_PAGES)
  let bytes = 0
  const start = performance.now()
  for (const page of sample) {
    bytes += pageState(content, page, site).state.length
  }
  const perPage = (performance.now() - start) / sample.length
  console.log(
    `Built ${sample.length} pages: ${perPage.toFixed(1)} ms and ${(bytes / sample.length / 1024).toFixed(1)} KiB per page`,
  )
}
