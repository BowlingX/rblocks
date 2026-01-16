import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import type * as React from 'react';
import { memo, type PropsWithChildren, type ReactNode } from 'react';
import { ArrowSvg } from '../../shared/icons/arrow';
import styles from './styles.module.css';

type Props = PropsWithChildren<{
  trigger: ReactNode;
  triggerProps?: React.ComponentProps<typeof BaseTooltip.Trigger>;
  portalProps?: React.ComponentProps<typeof BaseTooltip.Portal>;
}> &
  BaseTooltip.Root.Props;

const Tooltip = memo(function InnerTooltip({
  children,
  trigger,
  triggerProps,
  portalProps,
  ...rest
}: Props) {
  return (
    <BaseTooltip.Root {...rest}>
      <BaseTooltip.Trigger {...triggerProps}>{trigger}</BaseTooltip.Trigger>
      <BaseTooltip.Portal {...portalProps}>
        <BaseTooltip.Positioner sideOffset={10}>
          <BaseTooltip.Popup className={styles.popup}>
            <BaseTooltip.Arrow className={styles.arrow}>
              <ArrowSvg />
            </BaseTooltip.Arrow>
            {children}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
});

export default Tooltip;
