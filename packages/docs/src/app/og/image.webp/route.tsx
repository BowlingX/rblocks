import { siteName, tagline } from '@/lib/metadata'
import { previewImage } from '@/lib/og-image'

export const revalidate = false

export function GET() {
  return previewImage({ title: siteName, description: tagline })
}
