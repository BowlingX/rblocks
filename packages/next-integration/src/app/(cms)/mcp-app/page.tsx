import type { Metadata } from 'next'

import { resolve } from '@/lib/cms/resolve'

import { McpAppMount } from './mcp-app-mount'

export const metadata: Metadata = {
  title: 'Preview',
  robots: { index: false, follow: false },
}

export default function McpAppPage() {
  return <McpAppMount resolve={resolve} />
}
