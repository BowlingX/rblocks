import type { CodegenConfig } from '@graphql-codegen/cli'

const config: CodegenConfig = {
  schema: '../backend/schema.graphql',
  documents: ['src/cms/document-tree/operations.ts'],
  ignoreNoDocuments: true,
  generates: {
    './src/gql/': {
      preset: 'client',
      config: {
        useTypeImports: true,
        emitLegacyCommonJSImports: false,
        scalars: {
          UUID: 'string',
          Datetime: 'string',
          Cursor: 'string',
          Base64EncodedBinary: 'string',
          LTree: 'string',
          JSON: 'unknown',
        },
      },
    },
  },
}

export default config
