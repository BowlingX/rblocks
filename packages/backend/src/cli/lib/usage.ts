import { parseArgs, type ParseArgsConfig } from 'node:util'

export const PROG = process.env['RBLOCKS_CLI_NAME'] ?? 'cli'

export class UsageError extends Error {}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function usageError(error: unknown): UsageError {
  return new UsageError(messageOf(error))
}

export function parseCliArgs<T extends ParseArgsConfig>(config: T) {
  try {
    return parseArgs(config)
  } catch (error) {
    throw usageError(error)
  }
}

export function missingFlagsError(missing: string[]): UsageError {
  return new UsageError(
    `Missing required input(s): ${missing.join(', ')} (stdin is not a TTY, cannot prompt)`,
  )
}
