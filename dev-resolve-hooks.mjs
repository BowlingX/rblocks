import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'

const PACKAGES = pathToFileURL(`${import.meta.dirname}/packages/`).href
const RELATIVE_JS = /^\.{1,2}\/.*\.js$/u

function isSource(url) {
  return (
    url?.startsWith(PACKAGES) &&
    url.slice(PACKAGES.length).split('/')[1] === 'src'
  )
}

function sourceOf(specifier, parentURL) {
  return RELATIVE_JS.test(specifier) &&
    !existsSync(new URL(specifier, parentURL))
    ? specifier.replace(/\.js$/u, '.ts')
    : specifier
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    const fromSource = isSource(context.parentURL)
    if (!fromSource && !specifier.startsWith('@rblocks/')) {
      return nextResolve(specifier, context)
    }
    return nextResolve(
      fromSource ? sourceOf(specifier, context.parentURL) : specifier,
      { ...context, conditions: [...context.conditions, 'development'] },
    )
  },
})
