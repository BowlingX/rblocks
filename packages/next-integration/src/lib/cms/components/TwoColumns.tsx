import type { TwoColumnsProps } from '../schemas/two-columns.schema';

const gapStyles: Record<string, string> = {
  none: 'gap-0',
  small: 'gap-4 lg:gap-6',
  medium: 'gap-8 lg:gap-12',
  large: 'gap-12 lg:gap-16',
};

const leftWidthStyles: Record<string, string> = {
  '1/3': 'lg:grid-cols-[1fr_2fr]',
  '1/2': 'lg:grid-cols-2',
  '2/3': 'lg:grid-cols-[2fr_1fr]',
};

const verticalAlignStyles: Record<string, string> = {
  top: 'items-start',
  center: 'items-center',
  bottom: 'items-end',
};

export function TwoColumns({
  gap = 'medium',
  leftWidth = '1/2',
  verticalAlign = 'top',
  reverseOnMobile = false,
  slots,
}: TwoColumnsProps) {
  const colsClass = leftWidthStyles[leftWidth] ?? leftWidthStyles['1/2'];
  const gapClass = gapStyles[gap] ?? gapStyles.medium;
  const alignClass =
    verticalAlignStyles[verticalAlign] ?? verticalAlignStyles.top;

  return (
    <div className={`grid grid-cols-1 ${colsClass} ${gapClass} ${alignClass}`}>
      <div className={reverseOnMobile ? 'order-2 lg:order-1' : ''}>
        {slots.left}
      </div>
      <div className={reverseOnMobile ? 'order-1 lg:order-2' : ''}>
        {slots.right}
      </div>
    </div>
  );
}
