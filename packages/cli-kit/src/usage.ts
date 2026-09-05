import { parseArgs, type ParseArgsConfig } from 'node:util'

import { ConflictError } from './conflict.ts'

export const EXIT_CODES = { failure: 1, usage: 2, conflict: 3 } as const

export class UsageError extends Error {}

export function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

export function usageError(error: unknown) {
  return new UsageError(messageOf(error))
}

export function parseCliArgs<T extends ParseArgsConfig>(config: T) {
  try {
    return parseArgs(config)
  } catch (error) {
    throw usageError(error)
  }
}

export function missingFlagsError(missing: string[]) {
  return new UsageError(
    `Missing required input(s): ${missing.join(', ')} (cannot prompt without an interactive terminal)`,
  )
}

export function splitList(value?: string) {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function formatRows(rows: readonly (readonly [string, string])[]) {
  const width = Math.max(0, ...rows.map(([left]) => left.length))
  return rows.map(([left, right]) => `  ${left.padEnd(width)}  ${right}`)
}

export function reportError(error: unknown, usageHint: string) {
  console.error(messageOf(error))
  if (error instanceof UsageError) {
    console.error(`Run \`${usageHint}\` for usage.`)
    return EXIT_CODES.usage
  }
  return error instanceof ConflictError
    ? EXIT_CODES.conflict
    : EXIT_CODES.failure
}
