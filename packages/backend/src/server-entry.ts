import { registerCssNoopLoader } from './node-css-hook.js'

registerCssNoopLoader()
await import('./server.js')
