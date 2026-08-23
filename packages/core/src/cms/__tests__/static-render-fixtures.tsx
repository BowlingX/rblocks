import type { PropsOf } from '#schema'

import { defineComponent, defineResolverInput, field } from '#schema'

export const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
})

export function TextComponent({ content }: PropsOf<typeof textSchema>) {
  return <p data-testid="text">{content}</p>
}

export const richTextSchema = defineComponent({
  type: 'richblock',
  props: field.object({
    body: field.richtext(),
  }),
})

export function RichBlockComponent({ body }: PropsOf<typeof richTextSchema>) {
  return <div data-testid="richblock">{body}</div>
}

export interface ProductData {
  price: number
  currency: string
}

export const productsInput = defineResolverInput<ProductData>()({
  name: 'products',
  input: field.object({ sku: field.string({ label: 'SKU' }) }),
})

export const productSchema = defineComponent({
  type: 'product',
  props: field.object({
    name: field.string(),
    details: field.external(productsInput),
  }),
})

export function ProductComponent({
  name,
  details,
}: PropsOf<typeof productSchema>) {
  if (details.status === 'error') {
    return <div data-testid="product-error">Error loading {name}</div>
  }
  return (
    <div data-testid="product">
      <span data-testid="product-name">{name}</span>
      <span data-testid="product-sku">{details.input.sku}</span>
      <span data-testid="product-price">
        {details.data?.price} {details.data?.currency}
      </span>
    </div>
  )
}

export const containerSchema = defineComponent({
  type: 'container',
  props: field.object({
    title: field.string(),
  }),
  slots: {
    children: { label: 'Content' },
  },
})

export function ContainerComponent({
  title,
  slots,
}: PropsOf<typeof containerSchema>) {
  return (
    <section data-testid="container">
      <div data-testid="container-title">{title}</div>
      <div data-testid="container-children">{slots.children}</div>
    </section>
  )
}
