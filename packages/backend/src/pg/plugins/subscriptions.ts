import type { Permission } from '@rblocks/core/cms/static'
import type {
  PgCodecWithAttributes,
  PgResource,
} from 'postgraphile/@dataplan/pg'

import { jsonParse, type JSONParseStep } from 'postgraphile/@dataplan/json'
import { context, lambda, listen, type Step } from 'postgraphile/grafast'
import { extendSchema } from 'postgraphile/utils'

import type {
  SubscriptionAssetChangedByIdArgs,
  SubscriptionDocumentContentRestoredArgs,
  SubscriptionDocumentVariantChangedForDocumentArgs,
} from '#gql-types.js'

import { UnauthenticatedError } from '#lib/graphql-errors.js'
import { CONTENT_READ_PERMISSIONS } from '#lib/permissions.js'

import type { AppPgSettings, TypedFieldArgs } from '../types.js'

import { settingsHavePermission } from '../claims.js'
import { subscriptionsTypeDefs } from './subscriptions.typedefs.js'

type Payload = { id: string; event: string }

function assertPermission(
  settings: AppPgSettings | null,
  permission: Permission | readonly Permission[],
) {
  if (!settingsHavePermission(settings, permission)) {
    throw new UnauthenticatedError()
  }
}

const listenTo =
  (resolveTopic: (settings: AppPgSettings | null) => string) => () => {
    const $topic = lambda(context().get('pgSettings'), resolveTopic, true)
    return listen(context().get('pgSubscriber'), $topic, jsonParse)
  }

const subscribe = (
  topic: string,
  permission: Permission | readonly Permission[],
) =>
  listenTo((settings) => {
    assertPermission(settings, permission)
    return topic
  })

// An asset id is enough to fetch the asset, so without `asset_read` only ids in published content are announced.
const subscribeAssetChanged = listenTo((settings) => {
  if (settingsHavePermission(settings, 'asset_read')) return 'asset:all'
  assertPermission(settings, 'content_read_published')
  return 'asset:published'
})

function subscribeForArg<TArgs extends Record<string, string>>(
  template: string,
  argName: keyof TArgs & string,
  permission: Permission | readonly Permission[],
) {
  return (_root: Step, fieldArgs: TypedFieldArgs<TArgs>) => {
    const $arg = fieldArgs.getRaw(argName)
    const $topic = lambda(
      { settings: context().get('pgSettings'), value: $arg },
      ({ settings, value }) => {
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

const subscriptionPlans = {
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
    subscribePlan: subscribe('document_variant:all', CONTENT_READ_PERMISSIONS),
    plan: passthroughPlan,
  },
  documentVariantChangedForDocument: {
    subscribePlan:
      subscribeForArg<SubscriptionDocumentVariantChangedForDocumentArgs>(
        'document_variant:doc:$1',
        'documentId',
        CONTENT_READ_PERMISSIONS,
      ),
    plan: passthroughPlan,
  },
  documentIndexChanged: {
    subscribePlan: subscribe(
      'document_index:changed',
      CONTENT_READ_PERMISSIONS,
    ),
    plan: passthroughPlan,
  },
  documentMetaChanged: {
    subscribePlan: subscribe('document_meta:changed', 'content_read'),
    plan: passthroughPlan,
  },
  documentContentRestored: {
    subscribePlan: subscribeForArg<SubscriptionDocumentContentRestoredArgs>(
      'content_restored:doc:$1',
      'documentId',
      'content_read',
    ),
    plan: passthroughPlan,
  },
  assetChanged: {
    subscribePlan: subscribeAssetChanged,
    plan: passthroughPlan,
  },
  assetChangedById: {
    subscribePlan: subscribeForArg<SubscriptionAssetChangedByIdArgs>(
      'asset:id:$1',
      'assetId',
      'asset_read',
    ),
    plan: passthroughPlan,
  },
  assetTreeChanged: {
    subscribePlan: subscribe('asset_tree:all', 'asset_read'),
    plan: passthroughPlan,
  },
  collectionChanged: {
    subscribePlan: subscribe('collection:changed', CONTENT_READ_PERMISSIONS),
    plan: passthroughPlan,
  },
  siteSchemaChanged: {
    subscribePlan: subscribe('site_schema:changed', CONTENT_READ_PERMISSIONS),
    plan: passthroughPlan,
  },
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
  const asset = r['asset']
  const assetTree = r['asset_tree']
  const collection = r['collection']
  if (!collection) throw new Error('pgResource missing for collection')

  return {
    typeDefs: subscriptionsTypeDefs,
    objects: {
      Subscription: { plans: subscriptionPlans },
      DocumentTreeChangedPayload: {
        plans: makePayloadPlans(documentTree, 'row'),
      },
      SymbolTreeChangedPayload: { plans: makePayloadPlans(symbolTree, 'row') },
      TemplateTreeChangedPayload: {
        plans: makePayloadPlans(templateTree, 'row'),
      },
      PublishChangedPayload: { plans: makePayloadPlans(publish, 'publish') },
      PublishOperationChangedPayload: {
        plans: {
          ...makePayloadPlans(publish, 'publish'),
          affectsVariantOps(event: JSONParseStep<{ variantOps: boolean }>) {
            return event.get('variantOps')
          },
          affectedCollection(
            event: JSONParseStep<{ collection: string | null }>,
          ) {
            return event.get('collection')
          },
        },
      },
      DocumentVariantChangedPayload: {
        plans: makePayloadPlans(documentVariant, 'variant'),
      },
      DocumentContentRestoredPayload: {
        plans: makePayloadPlans(documentVariant, 'variant'),
      },
      DocumentIndexChangedPayload: {
        plans: {
          event(event: JSONParseStep<Payload>) {
            return event.get('event')
          },
        },
      },
      SiteSchemaChangedPayload: {
        plans: {
          revision(event: JSONParseStep<{ revision: string }>) {
            return event.get('revision')
          },
        },
      },
      DocumentMetaChangedPayload: {
        plans: {
          documentId(event: JSONParseStep<{ documentId: string }>) {
            return event.get('documentId')
          },
          variantId(event: JSONParseStep<{ variantId: string }>) {
            return event.get('variantId')
          },
          type(event: JSONParseStep<{ type: string | null }>) {
            return event.get('type')
          },
        },
      },
      AssetChangedPayload: { plans: makePayloadPlans(asset, 'asset') },
      AssetTreeChangedPayload: { plans: makePayloadPlans(assetTree, 'row') },
      CollectionChangedPayload: {
        plans: {
          ...makePayloadPlans(collection, 'collection'),
          itemIds(event: JSONParseStep<Payload & { items: string[] | null }>) {
            return lambda(
              [
                collection.get({ id: event.get('id') }).get('id'),
                event.get('items'),
              ],
              ([readable, items]) => (readable ? items : null),
            )
          },
        },
      },
    },
  }
}, 'SubscriptionsPlugin')
