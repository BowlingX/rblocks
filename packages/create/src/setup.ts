import { UsageError } from '@rblocks/cli-kit'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import * as z from 'zod'

import type { StackPorts } from './stack.ts'
import type { OnStep, StepId } from './steps.ts'

import { PACKAGE_MANAGERS } from './args.ts'
import { readJson, Strings } from './manifest.ts'
import { DEFAULT_PORTS } from './stack.ts'
import { STEP_IDS } from './steps.ts'

/** Remembers an unfinished setup in the project directory; removed once everything ran. */
export const SETUP_FILE = '.rblocks-create.json'

const services = Object.keys(DEFAULT_PORTS) as (keyof StackPorts)[]

const Setup = z.object({
  done: z.array(z.enum(STEP_IDS)),
  ports: z.record(z.enum(services), z.number()),
  choices: z.object({
    with: z.array(z.string()),
    input: Strings,
    oauthClientId: z.string(),
    packageManager: z.enum(PACKAGE_MANAGERS),
    backendImage: z.string(),
    skipInstall: z.boolean(),
    skipDocker: z.boolean(),
    skipGit: z.boolean(),
  }),
})

export type Setup = z.infer<typeof Setup>

const write = (dir: string, setup: Setup) =>
  writeFileSync(
    path.join(dir, SETUP_FILE),
    `${JSON.stringify(setup, null, 2)}\n`,
  )

/** What an earlier run left unfinished in `dir`. */
export function unfinishedSetup(dir: string): Setup | undefined {
  const file = path.join(dir, SETUP_FILE)
  return existsSync(file) ? readJson(file, Setup) : undefined
}

function clear(dir: string, keepsDir: boolean) {
  for (const entry of readdirSync(dir)) {
    rmSync(path.join(dir, entry), { recursive: true, force: true })
  }
  if (!keepsDir) rmSync(dir, { recursive: true })
}

/** Creates the project files in an empty directory, or leaves it as it was. */
export function startSetup(
  dir: string,
  start: Omit<Setup, 'done'>,
  createFiles: () => void,
): Setup {
  const existed = existsSync(dir)
  if (existed && readdirSync(dir).length > 0) {
    throw new UsageError(`Directory ${dir} is not empty`)
  }
  mkdirSync(dir, { recursive: true })
  try {
    createFiles()
    const setup: Setup = { ...start, done: ['files'] }
    write(dir, setup)
    return setup
  } catch (error) {
    clear(dir, existed)
    throw error
  }
}

export type Once = (id: StepId, work: () => unknown) => Promise<void>

/** Runs a step unless an earlier run finished it. */
export function onceIn(dir: string, setup: Setup, onStep: OnStep): Once {
  const done = new Set(setup.done)
  return async (id, work) => {
    if (!done.has(id)) {
      onStep(id, 'running')
      await work()
      done.add(id)
      write(dir, { ...setup, done: [...done] })
    }
    onStep(id, 'done')
  }
}

export const finishSetup = (dir: string) => rmSync(path.join(dir, SETUP_FILE))
