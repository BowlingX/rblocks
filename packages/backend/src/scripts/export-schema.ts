import { writeFileSync } from 'node:fs'
import { postgraphile } from 'postgraphile'
import { printSchema } from 'postgraphile/graphql'

import { preset } from '../pg/graphile-config.js'

const pgl = postgraphile(preset)
const schema = await pgl.getSchema()
const sdl = printSchema(schema)

const outPath = new URL('../../schema.graphql', import.meta.url).pathname
writeFileSync(outPath, sdl + '\n')
console.log(`Schema written to ${outPath}`)

await pgl.release()
