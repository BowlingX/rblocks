import type { HelloWorldProps } from '../schemas/hello-world.schema'

export function HelloWorld({ greeting }: HelloWorldProps) {
  return (
    <section className="hello">
      <h1>{greeting}</h1>
    </section>
  )
}
