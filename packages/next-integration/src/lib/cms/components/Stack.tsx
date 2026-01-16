// lib/cms/components/Stack.tsx
import type { StackProps } from '../schemas/stack.schema';

export function Stack({ gap, direction, slots }: StackProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: direction === 'horizontal' ? 'row' : 'column',
        gap,
      }}
    >
      {slots.children}
    </div>
  );
}
