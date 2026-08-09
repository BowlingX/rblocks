const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

export function initialSkeletonRows(totalCount: number | null) {
  return totalCount === null ? 6 : clamp(totalCount, 1, 6)
}

export function loadMoreSkeletonRows(
  totalCount: number | null,
  loadedRows: number,
) {
  return totalCount === null ? 3 : clamp(totalCount - loadedRows, 1, 3)
}
