export function deepObserverCount(type: { _dEH: { l: readonly unknown[] } }) {
  return type._dEH.l.length
}
