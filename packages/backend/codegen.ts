import type { CodegenConfig } from '@graphql-codegen/cli'

const config: CodegenConfig = {
  schema: 'schema.graphql',
  documents: ['__tests__/**/*.ts'],
  ignoreNoDocuments: true,
  generates: {
    './__tests__/gql/': {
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
        },
      },
    },
  },
}

export default config
