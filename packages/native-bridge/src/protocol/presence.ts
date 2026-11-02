import * as z from 'zod'

import { defineMessages, event } from './catalog.js'
import { colorSchema, idSchema, nonNegativeIntSchema } from './primitives.js'
import { described, named } from './registry.js'

export const remoteUserSchema = named(
  'RemoteUser',
  z.strictObject({
    clientId: described(
      nonNegativeIntSchema,
      'The awareness client id, unique per open connection.',
    ),
    name: z.string(),
    color: colorSchema,
    avatarUrl: z.string().min(1).nullable(),
    kind: described(
      z.enum(['agent', 'machine']).optional(),
      'agent acts for the person name; machine is the OAuth machine client name. Absent for a person.',
    ),
    via: described(
      z.string().optional(),
      'The OAuth client an agent connected through.',
    ),
  }),
  'Another user in the document.',
)

const presenceUserSchema = named(
  'PresenceUser',
  remoteUserSchema.extend({
    editing: described(
      z.array(
        z.strictObject({
          nodeId: idSchema,
          fieldPath: described(
            z.string().min(1).nullable(),
            'Null claims the whole node.',
          ),
        }),
      ),
      'What the user is editing right now.',
    ),
  }),
)

export const presencePageMessages = defineMessages({
  'presence.users': event(
    'The other users in the document, whenever one joins, leaves or changes what they edit.',
    z.strictObject({ users: z.array(presenceUserSchema) }),
  ),
})

export type RemoteUser = z.infer<typeof remoteUserSchema>
export type PresenceUser = z.infer<typeof presenceUserSchema>
