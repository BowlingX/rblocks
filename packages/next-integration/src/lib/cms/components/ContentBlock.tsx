import type { ContentBlockProps } from '../schemas/content-block.schema'

export function ContentBlock({ heading, blocks }: ContentBlockProps) {
  return (
    <section className="mx-auto max-w-4xl px-6 py-12">
      <h2 className="mb-8 text-2xl font-bold text-gray-900">{heading}</h2>
      <div className="space-y-6">
        {blocks.map((block, i) => {
          if ('text' in block && block.text)
            // oxlint-disable-next-line react/no-array-index-key
            return <TextBlock key={`text-${i}-${block.text}`} {...block} />
          if ('image' in block && block.image)
            return (
              <ImageBlock
                // oxlint-disable-next-line react/no-array-index-key
                key={`image-${i}-${block.image.input.url}`}
                {...block}
              />
            )
          if ('product' in block && block.product)
            return (
              <ProductBlock
                // oxlint-disable-next-line react/no-array-index-key
                key={`product-${i}-${block.product.input.productId}`}
                {...block}
              />
            )
          return null
        })}
      </div>
    </section>
  )
}

function TextBlock({
  text,
  style,
}: Extract<ContentBlockProps['blocks'][number], { text: string }>) {
  const styles = {
    normal: 'text-gray-700',
    highlight: 'font-medium text-indigo-700 bg-indigo-50 rounded-lg p-4',
    muted: 'text-gray-400 italic',
  }

  return <p className={styles[style ?? 'normal']}>{text}</p>
}

function ImageBlock({
  image,
  caption,
}: Extract<ContentBlockProps['blocks'][number], { image: unknown }>) {
  if (image.status === 'loading') {
    return (
      <div className="animate-pulse">
        <div className="h-48 rounded-lg bg-gray-200" />
      </div>
    )
  }

  if (image.status === 'error' || !image.data) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4">
        <p className="text-sm text-red-600">Failed to load image</p>
      </div>
    )
  }

  return (
    <figure>
      {/* oxlint-disable-next-line nextjs/no-img-element */}
      <img
        src={image.input.url}
        alt={image.data.alt}
        width={image.data.width}
        height={image.data.height}
        className="w-full rounded-lg"
      />
      {caption && (
        <figcaption className="mt-2 text-center text-sm text-gray-500">
          {caption}
        </figcaption>
      )}
    </figure>
  )
}

function ProductBlock({
  product,
}: Extract<ContentBlockProps['blocks'][number], { product: unknown }>) {
  if (product.status === 'loading') {
    return (
      <div className="animate-pulse rounded-lg border border-gray-200 p-6">
        <div className="mb-2 h-5 w-32 rounded bg-gray-200" />
        <div className="h-4 w-full rounded bg-gray-100" />
      </div>
    )
  }

  if (product.status === 'error' || !product.data) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4">
        <p className="text-sm text-red-600">Failed to load product</p>
      </div>
    )
  }

  const { name, price, currency, description, inStock } = product.data

  return (
    <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
      <div>
        <h3 className="font-semibold text-gray-900">{name}</h3>
        <p className="mt-1 text-sm text-gray-600">{description}</p>
        <span
          className={`mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
            inStock
              ? 'bg-green-100 text-green-800'
              : 'bg-gray-100 text-gray-500'
          }`}
        >
          {inStock ? 'In Stock' : 'Out of Stock'}
        </span>
      </div>
      <span className="text-xl font-bold text-gray-900">
        {price.toFixed(2)} {currency}
      </span>
    </div>
  )
}
