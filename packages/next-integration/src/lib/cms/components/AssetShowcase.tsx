import type { AssetDelivery } from '@rblocks/core/fields'

import type { AssetShowcaseProps } from '../schemas/asset-showcase.schema'

import { AssetImage } from './AssetImage'

type HeroDelivery = NonNullable<NonNullable<AssetShowcaseProps['hero']>['data']>

function DownloadMedia({ delivery }: { delivery: AssetDelivery<unknown> }) {
  if (!delivery.downloadUrl) return null
  return (
    <a href={delivery.downloadUrl} className="text-blue-600 underline">
      {delivery.alt ?? 'Download asset'}
    </a>
  )
}

function AssetMedia({
  delivery,
  sizes,
}: {
  delivery: AssetDelivery<unknown>
  sizes?: string
}) {
  if (delivery.kind === 'image' && delivery.src) {
    return (
      <AssetImage
        delivery={delivery}
        sizes={sizes}
        className="w-full rounded-xl object-cover"
      />
    )
  }
  if (delivery.kind === 'video' && delivery.downloadUrl) {
    return (
      <video
        src={delivery.downloadUrl}
        controls
        aria-label={delivery.alt ?? 'Video'}
        className="w-full rounded-xl"
      >
        <track kind="captions" />
      </video>
    )
  }
  return <DownloadMedia delivery={delivery} />
}

function HeroFigure({ delivery }: { delivery: HeroDelivery }) {
  return (
    <figure>
      <AssetMedia delivery={delivery} sizes="(min-width: 896px) 848px, 100vw" />
      {delivery.meta.copyright ? (
        <figcaption className="mt-2 text-sm text-gray-500">
          © {delivery.meta.copyright}
        </figcaption>
      ) : null}
    </figure>
  )
}

function SingleAsset({ field }: { field: AssetShowcaseProps['hero'] }) {
  if (!field) return null
  if (field.data) return <HeroFigure delivery={field.data} />
  if (field.status === 'loading') {
    return <div className="aspect-[3/2] animate-pulse rounded-xl bg-gray-200" />
  }
  return null
}

export function AssetShowcase({
  title,
  body,
  hero,
  gallery,
}: AssetShowcaseProps) {
  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <h2 className="mb-8 text-2xl font-bold">{title}</h2>

      {body ? <div className="prose prose-gray mb-8">{body}</div> : null}

      <SingleAsset field={hero} />

      {gallery.data && gallery.data.length > 0 && (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {gallery.data.map((delivery) => (
            <AssetMedia
              key={delivery.id}
              delivery={delivery}
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            />
          ))}
        </div>
      )}
    </div>
  )
}
