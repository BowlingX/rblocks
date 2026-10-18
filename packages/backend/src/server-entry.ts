import { registerCssNoopLoader } from '#node-css-hook.js'
import { startTelemetry } from '#observability/instrumentation.js'

registerCssNoopLoader()
process.setSourceMapsEnabled(true)
startTelemetry()
await import('#server.js')
