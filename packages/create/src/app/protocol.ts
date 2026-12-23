import path from 'node:path'
import * as z from 'zod'

import type { Feature } from '../features.ts'
import type { CheckResult } from './checks.ts'

const Dir = z
  .string()
  .refine((dir) => path.isAbsolute(dir), {
    message: 'Expected an absolute path',
  })
  .transform((dir) => path.resolve(dir))

const NewSite = z.object({
  dir: Dir,
  adminEmail: z.string().min(1),
  adminPassword: z.string().min(1),
  with: z.array(z.string()).default([]),
  input: z.record(z.string(), z.string()).default({}),
})

export type NewSite = z.infer<typeof NewSite>

/** What the app sends. `create` for a directory with an unfinished setup continues it. */
export const Command = z.discriminatedUnion('type', [
  z.object({ type: z.literal('check') }),
  z.object({ type: z.literal('create'), site: NewSite }),
  z.object({ type: z.literal('start'), dir: Dir }),
  z.object({ type: z.literal('stop') }),
  z.object({ type: z.literal('cancel') }),
])

export type Command = z.infer<typeof Command>

export type FailureCode = 'failed' | 'timeout' | 'exited' | 'port'

/** What the app gets, each with a rising `seq`. Texts are English; the ids and codes are for the app's own. */
export type AppEvent =
  | { type: 'welcome'; run: string; version: string; home: string }
  | { type: 'features'; features: AppFeature[] }
  | { type: 'check'; item: CheckResult }
  | { type: 'checked' }
  | { type: 'plan'; steps: { id: string; title: string }[] }
  | { type: 'step'; id: string; state: 'running' | 'done' }
  | { type: 'output'; text: string }
  | { type: 'stalled'; step: string; seconds: number }
  | { type: 'failed'; step: string; code: FailureCode; message: string }
  | { type: 'cancelled'; step: string }
  | {
      type: 'site'
      state: 'running'
      dir: string
      url: string
      email?: string | undefined
      nextSteps: string[]
    }
  | { type: 'site'; state: 'stopped'; dir: string }

type AppFeature = Pick<
  Feature,
  'name' | 'label' | 'kind' | 'requires' | 'inputs'
>

/** Layers come with the features that need them. */
export const offeredFeatures = (available: Feature[]): AppFeature[] =>
  available
    .filter(({ kind }) => kind !== 'layer')
    .map(({ name, label, kind, requires, inputs }) => ({
      name,
      label,
      kind,
      requires,
      inputs,
    }))
