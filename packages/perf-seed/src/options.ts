import { parseArgs } from 'node:util'

export interface SeedOptions {
  /** Multiplies every planned count; 1 is a large website. */
  scale: number
  seed: number
  /** Builds sample documents without writing anything and reports the cost per document. */
  dryRun: boolean
  allowRemote: boolean
  /** Skips the retention jobs, keeping every audit row and trashed item. */
  noRetention: boolean
  /** Launches the whole site in one publish, as a large import would. */
  singleLaunch: boolean
}

function positiveNumber(name: string, value: string) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) {
    throw new Error(`--${name} takes a positive number, got "${value}"`)
  }
  return number
}

export function parseOptions(args: readonly string[]): SeedOptions {
  const { values } = parseArgs({
    args: [...args],
    options: {
      scale: { type: 'string', default: '1' },
      seed: { type: 'string', default: '1' },
      'dry-run': { type: 'boolean', default: false },
      'allow-remote': { type: 'boolean', default: false },
      'no-retention': { type: 'boolean', default: false },
      'single-launch': { type: 'boolean', default: false },
    },
  })
  return {
    scale: positiveNumber('scale', values.scale),
    seed: Math.trunc(positiveNumber('seed', values.seed)),
    dryRun: values['dry-run'],
    allowRemote: values['allow-remote'],
    noRetention: values['no-retention'],
    singleLaunch: values['single-launch'],
  }
}
