import { type ReactNode, Suspense } from 'react'

import { previewStatus } from '@rblocks/core/preview'
import {
  PreviewProvider,
  type PreviewControlsProps,
} from '@rblocks/core/preview/client'

import type { App } from '#define.js'

import { SitePreviewControls } from '#preview/controls.jsx'
import { getPreviewState } from '#preview/session.js'

type Props = { app: App } & Pick<
  PreviewControlsProps,
  'position' | 'locale' | 'labels'
>

async function Toolbar({ app, ...props }: Props) {
  const state = await getPreviewState(app)
  if (!state) return null
  return (
    <SitePreviewControls
      {...props}
      session={state.session && previewStatus(state.session)}
      action={app.paths.preview}
      authUrl={new URL('/api/auth', app.env.BLOCKS_BASE_URL).href}
    />
  )
}

/** Mount once in the public layout. No preview UI or credential is sent to ordinary visitors. */
export function PreviewToolbar({
  children,
  ...props
}: Props & { children?: ReactNode }) {
  return (
    <PreviewProvider>
      {children}
      <Suspense fallback={null}>
        <Toolbar {...props} />
      </Suspense>
    </PreviewProvider>
  )
}
