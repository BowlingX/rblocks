import { registerCssNoopLoader } from './node-css-hook.js'

registerCssNoopLoader()
process.setSourceMapsEnabled(true)
await import('./server.js')
