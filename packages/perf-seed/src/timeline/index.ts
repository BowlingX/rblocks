import { phase } from '#phase.js'
import { scaled } from '#plan/planner.js'

import type { Clock } from './clock.js'

import {
  addPosts,
  describeAssets,
  editPosts,
  restoreAssets,
  restorePosts,
  trashAssets,
  trashPosts,
} from './items.js'
import {
  addPages,
  editPages,
  movePages,
  renameNames,
  renameSlugs,
  restorePages,
  trashPages,
} from './pages.js'
import { adminActions, inviteMembers } from './people.js'
import { hasPendingOps, launchBatches, publish } from './publish.js'
import {
  addVariants,
  deleteVariants,
  editVariantSettings,
  unpublishVariants,
} from './variants.js'
import { publisherAt, type World } from './world.js'

type Activity = (world: World, count: number) => Promise<unknown>

interface Era {
  label: string
  /** Simulated days from the timeline's start. */
  from: number
  to: number
  sessions: number
  /** Chance that a session ends with a publish. */
  publish: number
  mix: { activity: Activity; count: number; chance: number }[]
}

/** The launch publishes start here, after four months of building the site. */
export const LAUNCH_DAY = 120

const ERAS: Era[] = [
  {
    label: 'growth',
    from: 125,
    to: 365,
    sessions: 100,
    publish: 0.6,
    mix: [
      { activity: editPages, count: 15, chance: 0.8 },
      { activity: addPosts, count: 40, chance: 0.6 },
      { activity: editPosts, count: 8, chance: 0.5 },
      { activity: addPages, count: 4, chance: 0.3 },
      { activity: describeAssets, count: 10, chance: 0.3 },
      { activity: inviteMembers, count: 1, chance: 0.1 },
    ],
  },
  {
    label: 'restructure',
    from: 365,
    to: 450,
    sessions: 40,
    publish: 0.8,
    mix: [
      { activity: movePages, count: 10, chance: 0.7 },
      { activity: renameSlugs, count: 6, chance: 0.6 },
      { activity: renameNames, count: 8, chance: 0.5 },
      { activity: editPages, count: 10, chance: 0.5 },
    ],
  },
  {
    label: 'campaigns',
    from: 450,
    to: 600,
    sessions: 60,
    publish: 0.7,
    mix: [
      { activity: addPages, count: 6, chance: 0.7 },
      { activity: addVariants, count: 6, chance: 0.7 },
      { activity: editVariantSettings, count: 4, chance: 0.4 },
      { activity: editPages, count: 10, chance: 0.5 },
      { activity: addPosts, count: 20, chance: 0.4 },
      { activity: adminActions, count: 1, chance: 0.05 },
    ],
  },
  {
    label: 'cleanup',
    from: 600,
    to: 725,
    sessions: 50,
    publish: 0.7,
    mix: [
      { activity: trashPages, count: 12, chance: 0.7 },
      { activity: restorePages, count: 3, chance: 0.4 },
      { activity: unpublishVariants, count: 5, chance: 0.4 },
      { activity: deleteVariants, count: 2, chance: 0.3 },
      { activity: trashPosts, count: 15, chance: 0.5 },
      { activity: restorePosts, count: 4, chance: 0.3 },
      { activity: trashAssets, count: 15, chance: 0.5 },
      { activity: restoreAssets, count: 4, chance: 0.3 },
      { activity: editPages, count: 8, chance: 0.5 },
    ],
  },
  {
    label: 'latest',
    from: 725,
    to: 730,
    sessions: 6,
    publish: 0,
    mix: [
      { activity: editPages, count: 10, chance: 1 },
      { activity: trashPages, count: 4, chance: 0.5 },
      { activity: addPosts, count: 10, chance: 0.5 },
    ],
  },
]

function launchAtOnce(world: World, clock: Clock) {
  return phase('launch publish', () =>
    clock.session({ day: LAUNCH_DAY, hours: 0.5 }, () =>
      publish(world.api, publisherAt(world, 0), 'Launch'),
    ),
  )
}

async function launch(world: World, clock: Clock) {
  if (world.singleLaunch) return launchAtOnce(world, clock)
  const batches = await launchBatches()
  const spacing = (ERAS[0]!.from - LAUNCH_DAY) / batches.length
  for (const [index, batch] of batches.entries()) {
    const at = {
      day: LAUNCH_DAY + index * spacing,
      hours: Math.min(0.2, spacing * 12),
    }
    await clock.session(at, () =>
      publish(
        world.api,
        publisherAt(world, index),
        `Launch ${index + 1} of ${batches.length}`,
        batch,
      ),
    )
  }
}

async function work(world: World, era: Era) {
  for (const { activity, count, chance } of era.mix) {
    if (world.faker.datatype.boolean(chance)) {
      const jitter = world.faker.number.float({ min: 0.5, max: 1.5 })
      await activity(world, scaled(world.scale, Math.round(count * jitter)))
    }
  }
}

async function runEra(world: World, clock: Clock, era: Era) {
  const sessions = Math.max(
    2,
    Math.round(era.sessions * Math.min(1, Math.max(0.2, world.scale))),
  )
  const step = (era.to - era.from) / sessions
  for (let index = 0; index < sessions; index++) {
    const at = {
      day: era.from + index * step,
      hours: world.faker.number.float({ min: 0.5, max: 4 }),
    }
    await clock.session(at, async () => {
      await work(world, era)
      if (
        world.faker.datatype.boolean(era.publish) &&
        (await hasPendingOps())
      ) {
        await publish(
          world.api,
          publisherAt(world, index),
          `${era.label} ${index + 1}`,
        )
      }
    })
  }
}

/** Two years of a site's life after the build: the launch, growth, a restructure, campaigns, a cleanup. */
export async function runTimeline(world: World, clock: Clock) {
  await launch(world, clock)
  for (const era of ERAS) await runEra(world, clock, era)
}
