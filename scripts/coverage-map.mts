import libCoverage from 'istanbul-lib-coverage'
import { readFileSync } from 'node:fs'

/** Merges Istanbul `coverage-final.json` files; counters of files present in several maps add up. */
export function mergeCoverageFiles(files: readonly string[]) {
  const map = libCoverage.createCoverageMap({})
  for (const file of files) {
    map.merge(
      JSON.parse(readFileSync(file, 'utf8'), (_key, value: unknown) =>
        typeof value === 'number' ? Math.max(0, value) : value,
      ),
    )
  }
  return map
}
