import type { ResolveAction } from '@rblocks/core/cms'
import type { StaticDocument } from '@rblocks/core/cms/static'

import {
  StaticPageRenderer,
  collectStaticExternalData,
} from '@rblocks/core/cms/static'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'

import { appById } from '#apps.js'
import { resolvePreview } from '#preview/resolve.js'

import { DegradedRenderReport } from './degraded.js'

const previewResolvers = new Map<string, ResolveAction>()

export function StaticDocumentBody({
  appId,
  staticDoc,
  scope,
  drafts = false,
}: {
  appId: string
  staticDoc: StaticDocument
  scope: string
  /** Resolves fields with the request's preview settings. */
  drafts?: boolean
}) {
  const {
    componentRegistry,
    resolve: appResolve,
    resolveDocumentHref,
  } = appById(appId)
  const resolve = drafts
    ? getOrCreate(previewResolvers, appId, () =>
        resolvePreview.bind(null, appId),
      )
    : appResolve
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
