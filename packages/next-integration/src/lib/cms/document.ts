import * as Y from 'yjs';
import type { z } from 'zod';
import {
  type CMSFieldMeta,
  type ComponentSchemaInput,
  getFieldMeta,
  unwrapZodSchema,
} from '@/lib/schema/cms';
import {
  type ConversionContext,
  createYMapProxy,
  type ProxyConfig,
  processPendingFragments,
  toYjs,
  type YMapProxy,
} from '@/lib/yjs/proxy';
import { Ytree } from '@/lib/yjs/ytree';

/** A registry mapping component type names to their schemas */
export type SchemaRegistry = Record<string, ComponentSchemaInput>;

/** Extract props type from a schema */
type SchemaProps<T extends ComponentSchemaInput> = z.infer<T['props']>;

type AnyPropsOf<TRegistry extends SchemaRegistry> = {
  [K in keyof TRegistry]: SchemaProps<TRegistry[K]>;
}[keyof TRegistry];

/** Extract props type for a component type from the registry */
type PropsForType<
  TRegistry extends SchemaRegistry,
  TType extends keyof TRegistry,
> = SchemaProps<TRegistry[TType]>;

export interface NodeData<TType extends string = string> {
  type: TType | '$slot';
  props: YMapProxy<Record<string, unknown>> | null;
  slotName?: string;
}

export interface PageDocumentConfig<TRegistry extends SchemaRegistry> {
  ydoc: Y.Doc;
  registry: TRegistry;
}

// =============================================================================
// Helper: Initialize props using schema field handlers
// =============================================================================

/**
 * Populates an integrated Y.Map with props from schema.
 * The propsMap must already be integrated into a Y.Doc before calling this.
 * Uses toYjs from the proxy which handles ProseMirror JSON to XmlFragment conversion.
 */
function populatePropsFromSchema(
  propsMap: Y.Map<unknown>,
  schema: ComponentSchemaInput,
  providedProps: Record<string, unknown>,
  doc: Y.Doc,
): void {
  const shape = schema.props.shape;
  const explicitDefaults = schema.defaultValues?.() ?? {};
  const processedKeys = new Set<string>();

  // Collect pending XmlFragments that need population after integration
  const ctx: ConversionContext = { pendingFragments: [] };

  for (const [key, fieldSchema] of Object.entries(shape)) {
    const zodField = fieldSchema as z.ZodTypeAny;
    const meta = getFieldMeta(zodField);

    if (key in providedProps) {
      const value = providedProps[key];
      processedKeys.add(key);
      // Use proxy's toYjs which handles ProseMirror JSON conversion
      const converted = toYjs(value, doc, ctx);
      propsMap.set(key, converted);
    } else if (key in explicitDefaults) {
      const value = explicitDefaults[key];
      processedKeys.add(key);
      // Use proxy's toYjs which handles ProseMirror JSON conversion
      const converted = toYjs(value, doc, ctx);
      propsMap.set(key, converted);
    } else if (meta?.yjs) {
      // Custom Yjs initializer (e.g., for richtext fields without default values)
      processedKeys.add(key);
      propsMap.set(key, meta.yjs.init());
    }
  }

  // Add any extra provided props not in schema
  for (const [key, value] of Object.entries(providedProps)) {
    if (!processedKeys.has(key)) {
      const converted = toYjs(value, doc, ctx);
      propsMap.set(key, converted);
    }
  }

  // Populate all pending XmlFragments - they are integrated at this point
  processPendingFragments(ctx);
}

// =============================================================================
// Document Factory
// =============================================================================

