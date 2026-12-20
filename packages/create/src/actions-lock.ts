import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parse } from 'yaml'
import * as z from 'zod'

import type { Feature } from './features.ts'
import type { Leaf } from './manifest-merge.ts'

import { extendYaml } from './manifest-merge.ts'

export const ACTIONS_LOCK = '.github/workflows/actions.lock'

const Lock = z.object({
  workflows: z.record(z.string(), z.array(z.string())),
  dependencies: z.record(z.string(), z.unknown()),
})

function mergeActionsLock(source: string, addition: string) {
  if (source === '') return addition
  const { workflows, dependencies } = Lock.parse(parse(addition))
  return extendYaml(
    ACTIONS_LOCK,
    source,
    { indent: 4, singleQuote: true },
    (document) => {
      const added = Object.entries(workflows).filter(
        ([file]) => !document.hasIn(['workflows', file]),
      )
      const actions = added.flatMap(([, used]) => used)
      return [
        ...added.map(([file, used]): Leaf => [['workflows', file], used]),
        ...actions.map((action): Leaf => [
          ['dependencies', action],
          dependencies[action],
        ]),
      ]
    },
  )
}

/** GitHub keeps one lockfile for all workflows, so every feature adds the entries of its own. */
export const withActionsLocks = (source: string, features: Feature[]) =>
  features
    .map(({ dir }) => path.join(dir, 'files', ACTIONS_LOCK))
    .filter((file) => existsSync(file))
    .map((file) => readFileSync(file, 'utf8'))
    .reduce((merged, lock) => mergeActionsLock(merged, lock), source)
