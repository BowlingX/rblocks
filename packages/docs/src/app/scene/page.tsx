import type { Metadata } from 'next'

import { SceneEditor } from '@/components/scene/scene-editor'

export const metadata: Metadata = {
  title: 'Editor scene',
  robots: { index: false },
}

export default function ScenePage() {
  return <SceneEditor />
}
