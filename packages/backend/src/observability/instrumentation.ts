import type { NodeSDK } from '@opentelemetry/sdk-node'

import { initializeLogging, flushLogs, logger } from '@rblocks/core/logger'
import { tracesConfigured } from '@rblocks/core/observability/env'

import { telemetryConfig } from '#observability/env.js'

const key = Symbol.for('@rblocks/backend-telemetry')
interface TelemetryState {
  sdk?: NodeSDK
  started: boolean
  shutdown?: Promise<void>
}
const shared = globalThis as typeof globalThis & { [key]?: TelemetryState }
const state = (shared[key] ??= { started: false })

export async function startTelemetry() {
  initializeLogging(telemetryConfig)
  if (state.started) return
  state.started = true
  if (!tracesConfigured(telemetryConfig)) return
  const { startTracing } = await import('#observability/sdk.js')
  state.sdk = await startTracing()
}

export function shutdownTelemetry(): Promise<void> {
  return (state.shutdown ??= (async () => {
    try {
      await state.sdk?.shutdown()
    } catch (error) {
      logger.warn({ err: error, component: 'otel' }, 'Telemetry flush failed')
    } finally {
      await flushLogs()
    }
  })())
}
