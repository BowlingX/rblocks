import { resolve } from '@/lib/cms/resolve'

import { CmsApp } from './cms-app'

export default function EditorPage() {
  return <CmsApp resolve={resolve} />
}
