import type { ExternalResolverRegistry } from '@rblocks/core/cms'
import { defineResolver } from '@rblocks/core/schema/cms'
import { type ProductData, productsInput } from './products.input'

const MOCK_PRODUCTS: Record<string, ProductData> = {
  'prod-001': {
    name: 'Wireless Headphones',
    price: 89.99,
    currency: 'EUR',
    description:
      'Premium noise-cancelling wireless headphones with 30h battery life.',
    inStock: true,
  },
  'prod-002': {
    name: 'Mechanical Keyboard',
    price: 149.0,
    currency: 'EUR',
    description:
      'Compact 75% layout with hot-swappable switches and RGB backlight.',
    inStock: true,
  },
  'prod-003': {
    name: 'USB-C Hub',
    price: 59.99,
    currency: 'EUR',
    description:
      '7-in-1 hub with HDMI, USB-A, SD card reader, and 100W passthrough.',
    inStock: false,
  },
  'prod-004': {
    name: 'Ergonomic Mouse',
    price: 69.0,
    currency: 'EUR',
    description:
      'Vertical design with adjustable DPI and Bluetooth 5.0 connectivity.',
    inStock: true,
  },
}

export const productsResolver = defineResolver(productsInput, {
  concurrency: 2,
  load: async (inputs) => {
    await new Promise((r) => setTimeout(r, 800))
    return inputs.map((input) => {
      const product = MOCK_PRODUCTS[input.productId]
      return (
        product ??
        ({
          name: 'Unknown Product',
          price: 0,
          currency: 'EUR',
          description: `No product found for ID "${input.productId}".`,
          inStock: false,
        } satisfies ProductData)
      )
    })
  },
})

export const productResolvers: ExternalResolverRegistry = {
  [productsResolver.name]: productsResolver.adapter,
}
