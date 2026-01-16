'use client';

import { getSchema } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import { renderToReactElement } from '@tiptap/static-renderer/pm/react';
import type { ComponentType as ReactComponentType, ReactNode } from 'react';
import {
  createContext,
  memo,
  use,
  useCallback,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import { yXmlFragmentToProseMirrorRootNode } from 'y-prosemirror';
import type * as Y from 'yjs';
import { ParagraphRenderer } from '@/lib/cms/tiptap/components/ParagraphRenderer';
import type { ComponentSchemaInput, PropsOf } from '@/lib/schema/cms';
import { isRichText } from '@/lib/yjs/proxy';
import type { NodeData, PageDocument, SchemaRegistry } from './document';
import styles from './renderer.module.css';

// =============================================================================
// Types
// =============================================================================

/** Entry in a component registry - schema + React component */
export interface ComponentRegistryEntry<
  TSchema extends ComponentSchemaInput = ComponentSchemaInput,
> {
  schema: TSchema;
  component: ReactComponentType<PropsOf<TSchema>>;
}

/** Full component registry mapping type names to entries */
export type ComponentRegistry<
  TSchemaRegistry extends SchemaRegistry = SchemaRegistry,
> = {
  [K in keyof TSchemaRegistry]: ComponentRegistryEntry<TSchemaRegistry[K]>;
};

// =============================================================================
// TipTap Extensions (shared for rendering)
// =============================================================================

// FIXME: Probably move to props
const extensions = [
  StarterKit.configure({
    undoRedo: false,
  }),
];

const schema = getSchema(extensions);

// =============================================================================
// RichText to React Renderer
// =============================================================================

function renderRichTextToReact(fragment: Y.XmlFragment): ReactNode {
  if (fragment.length === 0) {
    return null;
  }

  const prosemirrorNode = yXmlFragmentToProseMirrorRootNode(fragment, schema);
  const json = prosemirrorNode.toJSON();

  return renderToReactElement({
    content: json,
    extensions,
    options: {
      nodeMapping: {
        paragraph: ParagraphRenderer,
      },
    },
  });
}

// =============================================================================
// Props Processing - Convert RichText to ReactNode
// =============================================================================

function processPropsForRender(
  props: Record<string, unknown>,
): Record<string, unknown> {
  const processed: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(props)) {
    if (isRichText(value)) {
      processed[key] = renderRichTextToReact(value.fragment);
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      processed[key] = processPropsForRender(value as Record<string, unknown>);
    } else if (Array.isArray(value)) {
      processed[key] = value.map((item) =>
        item && typeof item === 'object'
          ? processPropsForRender(item as Record<string, unknown>)
          : item,
      );
    } else {
      processed[key] = value;
    }
  }

  return processed;
}

// =============================================================================
// Context for passing doc and registry down
// =============================================================================

interface RendererContextValue<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>;
  registry: ComponentRegistry<TRegistry>;
}

// Use unknown registry in context - we validate at render time
const RendererContext =
  createContext<RendererContextValue<SchemaRegistry> | null>(null);

function useRendererContext() {
  const ctx = use(RendererContext);
  if (!ctx) {
    throw new Error('useRendererContext must be used within PageRenderer');
  }
  return ctx;
}

