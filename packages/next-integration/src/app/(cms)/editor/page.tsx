import { serverConfig } from '@/config'
import { resolve } from '@/lib/cms/resolve'

import { CmsApp } from './cms-app'

export default function EditorPage() {
  return <CmsApp baseURL={serverConfig.BLOCKS_BASE_URL} resolve={resolve} />
}
