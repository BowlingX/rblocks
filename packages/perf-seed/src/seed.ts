import { shutdownExiftool } from '@rblocks/backend/lib/assets/exiftool'
import { pool } from '@rblocks/backend/pg/pool'
import { releaseWorkerUtils } from '@rblocks/backend/worker/utils'

import { type ActorAt, rotation } from './actors.js'
import { type Api, createApi } from './api.js'
import { backdate } from './backdate.js'
import { bootstrap } from './bootstrap/index.js'
import { loadOfferCatalog } from './content/catalog.js'
import { dryRun } from './dry-run.js'
import { parseOptions, type SeedOptions } from './options.js'
import { planSeed, type SeedPlan, simulationStart } from './plan/index.js'
import { preflight } from './preflight.js'
import { fakerFor } from './random.js'
import { report } from './report.js'
import { compact, settle } from './settle.js'
import { syncSpec } from './spec.js'
import { createClock } from './timeline/clock.js'
import { LAUNCH_DAY, runTimeline } from './timeline/index.js'
import { createWorld } from './timeline/world.js'
import { cloneAssets } from './write/assets.js'
import { createSiteContent, pageLinks, storeSite } from './write/content.js'
import { importItems } from './write/items.js'
import { createPages, createSymbols, createTemplates } from './write/trees.js'
import { createVariants, plannedVariants } from './write/variants.js'

async function phase<T>(name: string, run: () => Promise<T>) {
  const start = performance.now()
  const result = await run()
  console.log(`${name}: ${((performance.now() - start) / 1000).toFixed(1)} s`)
  return result
}

async function build(
  api: Api,
  actorAt: ActorAt,
  plan: SeedPlan,
  originals: string[],
  seed: number,
) {
  const [images, nodeIds] = await Promise.all([
    phase('assets', () => cloneAssets(api, actorAt, originals, plan.assets)),
    phase('pages', () => createPages(api, actorAt, plan.pages)),
  ])
  await phase('symbols', () => createSymbols(api, actorAt, plan.symbols))
  await phase('templates', () => createTemplates(api, actorAt, plan.templates))
  const site = pageLinks(plan.pages)
  const items = await phase('collections', () =>
    importItems(
      api,
      actorAt,
      plan.items,
      { pages: site, images },
      fakerFor(seed, 'items'),
    ),
  )
  const content = createSiteContent({
    faker: fakerFor(seed, 'content'),
    catalog: await loadOfferCatalog(),
    images,
    items,
    pages: plan.pages,
    symbols: plan.symbols.entries,
    templates: plan.templates.entries,
  })
  await phase('content', () => storeSite(actorAt, content, site))
  await phase('variants', () =>
    createVariants(
      api,
      actorAt,
      { ...content, faker: fakerFor(seed, 'variants') },
      site,
      plannedVariants(plan.pages),
    ),
  )
  return { content, nodeIds }
}

async function seedSite({
  seed,
  scale,
  allowRemote,
  noRetention,
}: SeedOptions) {
  const { admin, machineClientId } = await phase('preflight', () =>
    preflight({ allowRemote }),
  )
  const api = await phase('schema', () => createApi())
  const start = simulationStart()
  const clock = createClock(start)
  try {
    const { team, mcp, originals } = await clock.session(
      { day: 0, hours: 2 },
      async () => {
        await phase('index spec', () => syncSpec(api, machineClientId))
        return phase('bootstrap', () => bootstrap(api, admin, seed))
      },
    )
    const actorAt = rotation(team, mcp)
    const plan = planSeed(seed, scale, originals.length, start)
    const { content, nodeIds } = await clock.session(
      { day: 1, hours: (LAUNCH_DAY - 1) * 24 },
      () => build(api, actorAt, plan, originals, seed),
    )
    await phase('analyze', () => pool.query('analyze'))
    const faker = fakerFor(seed, 'timeline')
    const world = createWorld({
      api,
      actorAt,
      team,
      faker,
      content: { ...content, faker },
      nodeIds,
      assets: plan.assets.assets,
      scale,
    })
    await phase('timeline', () => runTimeline(world, clock))
    await phase('backdate', () => backdate(clock.sessions))
    if (!noRetention) await phase('retention', () => settle())
    await phase('vacuum', () => compact())
    await report()
  } finally {
    await api.release()
    await releaseWorkerUtils()
  }
}

pool.on('error', (error) => {
  console.error('An idle database connection failed', error)
})

const options = parseOptions(process.argv.slice(2))

try {
  if (options.dryRun) {
    await phase('dry run', () => dryRun(options.seed, options.scale))
  } else {
    await seedSite(options)
  }
} finally {
  await shutdownExiftool()
}
