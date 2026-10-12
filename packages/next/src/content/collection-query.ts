import {
  createCollectionResolver,
  declaredIn,
} from '@rblocks/core/cms/resolvers'

import type { App } from '../define.js'

import { appById } from '../apps.js'
import { cachedCollectionQueries, propsConfigOf } from './collections.js'

const declaredByApp = new WeakMap<App, ReturnType<typeof declaredIn>>()

function declared(app: App) {
  let check = declaredByApp.get(app)
  if (!check) {
    check = declaredIn([
      ...Object.values(app.schemaRegistry),
      ...Object.values(app.documentTypeRegistry),
    ])
    declaredByApp.set(app, check)
  }
  return check
}

/** The resolver of the app's `collectionQuery` and `collectionPick` fields: it reads live items through the cached content API, and only for fields the app declares. */
export function collectionQueryResolver(appId: string) {
  return createCollectionResolver({
    collection: (name) => appById(appId).collections[name],
    read: (queries) => cachedCollectionQueries(appId, queries) as never,
    props: propsConfigOf(appId, 'items of a collection field'),
    declared: (config) => declared(appById(appId))(config),
  })
}
