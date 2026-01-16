import { Stack } from './components/Stack';
import { Text } from './components/Text';
import { stackSchema } from './schemas/stack.schema';
import { textSchema } from './schemas/text.schema';

/** Schema-only registry for document layer */
export const schemaRegistry = {
  text: textSchema,
  stack: stackSchema,
} as const;

/** Full registry with components for rendering */
export const componentRegistry = {
  text: { schema: textSchema, component: Text },
  stack: { schema: stackSchema, component: Stack },
} as const;
