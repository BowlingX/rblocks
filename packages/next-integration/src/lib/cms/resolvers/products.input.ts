import { defineResolverInput, field } from '@rblocks/core/schema'

export interface ProductData {
  name: string
  price: number
  currency: string
  description: string
  inStock: boolean
}

export const productsInput = defineResolverInput<ProductData>()({
  name: 'products',
  input: field.object({
    productId: field.string({ label: 'Product ID' }).default(''),
  }),
})
