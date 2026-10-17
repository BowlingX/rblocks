import { pool } from '@rblocks/backend/pg/pool'

import { DAY } from '#time.js'

/** A stretch of seed work: its window on the database clock and the simulated window it maps to. */
export interface SessionRecord {
  realFrom: string
  realTo: string
  simFrom: string
  simTo: string
}

interface SimulatedTime {
  /** Simulated start, in days from the timeline's start. */
  day: number
  /** Simulated length in hours. */
  hours: number
}

async function databaseNow() {
  const { rows } = await pool.query<{ now: string }>(
    'select clock_timestamp()::text as now',
  )
  return rows[0]!.now
}

/** Records the sessions in order, so their timestamps can later be moved into simulated time. */
export function createClock(startMs: number) {
  const sessions: SessionRecord[] = []
  async function session<T>(at: SimulatedTime, run: () => Promise<T>) {
    const simFrom = startMs + at.day * DAY
    const realFrom = await databaseNow()
    const result = await run()
    sessions.push({
      realFrom,
      realTo: await databaseNow(),
      simFrom: new Date(simFrom).toISOString(),
      simTo: new Date(simFrom + at.hours * 3_600_000).toISOString(),
    })
    return result
  }
  return { sessions, session }
}

export type Clock = ReturnType<typeof createClock>
