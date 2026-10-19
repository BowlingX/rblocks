import { registerCssNoopLoader } from '#node-css-hook.js'
import { startTelemetry } from '#observability/instrumentation.js'

registerCssNoopLoader()
process.setSourceMapsEnabled(true)
await startTelemetry()
await import('#server.js')
