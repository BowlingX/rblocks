interface DisposeSymbols {
  dispose?: symbol
  asyncDispose?: symbol
}

/** Defines explicit resource management's symbols where the runtime lacks them, as WebKit does; `using` needs them. */
export function defineDisposeSymbols(target: DisposeSymbols = Symbol) {
  target.dispose ??= Symbol.for('Symbol.dispose')
  target.asyncDispose ??= Symbol.for('Symbol.asyncDispose')
}
