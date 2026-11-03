import { AppPage, appPageMetadata, appPageStaticParams } from '@rblocks/next'

import { app } from '@/rblocks'
import { Editor, McpApp, NativeBridge } from '@/rblocks.client'

export const generateStaticParams = appPageStaticParams
export const generateMetadata = appPageMetadata(app)

export default function Page({ params }: PageProps<'/rblocks/[[...rblocks]]'>) {
  return (
    <AppPage
      app={app}
      editor={Editor}
      mcpApp={McpApp}
      nativeBridge={NativeBridge}
      params={params}
    />
  )
}
