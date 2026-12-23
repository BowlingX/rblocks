import type { StepId } from './steps.ts'

export interface CreatedSite {
  dir: string
  email: string | undefined
  nextSteps: string[]
}

export type Report =
  | { type: 'plan'; steps: StepId[] }
  | { type: 'step'; id: StepId; state: 'running' | 'done' }
  | { type: 'failed'; message: string }
  | { type: 'created'; site: CreatedSite }

/** Tells the app mode that started this process how far it is; silent in a terminal. */
export const report = (message: Report) => void process.send?.(message)
