export function createFormatjsSwcPlugin(
  options: { removeDefaultMessage?: boolean } = {},
): [string, Record<string, unknown>] {
  return [
    '@swc/plugin-formatjs',
    {
      idInterpolationPattern: '[sha512:contenthash:base64:6]',
      ast: false,
      removeDefaultMessage: options.removeDefaultMessage ?? false,
    },
  ]
}

export const formatjsSwcPlugin = createFormatjsSwcPlugin()
