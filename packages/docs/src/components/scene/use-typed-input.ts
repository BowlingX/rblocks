import { useEffect } from 'react'

import { setNativeInputValue } from '@rblocks/core/internal/ui/form/set-native-input-value.js'

/** The start of `text` that is typed at `position`, from none of it at `from` to all of it at `to`. */
export function typedText(
  text: string,
  position: number,
  from: number,
  to: number,
) {
  const typed = Math.round(((position - from) / (to - from)) * text.length)
  return text.slice(0, Math.max(0, typed))
}

/** Writes `value` into the input of the form field `name` while its form is open, once that has rendered. */
export function useTypedInput(name: string, value: string, open: boolean) {
  useEffect(() => {
    if (!open) return
    let request: number | undefined
    const write = () => {
      const input = document.querySelector<HTMLInputElement>(
        `form input[id$="_${name}"]`,
      )
      if (input) setNativeInputValue(input, value)
      else request = requestAnimationFrame(write)
    }
    write()
    return () => {
      if (request !== undefined) cancelAnimationFrame(request)
    }
  }, [name, value, open])
}
