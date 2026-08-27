import type { SchemaRegistry } from '@rblocks/core/cms'

import { z } from 'zod'

import { projectSchemaRegistry } from '#registry/project-schema.js'

import { recordingClient } from './tool-harness.js'

const schemaRegistry = {
  hero: {
    type: 'hero',
    displayLabel: 'Hero',
    props: z.object({ title: z.string().optional() }),
    defaultValues: () => ({ title: 'Seeded title' }),
    externalFields: [],
  },
  slider: {
    type: 'slider',
    props: z.object({}),
    slots: { slides: { allowedTypes: [{ type: 'hero' }] } },
    defaultSlots: { slides: [{ type: 'hero' }, { type: 'hero' }] },
    externalFields: [],
  },
} as unknown as SchemaRegistry

/** An edit context over a recording client, for tools that run the edit pipeline. */
export function editContext() {
  const client = recordingClient()
  return {
    client,
    ctx: {
      gql: client.gql,
      components: projectSchemaRegistry(schemaRegistry),
      schemaRegistry,
      documentTypes: [],
      documentTypeRegistry: {},
    },
  }
}