export function createPageDocument<TRegistry extends SchemaRegistry>(
  config: PageDocumentConfig<TRegistry>,
) {
  const { ydoc, registry } = config;

  type ComponentType = keyof TRegistry & string;

  const structure = ydoc.getMap<Y.Map<string>>('structure');
  const values = ydoc.getMap<Y.Map<unknown> | null>('values');
  const tree = new Ytree(structure, values);

  const proxyConfig: ProxyConfig = { doc: ydoc };

  function getSchema(type: ComponentType): ComponentSchemaInput {
    const schema = registry[type];
    if (!schema) throw new Error(`Unknown component type: ${type}`);
    return schema;
  }

  function moveNode(nodeId: string, targetParentId: string, index?: number) {
    ydoc.transact(() => {
      const currentParent = tree.getNodeParentFromKey(nodeId);

      if (currentParent !== targetParentId) {
        tree.moveChildToParent(nodeId, targetParentId);
      }

      if (index !== undefined) {
        const siblings = tree.getNodeChildrenFromKey(targetParentId);
        const otherSiblings = siblings.filter((id) => id !== nodeId);

        if (index === 0 || otherSiblings.length === 0) {
          tree.setNodeOrderToStart(nodeId);
        } else if (index >= otherSiblings.length) {
          tree.setNodeOrderToEnd(nodeId);
        } else {
          tree.setNodeAfter(nodeId, otherSiblings[index - 1]);
        }
        return;
      }
      // move to end if no index specified
      tree.setNodeOrderToEnd(nodeId);
    });
  }

  return {
    tree,
    ydoc,
    registry,

    getNode(nodeId: string): NodeData<ComponentType> | null {
      const nodeMap = values.get(nodeId);
      if (!nodeMap) return null;

      const type = nodeMap.get('type') as NodeData<ComponentType>['type'];
      const propsMap = nodeMap.get('props') as Y.Map<unknown> | undefined;

      return {
        type,
        props: propsMap ? createYMapProxy(propsMap, proxyConfig) : null,
        slotName: nodeMap.get('slotName') as string | undefined,
      };
    },

    getChildren(nodeId: string): string[] {
      return tree.getNodeChildrenFromKey(nodeId);
    },

    getNodeProps(nodeId: string): AnyPropsOf<TRegistry> | null {
      const nodeMap = values.get(nodeId);
      if (!nodeMap) return null;

      const propsMap = nodeMap.get('props') as Y.Map<unknown> | undefined;
      if (!propsMap) return null;

      return createYMapProxy<AnyPropsOf<TRegistry>>(propsMap, proxyConfig);
    },

    /**
     * Add a new node with strongly-typed props based on component type.
     */
    addNode<TType extends ComponentType>(
      parentId: string,
      type: TType,
      props?: Partial<PropsForType<TRegistry, TType>>,
    ): string {
      const schema = getSchema(type);
      const nodeId = tree.generateNodeKey();

      ydoc.transact(() => {
        tree.createNode(parentId, nodeId, null);

        const propsMap = new Y.Map<unknown>();
        const nodeMap = new Y.Map<unknown>([
          ['type', type],
          ['props', propsMap],
        ]);

        // Integrate into document first
        values.set(nodeId, nodeMap);

        // Populate props - propsMap is now integrated
        populatePropsFromSchema(
          propsMap,
          schema,
          (props ?? {}) as Record<string, unknown>,
          ydoc,
        );

        if (schema.slots) {
          for (const slotName of Object.keys(schema.slots)) {
            const slotId = `${nodeId}:${slotName}`;
            tree.createNode(nodeId, slotId, null);

            // Create slotMap with initial entries
            const slotMap = new Y.Map<unknown>([
              ['type', '$slot'],
              ['slotName', slotName],
              ['props', new Y.Map()],
            ]);

            values.set(slotId, slotMap);
          }
        }
      });

      return nodeId;
    },

    getRichTextFragment(
      nodeId: string,
      fieldPath: string,
    ): Y.XmlFragment | null {
      const nodeMap = values.get(nodeId);
      if (!nodeMap) return null;

      const propsMap = nodeMap.get('props') as Y.Map<unknown>;
      if (!propsMap) return null;

      const parts = fieldPath.split('.');
      let current: unknown = propsMap;

      for (const part of parts) {
        if (current instanceof Y.Map) {
          current = current.get(part);
        } else if (current instanceof Y.Array) {
          // Handle array index navigation
          const index = Number.parseInt(part, 10);
          if (Number.isNaN(index)) return null;
          current = current.get(index);
        } else {
          return null;
        }
      }

      return current instanceof Y.XmlFragment ? current : null;
    },

    /**
     * Get the CMS field metadata for a field at the given path.
     * Navigates the schema to find the field's Zod schema and returns its registered metadata.
     */
    getFieldMeta(nodeId: string, fieldPath: string): CMSFieldMeta | null {
      const nodeMap = values.get(nodeId);
      if (!nodeMap) return null;

      const type = nodeMap.get('type') as string | undefined;
      if (!type || !(type in registry)) return null;

      const schema = registry[type as ComponentType];
      const parts = fieldPath.split('.');

      let currentSchema: z.ZodTypeAny = schema.props;

      for (const part of parts) {
        // Unwrap any wrapper types (ZodDefault, ZodOptional, etc.) to get to the inner schema
        const unwrapped = unwrapZodSchema(currentSchema);

        // Handle object schemas
        if ('shape' in unwrapped && unwrapped.shape) {
          const shape = unwrapped.shape as Record<string, z.ZodTypeAny>;
          if (part in shape) {
            currentSchema = shape[part];
          } else {
            return null;
          }
        } else if ('element' in unwrapped && unwrapped.element) {
          // Handle array schemas - numeric indices navigate to element schema
          const index = Number.parseInt(part, 10);
          if (Number.isNaN(index)) return null;
          currentSchema = unwrapped.element as z.ZodTypeAny;
        } else {
          return null;
        }
      }

      return getFieldMeta(currentSchema) ?? null;
    },

    updateNode<TType extends ComponentType>(
      nodeId: string,
      props: Partial<PropsForType<TRegistry, TType>>,
    ) {
      const nodeMap = values.get(nodeId);
      if (!nodeMap) return;

      const propsMap = nodeMap.get('props') as Y.Map<unknown>;
      if (!propsMap) return;

      ydoc.transact(() => {
        for (const [key, value] of Object.entries(props)) {
          propsMap.set(key, value);
        }
      });
    },

    /**
     * Move a node relative to a target node.
     * - 'inside': Move into target as last child (or into slot if slotName provided)
     * - 'before': Move before target (same parent as target)
     * - 'after': Move after target (same parent as target)
     *
     * @throws Error if slotName is invalid or missing when required
     */
    moveNodeRelativeTo(
      nodeId: string,
      targetId: string,
      position: 'before' | 'after' | 'inside',
      slotName?: string,
    ) {
      if (position === 'inside') {
        const targetNode = values.get(targetId);
        if (!targetNode) {
          throw new Error(`Target node "${targetId}" not found`);
        }

        const targetType = targetNode.get('type') as string;

        // If target is a $slot node, slotName must not be provided
        if (targetType === '$slot') {
          if (slotName) {
            throw new Error(
              `Cannot specify slotName when target is a slot node`,
            );
          }
          // Move directly into the slot
          moveNode(nodeId, targetId);
          return;
        }

        const schema = registry[targetType];
        if (!schema) {
          throw new Error(`Schema not found for type "${targetType}"`);
        }

        const validSlots = schema.slots ? Object.keys(schema.slots) : [];

        // Determine the effective slot name
        let effectiveSlotName = slotName;

        if (validSlots.length > 0) {
          if (!slotName) {
            // Default to first slot when component has slots but none specified
            effectiveSlotName = validSlots[0];
          } else if (!validSlots.includes(slotName)) {
            throw new Error(
              `Invalid slot "${slotName}" for component "${targetType}". Valid slots: ${validSlots.join(', ')}`,
            );
          }
        } else if (slotName) {
          // Component has no slots but slotName was provided
          throw new Error(
            `Component "${targetType}" has no slots, but slot "${slotName}" was specified`,
          );
        }

        const parentId = effectiveSlotName
          ? `${targetId}:${effectiveSlotName}`
          : targetId;
        moveNode(nodeId, parentId);
        return;
      }

      const targetParent = tree.getNodeParentFromKey(targetId);
      if (!targetParent) return;

      ydoc.transact(() => {
        // First move to parent (removes from current position, places at end)
        moveNode(nodeId, targetParent);

        // Get siblings after the move - nodeId is now at the end
        const siblings = tree.getNodeChildrenFromKey(targetParent);
        const targetIndex = siblings.indexOf(targetId);

        if (targetIndex === -1) return;

        // Calculate new index based on position
        const newIndex = position === 'before' ? targetIndex : targetIndex + 1;
        moveNode(nodeId, targetParent, newIndex);
      });
    },

    deleteNode(nodeId: string) {
      ydoc.transact(() => {
        const descendants = tree.getAllDescendants(nodeId);
        for (const id of [nodeId, ...descendants]) {
          values.delete(id);
        }
        tree.deleteNodeAndDescendants(nodeId);
      });
    },
  };
}

export type PageDocument<TRegistry extends SchemaRegistry> = ReturnType<
  typeof createPageDocument<TRegistry>
>;
