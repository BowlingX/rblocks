import { File, Film, Image, type LucideProps } from 'lucide-react'

import type { AssetGalleryAssetFragment } from '#gql/graphql.js'

export function AssetCategoryIcon({
  category,
  ...props
}: LucideProps & {
  category: AssetGalleryAssetFragment['category'] | null | undefined
}) {
  if (category === 'image') return <Image {...props} />
  if (category === 'video') return <Film {...props} />
  return <File {...props} />
}
