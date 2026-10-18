import type { ResolveAction } from '@rblocks/core/cms'
import type { StaticDocument } from '@rblocks/core/cms/static'

import {
  StaticPageRenderer,
  collectStaticExternalData,
} from '@rblocks/core/cms/static'

import { appById } from '../apps.js'
import { DegradedRenderReport } from './degraded.js'

export function StaticDocumentBody({
  appId,
  staticDoc,
  scope,
  resolve: resolveOverride,
}: {
  appId: string
  staticDoc: StaticDocument
  scope: string
  resolve?: ResolveAction
}) {
  const {
    componentRegistry,
    resolve: appResolve,
    resolveDocumentHref,
  } = appById(appId)
  const resolve = resolveOverride ?? appResolve
  const external = collectStaticExternalData(
    staticDoc,
    componentRegistry,
    resolve,
  )
  return (
    <>
      <StaticPageRenderer
        document={staticDoc}
        registry={componentRegistry}
        resolve={resolve}
        external={external}
        resolveDocumentHref={resolveDocumentHref}
      />
      <DegradedRenderReport appId={appId} external={external} scope={scope} />
    </>
  )
}
