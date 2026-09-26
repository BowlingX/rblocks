// oxlint-disable-next-line import/no-default-export
export default function stripExtensions(source) {
  // Turbopack cannot handle .js imports when transpiling (and `extensionAlias` does not exist)
  // see https://github.com/vercel/next.js/issues/82945
  // see https://github.com/vercel/next.js/discussions/32237
  return source.replaceAll(
    /(from\s+["']\.{1,2}\/.*?)(\.js)(['"];?)$/gmu,
    '$1$3',
  )
}
