import { getFieldMeta } from '@rblocks/core/schema/meta'
import { isPlainObject, noop } from 'es-toolkit'
import * as z from 'zod'

import { blankStringProblems } from './blank-strings.js'
import { issueLines, issuePath } from './issue-lines.js'

function walk(
  written: unknown,
  parsed: unknown,
  trail: (string | number)[],
  out: string[],
): void {
  if (Array.isArray(written) && Array.isArray(parsed)) {
    const shared = Math.min(written.length, parsed.length)
    for (let index = 0; index < shared; index++) {
      trail.push(index)
      walk(written[index], parsed[index], trail, out)
      trail.pop()
    }
    return
  }

  if (!isPlainObject(written) || !isPlainObject(parsed)) return

  for (const key of Object.keys(written)) {
    trail.push(key)
    if (Object.hasOwn(parsed, key)) walk(written[key], parsed[key], trail, out)
    else out.push(trail.join('.'))
    trail.pop()
  }
}

export function droppedKeyPaths(
  written: unknown,
  parsed: unknown,
  base = '',
): string[] {
  const out: string[] = []
  walk(written, parsed, base ? [base] : [], out)
  return out
}

const UNION_NOTE =
  'If a union option declares it, an earlier option matched this value first and dropped the key.'

/** A plain union keeps only the keys of its first matching option, so a nested drop may be a declared key. */
export function withUnionNote(message: string) {
  return `${message} ${UNION_NOTE}`
}

const isRefused = (path: string, refused: readonly string[]) =>
  refused.some((at) => path === at || path.startsWith(`${at}.`))

/** The issues outside the `refused` paths, below `base`. */
export function unrefusedIssues(
  issues: readonly z.core.$ZodIssue[],
  refused: readonly string[],
  base: readonly PropertyKey[] = [],
) {
  return issues.filter((issue) => !isRefused(issuePath(issue, base), refused))
}

/**
 * Key by key, so naming one never demands the schema's other required ones.
 * `lookup` is what differs between schema kinds: a flat shape for document meta
 * and asset metadata, a dot path for component props. `parsed` holds the parsed
 * output of every accepted value, as creation stores it; rich text stays as written.
 * `carry` puts back what a write keeps although its schema does not declare it.
 */
export function patchProblems(
  patch: Record<string, unknown>,
  lookup: (key: string) => z.ZodType | undefined,
  undeclared: (path: string) => string,
  refused: readonly string[] = [],
  carry: (written: unknown, parsed: unknown, key: string) => void = noop,
) {
  const messages: string[] = []
  const parsed: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(patch)) {
    if (isRefused(key, refused)) continue
    const field = lookup(key)
    if (!field) {
      messages.push(undeclared(key))
      continue
    }
    const result = field.safeParse(value)
    if (!result.success) {
      messages.push(
        ...issueLines(unrefusedIssues(result.error.issues, refused, [key]), [
          key,
        ]),
      )
      continue
    }
    carry(value, result.data, key)
    for (const dropped of droppedKeyPaths(value, result.data, key)) {
      messages.push(withUnionNote(undeclared(dropped)))
    }
    messages.push(...blankStringProblems(field, value, key))
    if (!getFieldMeta(field)?.yjs) parsed[key] = result.data
  }

  return { messages, parsed }
}
