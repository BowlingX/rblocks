'use client';

import { Menu } from '@base-ui/react/menu';
import { Menubar as BaseMenubar } from '@base-ui/react/menubar';
import clsx from 'clsx';
import { Fragment } from 'react';
import { usePortalContainer } from '@/lib/components/ui/theme';
import styles from './styles.module.css';

interface MenubarMenuItem {
  /** Display label for the menu item */
  label: string;
  /** Keyboard shortcut to display */
  shortcut?: string;
  /** Click handler */
  onClick?: () => void;
  /** Whether the item is disabled */
  disabled?: boolean;
  /** Whether to render a separator before this item */
  separator?: boolean;
  /** Nested submenu items */
  items?: MenubarMenuItem[];
}

interface MenubarMenu {
  /** Label for the top-level menu trigger */
  label: string;
  /** Items in this menu */
  items: MenubarMenuItem[];
}

interface MenubarProps {
  /** Array of menus to render */
  menus: MenubarMenu[];
  /** Additional class name */
  className?: string;
}

function MenuItemContent({
  item,
  portalContainer,
}: {
  item: MenubarMenuItem;
  portalContainer: HTMLElement | null;
}) {
  // Submenu
  if (item.items && item.items.length > 0) {
    return (
      <Menu.SubmenuRoot>
        <Menu.SubmenuTrigger className={styles.submenuTrigger}>
          <span>{item.label}</span>
          <span className={styles.submenuArrow}>›</span>
        </Menu.SubmenuTrigger>
        <Menu.Portal container={portalContainer}>
          <Menu.Positioner sideOffset={4} alignOffset={-4} side="right">
            <Menu.Popup className={styles.popup}>
              {item.items.map((subItem) => (
                <Fragment key={subItem.label}>
                  {subItem.separator && (
                    <Menu.Separator className={styles.separator} />
                  )}
                  <MenuItemContent
                    item={subItem}
                    portalContainer={portalContainer}
                  />
                </Fragment>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.SubmenuRoot>
    );
  }

  // Regular item
  return (
    <Menu.Item
      className={styles.item}
      disabled={item.disabled}
      onClick={item.onClick}
    >
      <span>{item.label}</span>
      {item.shortcut && (
        <span className={styles.shortcut}>{item.shortcut}</span>
      )}
    </Menu.Item>
  );
}

function Menubar({ menus, className }: MenubarProps) {
  const portalContainer = usePortalContainer();

  return (
    <BaseMenubar className={clsx(styles.root, className)}>
      {menus.map((menu) => (
        <Menu.Root key={menu.label}>
          <Menu.Trigger className={styles.trigger}>{menu.label}</Menu.Trigger>
          <Menu.Portal container={portalContainer}>
            <Menu.Positioner sideOffset={4}>
              <Menu.Popup className={styles.popup}>
                {menu.items.map((item) => (
                  <Fragment key={item.label}>
                    {item.separator && (
                      <Menu.Separator className={styles.separator} />
                    )}
                    <MenuItemContent
                      item={item}
                      portalContainer={portalContainer}
                    />
                  </Fragment>
                ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))}
    </BaseMenubar>
  );
}

export default Menubar;
export { Menubar, type MenubarProps, type MenubarMenu, type MenubarMenuItem };
