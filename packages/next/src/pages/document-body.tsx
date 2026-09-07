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
}: {
  appId: string
  staticDoc: StaticDocument
  scope: string
}) {
  const { componentRegistry, resolve, resolveDocumentHref } = appById(appId)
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
