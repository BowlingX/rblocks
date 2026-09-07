import { AppPage, appPageMetadata, appPageStaticParams } from '@rblocks/next'

import { app } from '@/rblocks'
import { Editor, McpApp } from '@/rblocks.client'

interface Props {
  params: Promise<{ rblocks?: string[] }>
}

export const generateStaticParams = appPageStaticParams
export const generateMetadata = appPageMetadata(app)

export default function Page({ params }: Props) {
  return <AppPage app={app} editor={Editor} mcpApp={McpApp} params={params} />
}
