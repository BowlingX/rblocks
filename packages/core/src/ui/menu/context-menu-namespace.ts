import { ContextMenu as BaseContextMenu } from '@base-ui/react/context-menu'

export const Root = BaseContextMenu.Root
export const Trigger = BaseContextMenu.Trigger

export {
  Portal,
  Positioner,
  Popup,
  Item,
  ShortcutItem,
  Separator,
} from './menu-parts.js'
export { SubmenuRoot, SubmenuTrigger } from './menu-namespace.js'
