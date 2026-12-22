import type { Metadata } from 'next'

import { SceneAssets } from '@/components/scene/scene-assets'

export const metadata: Metadata = {
  title: 'Assets scene',
  robots: { index: false },
}

export default function SceneAssetsPage() {
  return <SceneAssets />
}
