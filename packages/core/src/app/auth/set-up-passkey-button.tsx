'use client'

import { FormattedMessage } from 'react-intl'

import { Button } from '#ui/button'

interface SetUpPasskeyButtonProps {
  disabled?: boolean
  onClick: () => void
}

export function SetUpPasskeyButton({
  disabled = false,
  onClick,
}: SetUpPasskeyButtonProps) {
  return (
    <Button
      type="button"
      variant="secondary"
      disabled={disabled}
      onClick={onClick}
    >
      <FormattedMessage defaultMessage="Set up a passkey" />
    </Button>
  )
}
