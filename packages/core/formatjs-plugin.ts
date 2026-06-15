export const formatjsSwcPlugin: [string, Record<string, unknown>] = [
  '@swc/plugin-formatjs',
  {
    idInterpolationPattern: '[sha512:contenthash:base64:6]',
    ast: false,
  },
]
