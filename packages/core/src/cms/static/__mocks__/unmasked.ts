type FragmentRefs<T> = NonNullable<T[' $fragmentRefs' & keyof T]>

type IntersectionOf<U> = (
  U extends unknown ? (value: U) => void : never
) extends (value: infer I) => void
  ? I
  : never

/**
 * A result type of the client preset with its fragment spreads inlined: the
 * shape a mocked response carries, since fragment masking only exists in types.
 */
export type Unmasked<T> = T extends readonly (infer Item)[]
  ? Unmasked<Item>[]
  : T extends object
    ? {
        [
          K in keyof T as K extends ' $fragmentRefs' | ' $fragmentName'
            ? never
            : K
        ]: Unmasked<T[K]>
      } & IntersectionOf<Unmasked<FragmentRefs<T>[keyof FragmentRefs<T>]>>
    : T
