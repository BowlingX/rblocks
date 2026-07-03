import type { Permission } from '@rblocks/core/cms/static'
import type {
  PgCodecWithAttributes,
  PgResource,
} from 'postgraphile/@dataplan/pg'

import { jsonParse, type JSONParseStep } from 'postgraphile/@dataplan/json'
import {
  context,
  lambda,
  listen,
  type FieldArgs,
  type Step,
} from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'

import type { AppPgSettings } from '../types.js'

import { UnauthenticatedError } from '../../lib/graphql-errors.js'
import {
  claimHasPermission,
  CONTENT_READ_PERMISSIONS,
} from '../../lib/permissions.js'

type Payload = { id: string; event: string }

function assertPermission(
  settings: AppPgSettings | null,
  permission: Permission | readonly Permission[],
) {
  const permissions = typeof permission === 'string' ? [permission] : permission
  const claim = settings?.['jwt.claims.permissions']
  if (!permissions.some((p) => claimHasPermission(claim, p))) {
    throw new UnauthenticatedError()
  }
}

const subscribe =
  (topic: string, permission: Permission | readonly Permission[]) => () => {
    const pgSubscriber = context().get('pgSubscriber')
    const $topic = lambda(
      context().get('pgSettings'),
      (settings: AppPgSettings | null): string => {
        assertPermission(settings, permission)
        return topic
      },
      true,
    )
    return listen(pgSubscriber, $topic, jsonParse)
  }

function subscribeForArg(
  template: string,
  argName: string,
  permission: Permission | readonly Permission[],
) {
  return (_root: Step, fieldArgs: FieldArgs) => {
    const $arg = fieldArgs.getRaw(argName)
    const $topic = lambda(
      { settings: context().get('pgSettings'), value: $arg },
      ({ settings, value }): string => {
        assertPermission(settings, permission)
        return template.replace('$1', value)
      },
      true,
    )
    const pgSubscriber = context().get('pgSubscriber')
    return listen(pgSubscriber, $topic, jsonParse)
  }
}

const passthroughPlan = (e: JSONParseStep<Payload>) => e

function makePayloadPlans<R extends PgResource<string, PgCodecWithAttributes>>(
  resource: R | undefined,
  fieldName: string,
) {
  if (!resource) throw new Error(`pgResource missing for ${fieldName}`)
  return {
    event(event: JSONParseStep<Payload>) {
      return event.get('event')
    },
    id(event: JSONParseStep<Payload>) {
      return event.get('id')
    },
    [fieldName](event: JSONParseStep<Payload>) {
      return resource.get({ id: event.get('id') })
    },
  }
}

// SQL trigger `app_private.tg__graphql_subscription` fires pg_notify with
// `{event, id}`; this plugin listens, resolves the row via the resource's
// PK selector, and lets per-row RLS apply on the resolved fields.
export const SubscriptionsPlugin = extendSchema((build) => {
  const r = build.input.pgRegistry.pgResources
  const documentTree = r['document_tree']
  const symbolTree = r['symbol_tree']
  const templateTree = r['template_tree']
  const documentVariant = r['document_variant']
  const publish = r['publish']
  const publishOperation = r['publish_operation']

  return {
    typeDefs: gql`
      type DocumentTreeChangedPayload {
        event: String!
        id: UUID
        row: DocumentTree
      }
      type SymbolTreeChangedPayload {
        event: String!
        id: UUID
        row: SymbolTree
      }
      type TemplateTreeChangedPayload {
        event: String!
        id: UUID
        row: TemplateTree
      }
      type PublishChangedPayload {
        event: String!
        id: UUID
        publish: Publish
      }
      type PublishOperationChangedPayload {
        event: String!
        id: UUID
        operation: PublishOperation
      }
      type DocumentVariantChangedPayload {
        event: String!
        id: UUID
        variant: DocumentVariant
      }
      type DocumentContentRestoredPayload {
        event: String!
        id: UUID
        variant: DocumentVariant
      }

      extend type Subscription {
        """
        Event stream for document_tree rows (insert/update/delete).
        """
        documentTreeChanged: DocumentTreeChangedPayload

        """
        Event stream for symbol_tree rows (insert/update/delete).
        """
        symbolTreeChanged: SymbolTreeChangedPayload

        """
        Event stream for template_tree rows (insert/update/delete).
        """
        templateTreeChanged: TemplateTreeChangedPayload

        """
        Event stream for publish status changes.
        """
        publishChanged: PublishChangedPayload

        """
        Event stream for publish_operation rows.
        """
        publishOperationChanged: PublishOperationChangedPayload

        """
        Global event stream for document_variant lifecycle (create / update /
        delete).
        """
        documentVariantChanged: DocumentVariantChangedPayload

        """
        Event stream for document_variant lifecycle scoped to a single
        document.
        """
        documentVariantChangedForDocument(
          documentId: UUID!
        ): DocumentVariantChangedPayload

        """
        Signal that a content restore landed for a document.
        """
        documentContentRestored(
          documentId: UUID!
        ): DocumentContentRestoredPayload
      }
    `,
    objects: {
      Subscription: {
        plans: {
          documentTreeChanged: {
            subscribePlan: subscribe('document_tree:all', 'content_read'),
            plan: passthroughPlan,
          },
          symbolTreeChanged: {
            subscribePlan: subscribe('symbol_tree:all', 'content_read'),
            plan: passthroughPlan,
          },
          templateTreeChanged: {
            subscribePlan: subscribe('template_tree:all', 'content_read'),
            plan: passthroughPlan,
          },
          publishChanged: {
            subscribePlan: subscribe('publish:all', 'publish_read'),
            plan: passthroughPlan,
          },
          publishOperationChanged: {
            subscribePlan: subscribe('publish_operation:all', 'publish_read'),
            plan: passthroughPlan,
          },
          documentVariantChanged: {
            subscribePlan: subscribe(
              'document_variant:all',
              CONTENT_READ_PERMISSIONS,
            ),
            plan: passthroughPlan,
          },
          documentVariantChangedForDocument: {
            subscribePlan: subscribeForArg(
              'document_variant:doc:$1',
              'documentId',
              CONTENT_READ_PERMISSIONS,
            ),
            plan: passthroughPlan,
          },
          documentContentRestored: {
            subscribePlan: subscribeForArg(
              'content_restored:doc:$1',
              'documentId',
              'content_read',
            ),
            plan: passthroughPlan,
          },
        },
      },
      DocumentTreeChangedPayload: {
        plans: makePayloadPlans(documentTree, 'row'),
      },
      SymbolTreeChangedPayload: { plans: makePayloadPlans(symbolTree, 'row') },
      TemplateTreeChangedPayload: {
        plans: makePayloadPlans(templateTree, 'row'),
      },
      PublishChangedPayload: { plans: makePayloadPlans(publish, 'publish') },
      PublishOperationChangedPayload: {
        plans: makePayloadPlans(publishOperation, 'operation'),
      },
      DocumentVariantChangedPayload: {
        plans: makePayloadPlans(documentVariant, 'variant'),
      },
      DocumentContentRestoredPayload: {
        plans: makePayloadPlans(documentVariant, 'variant'),
      },
    },
  }
}, 'SubscriptionsPlugin')
