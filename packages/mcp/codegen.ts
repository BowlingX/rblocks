import type { CodegenConfig } from '@graphql-codegen/cli'

const config: CodegenConfig = {
  schema: '../backend/schema.graphql',
  documents: ['src/**/operations.ts'],
  ignoreNoDocuments: true,
  generates: {
    './src/gql/': {
      preset: 'client',
      config: {
        useTypeImports: true,
        emitLegacyCommonJSImports: false,
        enumsAsTypes: true,
        scalars: {
          UUID: 'string',
          Datetime: 'string',
          Cursor: 'string',
          Base64EncodedBinary: 'string',
          BigInt: 'string',
          JSON: 'unknown',
          LTree: 'string',
        },
      },
    },
  },
}

export default config
