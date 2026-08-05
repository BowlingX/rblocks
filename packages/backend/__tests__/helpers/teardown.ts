import type { postgraphile } from 'postgraphile'

import { setTimeout as sleep } from 'node:timers/promises'

const STEP_TIMEOUT_MS = 8000

export async function settle(
  label: string,
  action: () => PromiseLike<unknown> | unknown,
  ms = STEP_TIMEOUT_MS,
): Promise<void> {
  try {
    const result = await Promise.race([
      Promise.resolve()
        .then(action)
        .then(() => 'settled' as const),
      sleep(ms, 'timeout' as const, { ref: false }),
    ])
    if (result === 'timeout') {
      console.warn(`[teardown] ${label} did not settle within ${ms}ms`)
    }
  } catch (error) {
    console.warn(`[teardown] ${label} failed`, error)
  }
}

export async function releasePostgraphile(
  pgl: ReturnType<typeof postgraphile>,
): Promise<void> {
  await settle('postgraphile release', () => pgl.release())
  for (const service of pgl.getResolvedPreset().pgServices ?? []) {
    await settle('pg service release', () => service.release?.())
  }
}
