import type { CodegenConfig } from '@graphql-codegen/cli'

const config: CodegenConfig = {
  schema: '../backend/schema.graphql',
  documents: ['src/**/operations.ts'],
  ignoreNoDocuments: true,
  generates: {
    './src/gql/': {
      preset: 'client',
      // Tool results are serialised untyped, so nothing ever unmasks: masking
      // would only stop a shared selection from being read where it is used.
      presetConfig: { fragmentMasking: false },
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
