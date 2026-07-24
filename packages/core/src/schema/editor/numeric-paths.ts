type NumericKeys<P> = {
  [K in keyof P & string]-?: NonNullable<P[K]> extends number ? K : never
}[keyof P & string]

type NestedNumericPaths<P> = {
  [K in keyof P & string]-?: NonNullable<P[K]> extends readonly unknown[]
    ? never
    : NonNullable<P[K]> extends Record<string, unknown>
      ? `${K}.${NumericKeys<NonNullable<P[K]>>}`
      : never
}[keyof P & string]

// The `string extends keyof P` branch widens the type-erased registry
// instantiation (`{ [k: string]: unknown }`) so concrete schemas stay
// assignable to `SchemaRegistry`; authoring sites keep the strict path union.
export type NumericFieldPath<P> = string extends keyof P
  ? string
  : NumericKeys<P> | NestedNumericPaths<P>

export type KnobBindableField<P> = [NumericFieldPath<P>] extends [never]
  ? 'ERROR: no numeric field in this component schema can be bound to a spacing knob'
  : NumericFieldPath<P>
