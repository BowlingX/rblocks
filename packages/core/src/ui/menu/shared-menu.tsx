'use client'

import { type ReactNode, createContext, memo, use, useState } from 'react'

import { Menu as BaseMenu } from '@base-ui/react/menu'

type SharedMenuHandle = BaseMenu.Handle<ReactNode>

const SharedMenuContext = createContext<SharedMenuHandle | null>(null)

/** The handle of the surrounding {@link SharedMenu}, or null outside one. */
export function useSharedMenu() {
  return use(SharedMenuContext)
}

const renderPayload = ({ payload }: { payload: ReactNode | undefined }) =>
  payload

const SharedMenuRoot = memo(function SharedMenuRoot({
  handle,
}: {
  handle: SharedMenuHandle
}) {
  return <BaseMenu.Root handle={handle}>{renderPayload}</BaseMenu.Root>
})

/**
 * One menu for all `IconMenu`s inside, e.g. the row kebabs of a long list:
 * each trigger passes its popup along instead of mounting a menu of its own.
 */
export function SharedMenu({ children }: { children: ReactNode }) {
  const [handle] = useState(() => BaseMenu.createHandle<ReactNode>())
  return (
    <SharedMenuContext value={handle}>
      {children}
      <SharedMenuRoot handle={handle} />
    </SharedMenuContext>
  )
}
