import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { release } from '#lib/releases.ts'

export function readReleases(directory: string) {
  return readdirSync(directory)
    .filter((file) => file.endsWith('.json'))
    .map((file) => ({
      file,
      data: release.parse(
        JSON.parse(readFileSync(join(directory, file), 'utf8')),
      ),
    }))
}
