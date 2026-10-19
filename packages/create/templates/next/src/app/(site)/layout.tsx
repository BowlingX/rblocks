import { PreviewToolbar } from '@rblocks/next'

import { app } from '@/rblocks'

export default function SiteLayout({ children }: LayoutProps<'/'>) {
  return <PreviewToolbar app={app}>{children}</PreviewToolbar>
}
