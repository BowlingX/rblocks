import type { Document, ToStringOptions, YAMLSeq } from 'yaml'

import { messageOf, UsageError } from '@rblocks/cli-kit'
import { isSeq, parseDocument } from 'yaml'

import type { Feature } from './features.ts'

import { Strings } from './manifest.ts'

type Manifest = Record<string, unknown>

interface Entry {
  section: string
  key: string
  value: string
}

const entriesOf = ({ packageJson }: Feature): Entry[] =>
  Object.entries(packageJson).flatMap(([section, values]) =>
    Object.entries(values).map(([key, value]) => ({ section, key, value })),
  )

const sectionOf = (manifest: Manifest, section: string) =>
  Strings.parse(manifest[section] ?? {})

function isOpen(manifest: Manifest, template: Manifest, entry: Entry) {
  const { section, key, value } = entry
  if (section !== 'scripts') {
    return !['dependencies', 'devDependencies'].some(
      (name) => key in sectionOf(manifest, name),
    )
  }
  const current = sectionOf(manifest, section)[key]
  return (
    current !== value &&
    (current === undefined || current === sectionOf(template, section)[key])
  )
}

function sorted(record: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(record).toSorted(([a], [b]) => a.localeCompare(b)),
  )
}

function withEntry(manifest: Manifest, { section, key, value }: Entry) {
  const values = { ...sectionOf(manifest, section), [key]: value }
  return {
    ...manifest,
    [section]: section === 'scripts' ? values : sorted(values),
  }
}

/** A script changed from the template stays and comes back as a manual step; an installed dependency keeps its version. */
export function mergeManifest(
  source: string,
  templateSource: string,
  features: Feature[],
  packageManager?: string,
) {
  const original = JSON.parse(source) as Manifest
  const template = JSON.parse(templateSource) as Manifest
  const entries = features.flatMap((feature) => entriesOf(feature))
  const merged = entries
    .filter((entry) => isOpen(original, template, entry))
    .reduce((manifest, entry) => withEntry(manifest, entry), original)
  const result =
    packageManager && !original['packageManager']
      ? { ...merged, packageManager }
      : merged
  const indent = /^[ \t]+/mu.exec(source)?.[0] ?? '  '
  const scripts = sectionOf(merged, 'scripts')
  return {
    contents:
      result === original
        ? source
        : `${JSON.stringify(result, null, indent)}\n`,
    manual: entries
      .filter(
        ({ section, key, value }) =>
          section === 'scripts' && scripts[key] !== value,
      )
      .map(
        ({ key, value }) =>
          `Make your own "${key}" script in package.json do this too: ${value}`,
      ),
  }
}

export type Leaf = [path: string[], value: unknown]

function leavesOf(value: unknown, path: string[] = []): Leaf[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return [[path, value]]
  }
  return Object.entries(value).flatMap(([key, item]) =>
    leavesOf(item, [...path, key]),
  )
}

function addItems(list: YAMLSeq, items: unknown[]) {
  const present = list.toJSON() as unknown[]
  const missing = items.filter((item) => !present.includes(item))
  for (const item of missing) list.add(item)
  return missing.length > 0
}

function setLeaf(document: Document, [path, value]: Leaf) {
  const current = document.getIn(path)
  if (isSeq(current) && Array.isArray(value)) return addItems(current, value)
  if (document.hasIn(path)) return false
  for (const depth of path.keys()) {
    const parent = path.slice(0, depth)
    if (depth > 0 && document.hasIn(parent) && !document.getIn(parent)) {
      document.setIn(parent, document.createNode({}))
    }
  }
  document.setIn(path, value)
  return true
}

export function extendYaml(
  file: string,
  source: string,
  style: ToStringOptions,
  leavesFor: (document: Document) => Leaf[],
) {
  const document = parseDocument(source)
  try {
    const [error] = document.errors
    if (error) throw error
    const changes = leavesFor(document).map((leaf) => setLeaf(document, leaf))
    return changes.includes(true)
      ? document.toString({ lineWidth: 0, ...style })
      : source
  } catch (error) {
    throw new UsageError(
      `Nothing was changed, because ${file} cannot be extended: ${messageOf(error)}`,
    )
  }
}

export const mergePnpmWorkspace = (source: string, features: Feature[]) =>
  extendYaml('pnpm-workspace.yaml', source, {}, () =>
    features.flatMap(({ pnpmWorkspace }) => leavesOf(pnpmWorkspace)),
  )
