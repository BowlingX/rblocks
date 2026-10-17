import { fakerFor } from '#random.js'
import { DAY } from '#time.js'

import { planAssets } from './assets.js'
import { planItems } from './items.js'
import { planSymbols, planTemplates } from './library.js'
import { createPlanner } from './planner.js'
import { flatten, planSite } from './site.js'

/** Midnight two years ago: the simulated site's history runs from here to today. */
export function simulationStart() {
  return Math.floor(Date.now() / DAY) * DAY - 730 * DAY
}

/** Everything the seed writes, decided up front from the seed and the scale. */
export function planSeed(seed: number, scale: number, originals: number) {
  const start = simulationStart()
  const planner = createPlanner(
    fakerFor(seed, 'plan'),
    fakerFor(seed, 'ids'),
    start,
    scale,
  )
  const items = planItems(planner)
  const pages = flatten(
    planSite(
      planner,
      items.categories.map((category) => category.name),
    ),
  )
  return {
    items,
    pages,
    symbols: planSymbols(
      planner,
      pages.filter((page) => page.archetype === 'hotel'),
    ),
    templates: planTemplates(planner),
    assets: planAssets(planner, originals),
  }
}

export type SeedPlan = ReturnType<typeof planSeed>
