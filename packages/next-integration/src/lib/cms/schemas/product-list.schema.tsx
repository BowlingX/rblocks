import { ShoppingBag } from 'lucide-react'
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms'
import { productsInput } from '../resolvers/products.input'

export const productListSchema = defineComponent({
  type: 'productList',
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
