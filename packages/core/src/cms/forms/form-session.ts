import {
  type FormChange,
  type PendingForm,
  applyFormChange,
} from './form-write.js'

type ProxyTarget = Record<string, unknown>

/**
 * The writes of one form into node props: `change` writes a change and says
 * whether a value is held back as invalid, `formData()` is the form as edited
 * while one is, and `clear` drops it, e.g. once the form shows another node.
 */
export function createFormSession() {
  let pending: PendingForm | null = null
  return {
    change(proxy: ProxyTarget | null, change: Omit<FormChange, 'pending'>) {
      pending = applyFormChange(proxy, { ...change, pending })
      return pending !== null
    },
    clear() {
      pending = null
    },
    formData: () => pending?.formData ?? null,
  }
}

export type FormSession = ReturnType<typeof createFormSession>
