import type { KnobBindableField } from './numeric-paths.js'

export type KnobSide = 'top' | 'right' | 'bottom' | 'left'

export type KnobPlacement = 'inside' | 'outside'

/**
 * Range and step come from the bound field's own checks
 * (`field.number().min(…).max(…).multipleOf(…)`) so knob drags can never
 * produce values the field rejects.
 */
export interface SpacingKnob<P> {
  /** Bound numeric field; top-level keys or one level of object nesting. */
  field: KnobBindableField<P>
  /** Node edge the knob sits on. */
  side: KnobSide
  /** `inside` reads as padding, `outside` as margin. Defaults to `inside`. */
  placement?: KnobPlacement
  /** Badge prefix; falls back to the field's meta label, then the field key. */
  label?: string
  /** Badge unit suffix, defaults to `px`. Ignored when `format` is given. */
  unit?: string
  /** Full custom badge text, e.g. "Margin: 68px" from the current value. */
  format?(value: number): string
}
