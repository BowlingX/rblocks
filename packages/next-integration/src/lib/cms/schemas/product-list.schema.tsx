import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { ShoppingBag } from 'lucide-react'

import { productsInput } from '../resolvers/products.input'

export const productListSchema = defineComponent({
  type: 'productList',
  displayLabel: 'Product List',
  treeIcon: <ShoppingBag />,
  props: field.object({
    title: field.string({ label: 'Title' }),
    products: field.array(
      field.object({
        product: field.external(productsInput),
      }),
    ),
  }),
  defaultValues: () => ({
    title: '',
    products: [
      {
        product: {
          productId: 'abc',
        },
      },
    ],
  }),
})

export type ProductListProps = PropsOf<typeof productListSchema>
