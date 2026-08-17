import type { StaticDocument } from '@rblocks/core/cms/static'

import {
  StaticPageRenderer,
  collectStaticExternalData,
} from '@rblocks/core/cms/static'

import { componentRegistry } from '@/lib/cms/registry'
import { resolve } from '@/lib/cms/resolve'
import { linkHref } from '@/lib/cms/routing'

import { DegradedRenderReport } from './degraded-report'

export function StaticDocumentBody({
  staticDoc,
  scope,
}: {
  staticDoc: StaticDocument
  scope: string
}) {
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
        resolveDocumentHref={linkHref}
      />
      <DegradedRenderReport external={external} scope={scope} />
    </>
  )
}
