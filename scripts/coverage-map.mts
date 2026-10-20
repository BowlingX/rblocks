import type { FileCoverageData, Range } from 'istanbul-lib-coverage'

import libCoverage from 'istanbul-lib-coverage'
import { readFileSync } from 'node:fs'

const rangeKey = ({ start, end }: Range) =>
  `${start.line}:${start.column}:${end.line}:${end.column}`

const statementKeys = (file: FileCoverageData) =>
  Object.values(file.statementMap)
    .map((range) => rangeKey(range))
    .toSorted()
    .join()

const isLineBased = (file: FileCoverageData) =>
  Object.values(file.statementMap).every(
    ({ start, end }) => start.column === 0 && start.line === end.line,
  )

type LineHits = Record<number, number>

const startLines = <T,>(map: Record<string, T>, range: (entry: T) => Range) =>
  Object.entries(map).map(
    ([id, entry]) => [id, range(entry).start.line] as const,
  )

function callsByLine({ fnMap, f }: FileCoverageData) {
  const calls: LineHits = {}
  for (const [id, line] of startLines(fnMap, (fn) => fn.loc))
    calls[line] = Math.max(calls[line] ?? 0, f[id]!)
  return calls
}

function addByLine(
  counts: Record<string, number>,
  lines: (readonly [string, number])[],
  hits: LineHits,
) {
  for (const [id, line] of lines) counts[id]! += hits[line] ?? 0
}

function addLineHits(target: FileCoverageData, source: FileCoverageData) {
  addByLine(
    target.s,
    startLines(target.statementMap, (range) => range),
    libCoverage.createFileCoverage(source).getLineCoverage(),
  )
  addByLine(
    target.f,
    startLines(target.fnMap, (fn) => fn.loc),
    callsByLine(source),
  )
  return target
}

function mergeFile(known: FileCoverageData, next: FileCoverageData) {
  if (statementKeys(known) !== statementKeys(next))
    return isLineBased(known)
      ? addLineHits(next, known)
      : addLineHits(known, next)
  const coverage = libCoverage.createFileCoverage(known)
  coverage.merge(next)
  return coverage.data
}

/**
 * Merges Istanbul `coverage-final.json` files; counters of files present in several maps add up.
 * Where the statements of a file differ between maps (v8-to-istanbul E2E maps hold one per line), the
 * statement and function hits of one map add up by line on the other, keeping the AST-based statements.
 */
export function mergeCoverageFiles(files: readonly string[]) {
  const merged: Record<string, FileCoverageData> = {}
  for (const file of files) {
    const data: Record<string, FileCoverageData> = JSON.parse(
      readFileSync(file, 'utf8'),
      (_key, value: unknown) =>
        typeof value === 'number' ? Math.max(0, value) : value,
    )
    for (const [path, next] of Object.entries(data)) {
      const known = merged[path]
      merged[path] = known ? mergeFile(known, next) : next
    }
  }
  return libCoverage.createCoverageMap(merged)
}
