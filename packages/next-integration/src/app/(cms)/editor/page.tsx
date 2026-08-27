import { Suspense } from 'react'

import type { Metadata } from 'next'

import { connection } from 'next/server'

import { serverConfig } from '@/config'
import { resolve } from '@/lib/cms/resolve'
import { EDITOR_PATH } from '@/lib/paths'

import { CmsApp } from './cms-app'

export const metadata: Metadata = {
  manifest: `${EDITOR_PATH}/manifest.webmanifest`,
  appleWebApp: { capable: true, title: 'Editor' },
}

export default function EditorPage() {
  return (
    <Suspense fallback={null}>
      <EditorContent />
    </Suspense>
  )
}

async function EditorContent() {
  await connection()
  return <CmsApp baseURL={serverConfig.BLOCKS_BASE_URL} resolve={resolve} />
}
