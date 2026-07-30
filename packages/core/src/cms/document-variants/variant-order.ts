export function byOrderIndexAsc(
  a: { orderIndex: string },
  b: { orderIndex: string },
) {
  return a.orderIndex < b.orderIndex ? -1 : a.orderIndex > b.orderIndex ? 1 : 0
}

export function byOrderIndexDesc(
  a: { orderIndex: string },
  b: { orderIndex: string },
) {
  return byOrderIndexAsc(b, a)
}
