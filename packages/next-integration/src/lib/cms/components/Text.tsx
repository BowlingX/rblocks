// lib/cms/components/Text.tsx
import type { TextProps } from '../schemas/text.schema';

export function Text({ tag, content }: TextProps) {
  const Tag = tag;
  return <Tag>{content}</Tag>;
}
