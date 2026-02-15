'use client';

import clsx from 'clsx';
import type { CSSProperties } from 'react';
import styles from './styles.module.css';

interface ColorSwatchProps {
  color: string | null;
  className?: string;
}

export function ColorSwatch({ color, className }: ColorSwatchProps) {
  return (
    <span
      className={clsx(styles.swatch, className)}
      style={color ? ({ '--swatch-color': color } as CSSProperties) : undefined}
    />
  );
}
