import { useState } from 'react'

import type { Checkbox } from './checkbox/checkbox.js'
import type { Switch } from './switch/switch.js'

export const toggleStories = {
  disabled: {
    args: { label: 'Cannot be changed', disabled: true, defaultChecked: false },
  },
  disabledChecked: {
    args: { label: 'Always on', disabled: true, defaultChecked: true },
  },
  readOnly: (label: string, defaultChecked: boolean) => ({
    args: { label, readOnly: true, defaultChecked },
  }),
}

export const controlledToggle = (
  Control: typeof Checkbox | typeof Switch,
  label: string,
  onStatus: string,
  offStatus: string,
) =>
  function Render() {
    const [checked, setChecked] = useState(false)
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <Control label={label} checked={checked} onCheckedChange={setChecked} />
        <p
          style={{
            fontSize: '0.75rem',
            color: 'var(--blocks-muted-foreground)',
          }}
        >
          Status: {checked ? onStatus : offStatus}
        </p>
      </div>
    )
  }
