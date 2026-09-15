import { generate } from '@graphql-codegen/cli'
import { writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { printSchema } from 'postgraphile/graphql'

import { createAuth } from '../lib/auth.js'
import { createPgl, releaseDatabase } from '../pg/pgl.js'
import { authPool } from '../pg/pool.js'

const scalars = {
  UUID: 'string',
  Datetime: 'string',
  Cursor: 'string',
  Base64EncodedBinary: 'string',
  BigInt: 'string',
  JSON: 'unknown',
  LTree: 'string',
}

const packageDir = resolve(import.meta.dirname, '../..')

const auth = createAuth(authPool)
await auth.$context
const pgl = createPgl(auth)
const sdl = printSchema(await pgl.getSchema())
await writeFile(join(packageDir, 'schema.graphql'), sdl + '\n')

await generate({
  cwd: packageDir,
  schema: sdl,
  documents: ['__tests__/**/*.ts'],
  ignoreNoDocuments: true,
  generates: {
    './__tests__/gql/': {
      preset: 'client',
      config: {
        useTypeImports: true,
        emitLegacyCommonJSImports: false,
        enumsAsTypes: true,
        scalars,
      },
    },
    './src/gql/types.ts': {
      plugins: ['typescript'],
      config: {
        useTypeImports: true,
        enumsAsTypes: true,
        scalars,
      },
    },
  },
})

await releaseDatabase(pgl)
