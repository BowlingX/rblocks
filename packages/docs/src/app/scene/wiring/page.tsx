import type { Metadata } from 'next'

import { SceneWiring } from '@/components/scene/scene-wiring'

export const metadata: Metadata = {
  title: 'Generated form scene',
  robots: { index: false },
}

export default function SceneWiringPage() {
  return <SceneWiring />
}