export function useNode<T extends SchemaRegistry>(
  doc: PageDocument<T>,
  nodeId?: string | null,
) {
  const cacheRef = useRef<{
    node: NodeData | null;
    version: number;
    nodeId: string | null | undefined;
  }>({
    node: null,
    version: -1,
    nodeId: undefined,
  });
  const versionRef = useRef(0);

  const subscribe = useCallback(
    (callback: () => void) => {
      if (!nodeId) {
        // No subscription when nodeId is null/undefined
        // Return a no-op cleanup
        return () => {};
      }

      const wrappedCallback = () => {
        versionRef.current++;
        callback();
      };
      doc.tree.observeNode(nodeId, wrappedCallback);
      return () => {
        doc.tree.unobserveNode(nodeId, wrappedCallback);
      };
    },
    [doc, nodeId],
  );

  const getSnapshot = useCallback(() => {
    // Invalidate cache if nodeId changed
    if (cacheRef.current.nodeId !== nodeId) {
      cacheRef.current = { node: null, version: -1, nodeId };
      versionRef.current = 0;
    }

    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.node;
    }

    const node = nodeId ? doc.getNode(nodeId) : null;

    cacheRef.current = { node, version: versionRef.current, nodeId };
    return node;
  }, [doc, nodeId]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
// ... rest stays the same ...

function useChildren<T extends SchemaRegistry>(
  doc: PageDocument<T>,
  nodeId: string,
) {
  const cacheRef = useRef<{ children: string[]; version: number }>({
    children: [],
    version: -1,
  });
  const versionRef = useRef(0);

  const subscribe = useCallback(
    (callback: () => void) => {
      const wrappedCallback = () => {
        versionRef.current++;
        callback();
      };
      doc.tree.observeChildren(nodeId, wrappedCallback);
      return () => doc.tree.unobserveChildren(nodeId, wrappedCallback);
    },
    [doc, nodeId],
  );

  const getSnapshot = useCallback(() => {
    // Only refetch if version changed
    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.children;
    }

    const children = doc.getChildren(nodeId);
    cacheRef.current = { children, version: versionRef.current };
    return children;
  }, [doc, nodeId]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
// =============================================================================
// Components
// =============================================================================

const NodeRenderer = memo(function NodeRenderer({
  nodeId,
}: {
  nodeId: string;
}) {
  const { doc, registry } = useRendererContext();
  const node = useNode(doc, nodeId);

  const processedProps = useMemo(
    () => (node?.props ? processPropsForRender(node.props) : null),
    [node],
  );

  if (!node) return null;
  if (node.type === '$slot') return null;

  const entry = registry[node.type];

  if (!entry) return null;

  const { component: Component, schema } = entry;

  // Build slots
  let slots: Record<string, ReactNode> | undefined;
  if (schema.slots) {
    slots = {};
    for (const slotName of Object.keys(schema.slots)) {
      const slotId = `${nodeId}:${slotName}`;
      slots[slotName] = (
        <SlotRenderer slotName={slotName} key={slotId} slotId={slotId} />
      );
    }
  }

  const props = { ...processedProps, ...(slots && { slots }) };

  return (
    <div
      data-accepts-children={slots ? 'true' : 'false'}
      className="node"
      data-node-id={nodeId}
    >
      <Component {...(props as PropsOf<typeof schema>)} />
    </div>
  );
});

const SlotRenderer = memo(function SlotRenderer({
  slotId,
  slotName,
}: {
  slotId: string;
  slotName: string;
}) {
  const { doc } = useRendererContext();
  const slotChildren = useChildren(doc, slotId);

  return (
    <div data-slot={slotName} className={styles.slot}>
      {slotChildren.map((childId) => (
        <NodeRenderer key={childId} nodeId={childId} />
      ))}
    </div>
  );
});

// =============================================================================
// Main Export
// =============================================================================

export interface PageRendererProps<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>;
  registry: ComponentRegistry<TRegistry>;
}

export function PageRenderer<TRegistry extends SchemaRegistry>({
  doc,
  registry,
}: PageRendererProps<TRegistry>) {
  const rootChildren = useChildren(doc, 'root');

  const contextValue = useMemo(
    () =>
      ({ doc, registry }) as unknown as RendererContextValue<SchemaRegistry>,
    [doc, registry],
  );

  return (
    <RendererContext.Provider value={contextValue}>
      {rootChildren.map((nodeId) => (
        <NodeRenderer key={nodeId} nodeId={nodeId} />
      ))}
    </RendererContext.Provider>
  );
}
