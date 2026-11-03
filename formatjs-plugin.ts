import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

const FORMATJS_SWC_PLUGIN = require.resolve('@swc/plugin-formatjs')

export function createFormatjsSwcPlugin({
  removeDefaultMessage = false,
  ast = false,
}: { removeDefaultMessage?: boolean; ast?: boolean } = {}): [
  string,
  Record<string, unknown>,
] {
  return [
    FORMATJS_SWC_PLUGIN,
    {
      idInterpolationPattern: '[sha512:contenthash:base64:6]',
      ast,
      removeDefaultMessage,
    },
  ]
}

export const formatjsSwcPlugin = createFormatjsSwcPlugin()
