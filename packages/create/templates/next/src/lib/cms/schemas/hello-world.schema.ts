import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'

export const helloWorldSchema = defineComponent({
  type: 'helloWorld',
  displayLabel: 'Hello World',
  props: field.object({
    greeting: field.string({ label: 'Greeting' }),
  }),
  defaultValues: () => ({ greeting: 'Hello, world' }),
})

export type HelloWorldProps = PropsOf<typeof helloWorldSchema>
