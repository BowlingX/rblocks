import { PROTOCOL_VERSION } from '../version.js'
import { goldenFixtures } from './golden.js'
import { protocolJsonSchema } from './json-schema.js'

export const SCHEMA_FILE = 'protocol.schema.json'

/** Where the fixtures of every version live, relative to the package. */
export const FIXTURES_ROOT = 'protocol/fixtures'

/** Where the fixtures of the current version live, relative to the package. */
export const FIXTURE_DIR = `${FIXTURES_ROOT}/v${PROTOCOL_VERSION.major}.${PROTOCOL_VERSION.minor}`

/** Every generated file, relative to the package, with its JSON content. */
export function protocolArtifacts(): Record<string, unknown> {
  const fixtures = Object.entries(goldenFixtures()).map(([name, envelope]) => [
    `${FIXTURE_DIR}/${name}.json`,
    envelope,
  ])
  return Object.fromEntries([[SCHEMA_FILE, protocolJsonSchema()], ...fixtures])
}
