import { type ReactNode, Suspense } from 'react'

import { PreviewAccessError } from '@rblocks/core/preview'
import {
  PreviewControls,
  PreviewProvider,
  type PreviewControlsProps,
} from '@rblocks/core/preview/client'

import type { App } from '../define.js'

import { getPreviewSession } from './session.js'

type Props = { app: App } & Pick<
  PreviewControlsProps,
  'position' | 'locale' | 'labels'
>

async function Toolbar({ app, ...props }: Props) {
  let context
  try {
    const session = await getPreviewSession(app)
    if (!session) return null
    context = session.context
  } catch (error) {
    if (!(error instanceof PreviewAccessError)) throw error
    context = null
  }
  return (
    <PreviewControls
      {...props}
      action={app.paths.preview}
      authUrl={new URL('/api/auth', app.env.BLOCKS_BASE_URL).href}
      context={context}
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
