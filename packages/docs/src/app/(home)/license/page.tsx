import { LegalPage } from '@/components/legal/legal-page'
import License from '@/components/legal/license.mdx'
import { pageMetadata } from '@/lib/metadata'

export const metadata = pageMetadata({
  title: 'License',
  description:
    'What is open source in reactive blocks, and what applies to the logo and the native apps.',
  path: '/license',
})

export default function LicensePage() {
  return <LegalPage title="License" Text={License} />
}
