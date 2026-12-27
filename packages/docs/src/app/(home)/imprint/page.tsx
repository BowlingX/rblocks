import Imprint from '@/components/legal/imprint.mdx'
import { LegalPage } from '@/components/legal/legal-page'
import { legalMetadata } from '@/lib/metadata'

export const metadata = legalMetadata({
  title: 'Imprint',
  description: 'Who is responsible for this website and how to reach them.',
  path: '/imprint',
})

export default function ImprintPage() {
  return <LegalPage title="Imprint" Text={Imprint} />
}
