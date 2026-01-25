import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { prosemirrorJSONToYXmlFragment } from 'y-prosemirror';
import * as Y from 'yjs';
import type { z } from 'zod';
import {
  type ComponentSchemaInput,
  cms,
  type ProseMirrorNode,
} from '@/lib/schema/cms';
import {
  createYMapProxy,
  type ProxyConfig,
  type YMapProxy,
} from '@/lib/yjs/proxy';
import { Ytree } from '@/lib/yjs/ytree';

// =============================================================================
// ProseMirror Schema for JSON Conversion
// =============================================================================

const pmSchema = getSchema([StarterKit.configure({ undoRedo: false })]);

/**
 * Populate an existing Y.XmlFragment with ProseMirror JSON content.
 * The fragment should already be integrated into a Y.Doc before calling this
 * to avoid "Invalid access" warnings.
 */
function populateXmlFragmentFromJson(
  fragment: Y.XmlFragment,
  json: ProseMirrorNode,
): void {
  // Wrap non-doc nodes in a doc structure
  const docJson = json.type === 'doc' ? json : { type: 'doc', content: [json] };
  prosemirrorJSONToYXmlFragment(pmSchema, docJson, fragment);
}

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
// Helper: Schema-aware conversion to Y.js types
// =============================================================================

interface PendingFragment {
  fragment: Y.XmlFragment;
  json: ProseMirrorNode;
}

/**
 * Converts a value to Y.js types using schema information to identify richtext fields.
 * Richtext fields are created as empty XmlFragments and added to pendingFragments
 * for population after integration.
 */
function toYjsWithSchema(
  value: unknown,
  fieldSchema: z.ZodTypeAny | undefined,
  pendingFragments: PendingFragment[],
): unknown {
  if (value === null || value === undefined) {
    return null;
  }

  // Check if this field is richtext
  const meta = fieldSchema ? cms.get(fieldSchema) : undefined;
  if (meta?.widget === 'richtext' && isProseMirrorJson(value)) {
    // Create empty fragment - will be populated after integration
    const fragment = new Y.XmlFragment();
    pendingFragments.push({ fragment, json: value });
    return fragment;
  }

  if (typeof value !== 'object') {
    return value;
  }

  // Handle arrays - need to get element schema
  if (Array.isArray(value)) {
    const elementSchema =
      fieldSchema && 'element' in fieldSchema
        ? (fieldSchema.element as z.ZodTypeAny)
        : undefined;
    const converted = value.map((item) =>
      toYjsWithSchema(item, elementSchema, pendingFragments),
    );
    return Y.Array.from(converted as Y.ContentType[]);
  }

  // Handle objects - need to get shape schema
  const shape =
    fieldSchema && 'shape' in fieldSchema
      ? (fieldSchema.shape as Record<string, z.ZodTypeAny>)
      : undefined;

  const entries: [string, unknown][] = [];
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const propSchema = shape?.[k];
    entries.push([k, toYjsWithSchema(v, propSchema, pendingFragments)]);
  }
  return new Y.Map(entries);
}

// =============================================================================
// Helper: Initialize props using schema field handlers
// =============================================================================

/**
 * Populates an integrated Y.Map with props from schema.
 * The propsMap must already be integrated into a Y.Doc before calling this.
 */
function populatePropsFromSchema(
  propsMap: Y.Map<unknown>,
  schema: ComponentSchemaInput,
  providedProps: Record<string, unknown>,
  _doc: Y.Doc,
): void {
  const shape = schema.props.shape;
  const explicitDefaults = schema.defaultValues?.() ?? {};
  const processedKeys = new Set<string>();

  // Collect pending XmlFragments that need population after integration
  const pendingFragments: PendingFragment[] = [];

  for (const [key, fieldSchema] of Object.entries(shape)) {
    const zodField = fieldSchema as z.ZodTypeAny;
    const meta = cms.get(zodField);

    if (key in providedProps) {
      const value = providedProps[key];
      processedKeys.add(key);
      // Use schema-aware conversion (collects pending fragments)
      const converted = toYjsWithSchema(value, zodField, pendingFragments);
      propsMap.set(key, converted);
    } else if (key in explicitDefaults) {
      const value = explicitDefaults[key];
      processedKeys.add(key);
      // Use schema-aware conversion (collects pending fragments)
      const converted = toYjsWithSchema(value, zodField, pendingFragments);
      propsMap.set(key, converted);
    } else if (meta?.yjs) {
      processedKeys.add(key);
      propsMap.set(key, meta.yjs.init());
    }
  }

  // Add any extra provided props not in schema (no schema info available)
  for (const [key, value] of Object.entries(providedProps)) {
    if (!processedKeys.has(key)) {
      // For props not in schema, use simple conversion (no pending fragments)
      const simplePending: PendingFragment[] = [];
      propsMap.set(key, toYjsWithSchema(value, undefined, simplePending));
      // Note: simplePending will be empty since we pass undefined schema
    }
  }

  // Now populate all XmlFragments - they are integrated at this point
  for (const { fragment, json } of pendingFragments) {
    populateXmlFragmentFromJson(fragment, json);
  }
}

/** Check if value looks like ProseMirror JSON */
function isProseMirrorJson(value: unknown): value is ProseMirrorNode {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    typeof (value as ProseMirrorNode).type === 'string'
  );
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
    getFieldMeta(
      nodeId: string,
      fieldPath: string,
    ): ReturnType<typeof cms.get> | null {
      const nodeMap = values.get(nodeId);
      if (!nodeMap) return null;

      const type = nodeMap.get('type') as string | undefined;
      if (!type || !(type in registry)) return null;

      const schema = registry[type as ComponentType];
      const parts = fieldPath.split('.');

      let currentSchema: z.ZodTypeAny = schema.props;

      for (const part of parts) {
        // Handle object schemas
        if ('shape' in currentSchema && currentSchema.shape) {
          const shape = currentSchema.shape as Record<string, z.ZodTypeAny>;
          if (part in shape) {
            currentSchema = shape[part];
          } else {
            return null;
          }
        } else if ('element' in currentSchema && currentSchema.element) {
          // Handle array schemas - numeric indices navigate to element schema
          const index = Number.parseInt(part, 10);
          if (Number.isNaN(index)) return null;
          currentSchema = currentSchema.element as z.ZodTypeAny;
        } else {
          return null;
        }
      }

      return cms.get(currentSchema) ?? null;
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
     */
    moveNodeRelativeTo(
      nodeId: string,
      targetId: string,
      position: 'before' | 'after' | 'inside',
      slotName?: string,
    ) {
      if (position === 'inside') {
        const parentId = slotName ? `${targetId}:${slotName}` : targetId;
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
