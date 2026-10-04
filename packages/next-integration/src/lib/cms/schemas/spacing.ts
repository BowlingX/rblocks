import { field } from '@rblocks/core/schema'

function padding(label: string, step: number) {
  return field.number({ label, unit: 'px' }).min(0).max(240).multipleOf(step)
}

export function paddingProps(step = 4) {
  return {
    paddingTop: padding('Padding top', step),
    paddingBottom: padding('Padding bottom', step),
  }
}

export const paddingSpacing = [
  { field: 'paddingTop', side: 'top' },
  { field: 'paddingBottom', side: 'bottom' },
] as const
