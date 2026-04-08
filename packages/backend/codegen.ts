import type { CodegenConfig } from '@graphql-codegen/cli'

const config: CodegenConfig = {
  schema: 'schema.graphql',
  documents: ['__tests__/**/*.ts', 'src/**/*.ts'],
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
        },
      },
    },
  },
}

export default config
