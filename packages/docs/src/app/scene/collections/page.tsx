import type { Metadata } from 'next'

import { SceneCollections } from '@/components/scene/scene-collections'

export const metadata: Metadata = {
  title: 'Collections scene',
  robots: { index: false },
}

export default function SceneCollectionsPage() {
  return <SceneCollections />
}
