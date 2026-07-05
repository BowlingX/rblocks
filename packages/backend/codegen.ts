import type { CodegenConfig } from '@graphql-codegen/cli'

const scalars = {
  UUID: 'string',
  Datetime: 'string',
  Cursor: 'string',
  Base64EncodedBinary: 'string',
  BigInt: 'string',
  JSON: 'unknown',
  LTree: 'string',
}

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
}

export default config
