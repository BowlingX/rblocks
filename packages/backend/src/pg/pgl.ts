import { preset } from './graphile-config.js'
import { postgraphile } from 'postgraphile'

export const pgl = postgraphile(preset)
