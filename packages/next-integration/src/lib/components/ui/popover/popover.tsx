import { Popover as BasePopover } from '@base-ui/react/popover';
import clsx from 'clsx';
import type * as React from 'react';
import { memo, type PropsWithChildren, type ReactNode } from 'react';
import { usePortalContainer } from '@/lib/components/ui/theme';
import { ArrowSvg } from '../shared/icons/arrow';
import styles from './styles.module.css';

type BaseProps = PropsWithChildren<{
  title?: ReactNode;
  description?: ReactNode;
  /** Whether to show the arrow indicator. @default true */
  arrow?: boolean;
  /** Additional class name for the popup element */
  popupClassName?: string;
  triggerProps?: Omit<
    React.ComponentProps<typeof BasePopover.Trigger>,
    'render'
  >;
  portalProps?: React.ComponentProps<typeof BasePopover.Portal>;
}> &
  BasePopover.Root.Props &
  Pick<React.ComponentProps<typeof BasePopover.Popup>, 'aria-label'>;

type WithTrigger = BaseProps & {
  /** Content to render inside the default button trigger */
  trigger: ReactNode;
  renderTrigger?: never;
};

type WithRenderTrigger = BaseProps & {
  /** Custom element to render as trigger (e.g., input) */
  renderTrigger: React.ComponentProps<typeof BasePopover.Trigger>['render'];
  /** Content to render inside the custom trigger element */
  triggerContent?: ReactNode;
  trigger?: never;
};

export type PopoverProps = WithTrigger | WithRenderTrigger;

const Popover = memo(function InnerPopover(props: PopoverProps) {
  const {
    children,
    title,
    description,
    arrow = true,
    popupClassName,
    triggerProps,
    portalProps,
    'aria-label': ariaLabel,
    ...rest
  } = props;
  const portalContainer = usePortalContainer();

  return (
    <BasePopover.Root {...rest}>
      {'renderTrigger' in props && props.renderTrigger ? (
        <BasePopover.Trigger render={props.renderTrigger} {...triggerProps}>
          {props.triggerContent}
        </BasePopover.Trigger>
      ) : (
        <BasePopover.Trigger className={styles.trigger} {...triggerProps}>
          {'trigger' in props && props.trigger}
        </BasePopover.Trigger>
      )}
      <BasePopover.Portal container={portalContainer} {...portalProps}>
        <BasePopover.Positioner sideOffset={10} className={styles.positioner}>
          <BasePopover.Popup
            aria-label={ariaLabel}
            className={clsx(styles.popup, popupClassName)}
          >
            {arrow && (
              <BasePopover.Arrow className={styles.arrow}>
                <ArrowSvg />
              </BasePopover.Arrow>
            )}
            {title && (
              <BasePopover.Title className={styles.title}>
                {title}
              </BasePopover.Title>
            )}
            {description && (
              <BasePopover.Description className={styles.description}>
                {description}
              </BasePopover.Description>
            )}
            <div className={styles.content}>{children}</div>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
});

export { Popover };
