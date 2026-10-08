const MAX_HOVER_LENGTH = 500
const LEADING_MEMBERS = 3
const OBJECT_BODY = /(?<=\{\n)(?: {4}.*\n)+(?=\})/gu
const MEMBER_START = /(?=^ {4}[^\s})\]])/mu

const LEADING_MODIFIER = /^\([\w-]+\)\s+/gmu
const IMPORT_STATEMENT = /\nimport .*$/u
const INTERFACE_NAMESPACE = /^(?:interface|namespace) \w+$/gmu
const TYPE_LIKE = /^[A-Z]\w*(?:<[^>]*>)?:/u
const FUNCTION_LIKE = /^\w*\(/u

function collapseMembers(body: string) {
  const members = body.split(MEMBER_START)
  const hidden = members.length - LEADING_MEMBERS - 1
  if (hidden < 1) return body
  return [
    ...members.slice(0, LEADING_MEMBERS),
    `    ... ${hidden} more ...;\n`,
    members.at(-1),
  ].join('')
}

/** Twoslash hover text with TypeScript's quick info truncation, which `fumadocs-twoslash` 4 skips. */
export function processHoverInfo(info: string) {
  const truncated =
    info.length > MAX_HOVER_LENGTH
      ? info.replace(OBJECT_BODY, collapseMembers)
      : info
  const content = truncated
    .replace(LEADING_MODIFIER, '')
    .replace(IMPORT_STATEMENT, '')
    .replace(INTERFACE_NAMESPACE, '')
    .trim()
  if (TYPE_LIKE.test(content)) return `type ${content}`
  if (FUNCTION_LIKE.test(content)) return `function ${content}`
  return content
}
