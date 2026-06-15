// oxlint-disable-next-line import/no-default-export
export default function stripExtensions(source) {
  return source.replaceAll(/(from\s+["'](?!#).*?)(\.js)(['"];?)$/gmu, '$1$3')
}
