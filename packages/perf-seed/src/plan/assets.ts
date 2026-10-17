import { slugify } from '@rblocks/core/internal/editor/create-node/slugify.js'

import { times } from '#arrays.js'
import { title } from '#content/text.js'
import { orderKey } from '#order-key.js'

import { type Planner, scaled } from './planner.js'

export interface PlannedAssetFolder {
  key: string
  parentKey: string | null
  slug: string
  name: string
  orderKey: string
}

export interface PlannedAsset {
  id: string
  nodeId: string
  folderKey: string
  slug: string
  name: string
  orderKey: string
  /** Index into the uploaded originals whose object and metadata the asset copies. */
  source: number
  alt: string
  tags: string[]
}

const LIBRARIES = [
  'Hotels',
  'Destinations',
  'Experiences',
  'Journal',
  'Campaigns',
  'Press',
  'Brand',
  'Team',
  'Rooms',
  'Food and drink',
]

function planFolders(planner: Planner) {
  const { faker } = planner
  const folders: PlannedAssetFolder[] = []
  for (const [i, name] of LIBRARIES.entries()) {
    folders.push({
      key: name,
      parentKey: null,
      slug: slugify(name),
      name,
      orderKey: orderKey(i + 1),
    })
    const children = faker.helpers.uniqueArray(
      faker.location.city,
      scaled(planner.scale, 10),
    )
    for (const [j, child] of children.entries()) {
      folders.push({
        key: `${name}/${child}`,
        parentKey: name,
        slug: slugify(child),
        name: child,
        orderKey: orderKey(j),
      })
    }
  }
  return folders
}

/** About 5,000 assets in two levels of folders; each copies one of the uploaded originals. */
export function planAssets(planner: Planner, originals: number) {
  const { faker } = planner
  const folders = planFolders(planner)
  const leaves = folders.filter((folder) => folder.parentKey !== null)
  const assets = times(scaled(planner.scale, 5000), (i): PlannedAsset => {
    const folder = leaves[i % leaves.length]!
    const name = title(faker)
    const index = Math.floor(i / leaves.length)
    return {
      id: planner.nextId(),
      nodeId: planner.nextId(),
      folderKey: folder.key,
      slug: `${slugify(name)}-${index + 1}`,
      name,
      orderKey: orderKey(index),
      source: faker.number.int({ min: 0, max: originals - 1 }),
      alt: `${name}, ${folder.name}`,
      tags: [slugify(folder.parentKey ?? ''), slugify(folder.name)],
    }
  })
  return { folders, assets }
}
