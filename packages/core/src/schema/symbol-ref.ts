export const SYMBOL_REF_TYPE = '$symbol-ref' as const

/** Marks `$symbol-ref` as allowed in a slot's or document's `allowedTypes`. */
export const symbolRef = { type: SYMBOL_REF_TYPE } as const

export type SymbolRefAllowed = typeof symbolRef
