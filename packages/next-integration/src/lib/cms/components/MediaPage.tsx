import type { MediaPageProps } from '../schemas/media-page.schema'

export function MediaPage({ title, cover, info, gallery }: MediaPageProps) {
  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <h2 className="mb-8 text-2xl font-bold">{title}</h2>

      <CoverImage cover={cover} />
      <ClockInfo clock={info.clock} />

      {gallery.length > 0 && (
        <div className="mt-8">
          <h3 className="mb-4 text-lg font-semibold text-gray-700">Gallery</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((item, i) => (
              <GalleryItem
                // oxlint-disable-next-line react/no-array-index-key
                key={`${i}-${item.image.input.url}`}
                image={item.image}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function CoverImage({ cover }: { cover: MediaPageProps['cover'] }) {
  if (cover.status === 'loading') {
    return (
      <div className="animate-pulse rounded-xl bg-gray-200">
        <div className="aspect-[3/2]" />
      </div>
    )
  }

  if (cover.status === 'error') {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6">
        <p className="font-medium text-red-800">Failed to load cover image</p>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl">
      {/* oxlint-disable-next-line nextjs/no-img-element */}
      <img
        src={cover.input.url}
        alt={cover.data?.alt ?? ''}
        className="aspect-[3/2] w-full object-cover"
      />
      {cover.data && (
        <p className="mt-2 text-sm text-gray-500">
          {cover.data.alt} ({cover.data.width}&times;{cover.data.height})
        </p>
      )}
    </div>
  )
}

function ClockInfo({ clock }: { clock: MediaPageProps['info']['clock'] }) {
  if (clock.status === 'loading') {
    return (
      <div className="mt-4 animate-pulse">
        <div className="h-5 w-48 rounded bg-gray-200" />
      </div>
    )
  }

  if (clock.status === 'error') {
    return <p className="mt-4 text-sm text-red-600">Could not load time info</p>
  }

  if (!clock.data) return null

  return (
    <div className="mt-4 flex items-center gap-3 text-sm text-gray-600">
      <span className="font-mono text-lg">{clock.data.time}</span>
      <span>
        {clock.data.timezone} (UTC{clock.data.offset >= 0 ? '+' : ''}
        {clock.data.offset})
      </span>
    </div>
  )
}

function GalleryItem({
  image,
}: {
  image: MediaPageProps['gallery'][number]['image']
}) {
  if (image.status === 'loading') {
    return (
      <div className="animate-pulse rounded-lg bg-gray-200">
        <div className="aspect-square" />
      </div>
    )
  }

  if (image.status === 'error') {
    return (
      <div className="flex aspect-square items-center justify-center rounded-lg border border-red-200 bg-red-50">
        <p className="text-sm text-red-600">Failed to load</p>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-lg">
      {/* oxlint-disable-next-line nextjs/no-img-element */}
      <img
        src={image.input.url}
        alt={image.data?.alt ?? ''}
        className="aspect-square w-full object-cover"
      />
      {image.data && (
        <p className="mt-1 text-xs text-gray-500">{image.data.alt}</p>
      )}
    </div>
  )
}
