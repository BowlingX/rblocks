import { memo } from 'react'

import type { ProductListProps } from '../schemas/product-list.schema'

function ProductCard({
  product,
}: {
  product: ProductListProps['products'][number]['product']
}) {
  if (product.status === 'loading') {
    return (
      <div className="animate-pulse rounded-xl border border-gray-200 p-6">
        <div className="mb-3 h-5 w-40 rounded bg-gray-200" />
        <div className="mb-2 h-4 w-full rounded bg-gray-100" />
        <div className="h-4 w-2/3 rounded bg-gray-100" />
      </div>
    )
  }

  if (product.status === 'error') {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6">
        <p className="font-medium text-red-800">Failed to load product</p>
        <p className="mt-1 text-sm text-red-600">
          {product.error instanceof Error
            ? product.error.message
            : 'Something went wrong'}
        </p>
      </div>
    )
  }

  if (!product.data) return null

  const { name, price, currency, description, inStock } = product.data

  return (
    <div className="rounded-xl border border-gray-200 p-6 transition-shadow hover:shadow-md">
      <div className="mb-2 flex items-start justify-between">
        <h3 className="font-semibold text-gray-900">{name}</h3>
        <span className="font-mono text-lg font-bold">
          {price.toFixed(2)} {currency}
        </span>
      </div>
      <p className="mb-3 text-sm text-gray-600">{description}</p>
      <span
        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
          inStock ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'
        }`}
      >
        {inStock ? 'In Stock' : 'Out of Stock'}
      </span>
    </div>
  )
}

const MemoProduct = memo(ProductCard)

export function ProductList({ title, products }: ProductListProps) {
  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <h2 className="mb-8 text-2xl font-bold">{title}</h2>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {products.map((item, i) => (
          <MemoProduct
            // oxlint-disable-next-line react/no-array-index-key
            key={`${i}-${item.product.input.productId}`}
            product={item.product}
          />
        ))}
      </div>
    </div>
  )
}
