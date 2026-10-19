import { registerCssNoopLoader } from '#node-css-hook.js'
import {
  startTelemetry,
  shutdownTelemetry,
} from '#observability/instrumentation.js'

registerCssNoopLoader()
process.setSourceMapsEnabled(true)
await startTelemetry()
try {
  await import('#cli.js')
} finally {
  await shutdownTelemetry()
}
