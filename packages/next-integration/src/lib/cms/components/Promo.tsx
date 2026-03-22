import type { PromoProps } from '../schemas/promo.schema'

export function Promo({ heading, content }: PromoProps) {
  return (
    <section className="mx-auto max-w-4xl px-6 py-12">
      <h2 className="mb-6 text-2xl font-bold text-gray-900">{heading}</h2>
      {content.kind === 'text' && <TextPromo {...content} />}
      {content.kind === 'product' && <ProductPromo product={content.product} />}
    </section>
  )
}

function TextPromo({
  text,
  linkUrl,
  linkLabel,
}: Extract<PromoProps['content'], { kind: 'text' }>) {
  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-8">
      <p className="text-lg text-indigo-900">{text}</p>
      {linkUrl && (
        <a
          href={linkUrl}
          className="mt-4 inline-block font-medium text-indigo-600 hover:text-indigo-500"
        >
          {linkLabel || 'Learn more'} &rarr;
        </a>
      )}
    </div>
  )
}

function ProductPromo({
  product,
}: {
  product?: Extract<PromoProps['content'], { kind: 'product' }>['product']
}) {
  if (product?.status === 'loading') {
    return (
      <div className="animate-pulse rounded-xl border border-gray-200 p-8">
        <div className="mb-3 h-6 w-48 rounded bg-gray-200" />
        <div className="mb-2 h-4 w-full rounded bg-gray-100" />
        <div className="h-4 w-2/3 rounded bg-gray-100" />
      </div>
    )
  }

  if (product?.status === 'error') {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-8">
        <p className="font-medium text-red-800">Failed to load product</p>
      </div>
    )
  }

  if (!product?.data) return null

  const { name, price, currency, description, inStock } = product.data

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-xl font-semibold text-gray-900">{name}</h3>
          <p className="mt-1 text-gray-600">{description}</p>
        </div>
        <span className="text-2xl font-bold text-gray-900">
          {price.toFixed(2)} {currency}
        </span>
      </div>
      <div className="mt-4">
        <span
          className={`inline-block rounded-full px-3 py-1 text-sm font-medium ${
            inStock
              ? 'bg-green-100 text-green-800'
              : 'bg-gray-100 text-gray-500'
          }`}
        >
          {inStock ? 'In Stock' : 'Out of Stock'}
        </span>
      </div>
    </div>
  )
}
