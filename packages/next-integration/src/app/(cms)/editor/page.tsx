import '@rblocks/core/style.css'
import { Suspense } from 'react'

import { connection } from 'next/server'

import { serverConfig } from '@/config'
import { resolve } from '@/lib/cms/resolve'

import { CmsApp } from './cms-app'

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
