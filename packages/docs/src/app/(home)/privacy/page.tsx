import { LegalPage } from '@/components/legal/legal-page'
import Privacy from '@/components/legal/privacy.mdx'
import { legalMetadata } from '@/lib/metadata'

export const metadata = legalMetadata({
  title: 'Privacy',
  description: 'Which personal data this website processes, and your rights.',
  path: '/privacy',
})

export default function PrivacyPage() {
  return <LegalPage title="Privacy" Text={Privacy} />
}
