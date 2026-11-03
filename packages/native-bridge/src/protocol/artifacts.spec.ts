import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'

import {
  FIXTURE_DIR,
  FIXTURES_ROOT,
  MAJOR_PREFIX,
  protocolArtifacts,
  SCHEMA_FILE,
} from './__fixtures__/artifacts.js'
import {
  nativeEnvelopeSchema,
  pageEnvelopeSchema,
} from './__fixtures__/envelope-schemas.js'

type JsonNode = { [key: string]: unknown }

const root = path.resolve(import.meta.dirname, '../..')
const fixturesRoot = path.join(root, FIXTURES_ROOT)

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(path.join(root, file), 'utf8'))
}

const written = JSON.stringify(protocolArtifacts())
const generated = JSON.parse(written) as Record<string, unknown>
const schema = generated[SCHEMA_FILE] as JsonNode & { $defs: JsonNode }

function nodesOf(value: unknown): JsonNode[] {
  if (Array.isArray(value)) return value.flatMap(nodesOf)
  if (typeof value !== 'object' || value === null) return []
  return [value as JsonNode, ...Object.values(value).flatMap(nodesOf)]
}

const nodes = nodesOf(schema)
const objects = nodes.filter((node) => node['type'] === 'object')

const fixtureDirs = readdirSync(fixturesRoot)
const sameMajor = fixtureDirs.filter((dir) => dir.startsWith(MAJOR_PREFIX))

const fixturesOf = (dir: string) =>
  readdirSync(path.join(fixturesRoot, dir)).map((file) => [dir, file])

it('match what pnpm protocol:generate writes', () => {
  const committed = Object.keys(generated).map((file) => [file, readJson(file)])
  expect(Object.fromEntries(committed)).toEqual(generated)
})

it('hold no fixture the generator does not write', () => {
  const files = readdirSync(path.join(root, FIXTURE_DIR)).map(
    (file) => `${FIXTURE_DIR}/${file}`,
  )
  expect(files.toSorted()).toEqual(
    Object.keys(generated)
      .filter((file) => file !== SCHEMA_FILE)
      .toSorted(),
  )
})

it('keep only the fixtures of the current major', () => {
  expect(fixtureDirs).toEqual(sameMajor)
})

it.each(sameMajor.flatMap(fixturesOf))('still parse %s/%s', (dir, file) => {
  const envelope = readJson(`${FIXTURES_ROOT}/${dir}/${file}`)
  const parses = [pageEnvelopeSchema, nativeEnvelopeSchema].map(
    (envelopeSchema) => envelopeSchema.safeParse(envelope).success,
  )
  expect(parses).toContain(true)
})

it('close every object with properties', () => {
  const open = objects.filter(
    (node) => 'properties' in node && node['additionalProperties'] !== false,
  )
  expect(open).toEqual([])
})

it('declare the values of every map', () => {
  const undeclared = objects.filter(
    (node) => !('properties' in node) && !('additionalProperties' in node),
  )
  expect(undeclared).toEqual([])
})

it('resolve every reference', () => {
  const missing = nodes
    .map((node) => node['$ref'])
    .filter((ref): ref is string => typeof ref === 'string')
    .filter((ref) => !(ref.replace('#/$defs/', '') in schema.$defs))
  expect(missing).toEqual([])
})
