const formatjsSwcPlugin = [
  '@swc/plugin-formatjs',
  {
    idInterpolationPattern: '[sha512:contenthash:base64:6]',
    ast: true,
    removeDefaultMessage: process.env.NODE_ENV === 'production',
  },
]

const devImportLoader = {
  loaders:
    process.env.NODE_ENV === 'production'
      ? []
      : ['../../dev-import-loader.mjs'],
}

export function withBlocksCore(config = {}) {
  return {
    agentRules: false,
    ...config,
    experimental: {
      agentUpgrade: false,
      ...config.experimental,
      swcPlugins: [formatjsSwcPlugin],
    },
    turbopack: {
      ...config.turbopack,
      rules: {
        '*.ts': [devImportLoader],
        '*.tsx': [devImportLoader],
        ...config.turbopack?.rules,
      },
    },
    transpilePackages: [
      '@rblocks/core',
      '@rblocks/mcp',
      '@rblocks/native-bridge',
      ...(config.transpilePackages ?? []),
    ],
  }
}
