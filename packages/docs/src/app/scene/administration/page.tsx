import type { Metadata } from 'next'

import { SceneAdministration } from '@/components/scene/scene-administration'

export const metadata: Metadata = {
  title: 'Administration scene',
  robots: { index: false },
}

export default function SceneAdministrationPage() {
  return <SceneAdministration />
}
