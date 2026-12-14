import * as z from 'zod'

import { defineMessages, event } from './catalog.js'
import {
  colorSchema,
  idSchema,
  nonNegativeIntSchema,
  pointSchema,
} from './primitives.js'
import { described, named } from './registry.js'

const actorShape = {
  kind: described(
    z.enum(['agent', 'machine']).optional(),
    'agent acts for the person name; machine is the OAuth machine client name. Absent for a person.',
  ),
  via: described(
    z.string().optional(),
    'The OAuth client an agent connected through.',
  ),
}

export const remoteActorSchema = named(
  'RemoteActor',
  z.strictObject({ name: z.string(), color: colorSchema, ...actorShape }),
  'Who edits: another user, or an agent or machine client acting as one.',
)

export const remoteUserSchema = named(
  'RemoteUser',
  z.strictObject({
    clientId: described(
      nonNegativeIntSchema,
      'The awareness client id, unique per open connection.',
    ),
    avatarUrl: z.string().min(1).nullable(),
    ...remoteActorSchema.shape,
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
          ...actorShape,
        }),
      ),
      'What the user is editing right now, each claim with its actor: an agent editing for the user is named here.',
    ),
  }),
)

const remotePointerSchema = named(
  'RemotePointer',
  z.strictObject({
    clientId: described(
      nonNegativeIntSchema,
      'The awareness client id, unique per open connection.',
    ),
    name: z.string(),
    color: colorSchema,
    point: described(pointSchema, 'In world coordinates.'),
  }),
  "Another user's pointer over the canvas.",
)

export const presencePageMessages = defineMessages({
  'presence.users': event(
    'The other users in the document, whenever one joins, leaves or changes what they edit.',
    z.strictObject({ users: z.array(presenceUserSchema) }),
  ),
  'presence.pointers': event(
    'The pointers of the other users over the canvas, at most once per frame while one moves, to a native that announced pointers.',
    z.strictObject({ pointers: z.array(remotePointerSchema) }),
  ),
})

export type RemoteUser = z.infer<typeof remoteUserSchema>
export type PresenceUser = z.infer<typeof presenceUserSchema>
export type RemotePointer = z.infer<typeof remotePointerSchema>
