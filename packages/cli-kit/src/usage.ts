import { parseArgs, type ParseArgsConfig } from 'node:util'

import { ConflictError } from './conflict.ts'
import { statusError } from './output.ts'

export const EXIT_CODES = { failure: 1, usage: 2, conflict: 3 } as const

export class UsageError extends Error {
  /** Command path to point at, when it is not the one the caller of `reportError` knows. */
  readonly hint: string | undefined

  constructor(message: string, hint?: string) {
    super(message)
    this.hint = hint
  }
}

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

export function oneOfError(flag: string, allowed: readonly string[]) {
  return new UsageError(`${flag} expects one of: ${allowed.join(', ')}`)
}

export function exclusiveFlagsError(flags: readonly string[]) {
  return new UsageError(`Use only one of: ${flags.join(', ')}`)
}

export function splitList(value?: string) {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

/** A flag that reads `on` or `off`; undefined when it was not given. */
export function parseSwitch(flag: string, raw: string | undefined) {
  if (raw === undefined) return
  if (raw !== 'on' && raw !== 'off')
    throw oneOfError(`--${flag}`, ['on', 'off'])
  return raw === 'on'
}

/** Undefined means "not named on the command line", so it must not overwrite a stored value. */
export function definedOnly<T extends object>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined),
  ) as Partial<T>
}

/** Pads every column but the last to its widest entry. */
export function formatRows(rows: readonly (readonly string[])[]) {
  const widths = (rows[0] ?? []).map((_, column) =>
    Math.max(...rows.map((row) => row[column]?.length ?? 0)),
  )
  return rows.map((row) =>
    `  ${row.map((cell, column) => cell.padEnd(widths[column] ?? 0)).join('  ')}`.trimEnd(),
  )
}

export function reportError(error: unknown, usageHint: string) {
  statusError(messageOf(error))
  if (error instanceof UsageError) {
    statusError(`Run \`${error.hint ?? usageHint}\` for usage.`)
    return EXIT_CODES.usage
  }
  return error instanceof ConflictError
    ? EXIT_CODES.conflict
    : EXIT_CODES.failure
}
