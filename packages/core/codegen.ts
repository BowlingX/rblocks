import type { CodegenConfig } from '@graphql-codegen/cli'

const scalars = {
  UUID: 'string',
  Datetime: 'string',
  Cursor: 'string',
  Base64EncodedBinary: 'string',
  BigInt: 'string',
  LTree: 'string',
  JSON: 'unknown',
}

const config: CodegenConfig = {
  schema: '../backend/schema.graphql',
  documents: [
    'src/cms/asset-tree/operations.ts',
    'src/cms/cache-invalidation/operations.ts',
    'src/cms/collections/operations.ts',
    'src/cms/assets/gallery/operations.ts',
    'src/cms/assets/upload/operations.ts',
    'src/cms/document-tree/operations.ts',
    'src/cms/document-variants/operations.ts',
    'src/cms/index-spec/operations.ts',
    'src/cms/preview/operations.ts',
    'src/cms/publish/operations.ts',
    'src/cms/references/operations.ts',
    'src/cms/resolvers/operations.ts',
    'src/cms/restore/operations.ts',
    'src/cms/static/operations.ts',
    'src/cms/symbol-tree/operations.ts',
    'src/cms/template-tree/operations.ts',
    'src/cms/tree-core/operations.ts',
    'src/content/collections/operations.ts',
    'src/content/documents/operations.ts',
    'src/fields/asset/operations.ts',
    'src/app/admin/operations.ts',
    'src/app/auth/sso/operations.ts',
    'src/app/settings/apps/operations.ts',
    'src/app/settings/profile/operations.ts',
  ],
  ignoreNoDocuments: true,
  generates: {
    './src/gql/': {
      preset: 'client',
      config: {
        useTypeImports: true,
        importExtension: '.js',
        nonOptionalTypename: true,
        skipTypeNameForRoot: true,
        enumsAsTypes: true,
        scalars,
      },
    },
    './src/gql/types.ts': {
      plugins: ['typescript'],
      config: { useTypeImports: true, enumsAsTypes: true, scalars },
    },
    './src/cms/static/__mocks__/msw.ts': {
      plugins: ['./codegen-msw-plugin.ts'],
      config: {
        link: { name: 'blocks', endpoint: '/api/graphql' },
        documentsModule: '#gql/graphql.js',
        unmaskedModule: './unmasked.js',
      },
    },
  },
}

export default config
