import type { ClientTool, Tool } from '@tanstack/ai';
import type { PageDocument, SchemaRegistry } from '../document';
import type { ProseMirrorDoc } from './richtext-utils';
import { writeRichTextContent } from './richtext-utils';

/**
 * Tool definitions for AI page building using JSON Schema.
 * These define the interface - implementations are created per-document instance.
 */

// Input types for tools
interface AddNodeInput {
  parentId: string;
  type: string;
  props?: Record<string, unknown>;
}

interface UpdateNodeInput {
  nodeId: string;
  props: Record<string, unknown>;
}

interface WriteRichTextInput {
  nodeId: string;
  fieldPath: string;
  content: ProseMirrorDoc;
}

interface DeleteNodeInput {
  nodeId: string;
}

interface MoveNodeInput {
  nodeId: string;
  targetParentId: string;
  index?: number;
}

// Tool definitions as plain objects with JSON schemas
export const addNodeTool: Tool = {
  name: 'addNode',
  description:
    'Add a new component node to the page. Returns the ID of the created node.',
  inputSchema: {
    type: 'object',
    properties: {
      parentId: {
        type: 'string',
        description:
          'The ID of the parent node or slot. Use "root" for top-level nodes, or a slot ID like "nodeId:slotName" for nested content.',
      },
      type: {
        type: 'string',
        description:
          'The component type to create (e.g., "Hero", "TextBlock", "Container").',
      },
      props: {
        type: 'object',
        description:
          'Initial props for the component. Do NOT include rich text content here - use writeRichText tool instead.',
        additionalProperties: true,
      },
    },
    required: ['parentId', 'type'],
  },
};

export const updateNodeTool: Tool = {
  name: 'updateNode',
  description:
    'Update props of an existing node. For rich text fields, use writeRichText instead.',
  inputSchema: {
    type: 'object',
    properties: {
      nodeId: {
        type: 'string',
        description: 'The ID of the node to update.',
      },
      props: {
        type: 'object',
        description: 'Props to update. Only include non-rich-text props here.',
        additionalProperties: true,
      },
    },
    required: ['nodeId', 'props'],
  },
};

export const writeRichTextTool: Tool = {
  name: 'writeRichText',
  description:
    'Write rich text content to a node field. Use this for any text content that should support formatting.',
  inputSchema: {
    type: 'object',
    properties: {
      nodeId: {
        type: 'string',
        description: 'The ID of the node containing the rich text field.',
      },
      fieldPath: {
        type: 'string',
        description:
          'The path to the rich text field (e.g., "content", "body", "description").',
      },
      content: {
        type: 'object',
        description:
          'ProseMirror JSON document structure. Example: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hello world" }] }] }',
        properties: {
          type: { type: 'string', const: 'doc' },
          content: { type: 'array' },
        },
        required: ['type', 'content'],
      },
    },
    required: ['nodeId', 'fieldPath', 'content'],
  },
};

export const deleteNodeTool: Tool = {
  name: 'deleteNode',
  description: 'Delete a node and all its descendants from the page.',
  inputSchema: {
    type: 'object',
    properties: {
      nodeId: {
        type: 'string',
        description: 'The ID of the node to delete.',
      },
    },
    required: ['nodeId'],
  },
};

export const moveNodeTool: Tool = {
  name: 'moveNode',
  description: 'Move a node to a different parent or position.',
  inputSchema: {
    type: 'object',
    properties: {
      nodeId: {
        type: 'string',
        description: 'The ID of the node to move.',
      },
      targetParentId: {
        type: 'string',
        description: 'The ID of the new parent node or slot.',
      },
      index: {
        type: 'number',
        description:
          'The position within the parent (0-indexed). Omit to append at end.',
      },
    },
    required: ['nodeId', 'targetParentId'],
  },
};

export const getStructureTool: Tool = {
  name: 'getStructure',
  description:
    'Get the current page structure as a tree. Use this to understand what nodes exist before making changes.',
  inputSchema: {
    type: 'object',
    properties: {},
  },
};

/**
 * Create executable client tools bound to a specific PageDocument instance.
 */
export function createPageBuilderTools<TRegistry extends SchemaRegistry>(
  doc: PageDocument<TRegistry>,
  allowedTypes: string[],
): ClientTool[] {
  const addNode: ClientTool = {
    ...addNodeTool,
    __toolSide: 'client',
    execute: async (input: AddNodeInput) => {
      if (!allowedTypes.includes(input.type)) {
        return {
          success: false,
          error: `Unknown component type: ${input.type}. Available types: ${allowedTypes.join(', ')}`,
        };
      }
      const nodeId = doc.addNode(
        input.parentId,
        input.type as keyof TRegistry & string,
        input.props as Parameters<typeof doc.addNode>[2],
      );
      return { success: true, nodeId };
    },
  };

  const updateNode: ClientTool = {
    ...updateNodeTool,
    __toolSide: 'client',
    execute: async (input: UpdateNodeInput) => {
      const node = doc.getNode(input.nodeId);
      if (!node) {
        return { success: false, error: `Node not found: ${input.nodeId}` };
      }
      doc.updateNode(
        input.nodeId,
        input.props as Parameters<typeof doc.updateNode>[1],
      );
      return { success: true };
    },
  };

  const writeRichText: ClientTool = {
    ...writeRichTextTool,
    __toolSide: 'client',
    execute: async (input: WriteRichTextInput) => {
      const fragment = doc.getRichTextFragment(input.nodeId, input.fieldPath);
      if (!fragment) {
        return {
          success: false,
          error: `Rich text field not found: ${input.nodeId}.${input.fieldPath}`,
        };
      }
      writeRichTextContent(fragment, input.content, doc.ydoc);
      return { success: true };
    },
  };

  const deleteNode: ClientTool = {
    ...deleteNodeTool,
    __toolSide: 'client',
    execute: async (input: DeleteNodeInput) => {
      const node = doc.getNode(input.nodeId);
      if (!node) {
        return { success: false, error: `Node not found: ${input.nodeId}` };
      }
      doc.deleteNode(input.nodeId);
      return { success: true };
    },
  };

  const moveNode: ClientTool = {
    ...moveNodeTool,
    __toolSide: 'client',
    execute: async (input: MoveNodeInput) => {
      const node = doc.getNode(input.nodeId);
      if (!node) {
        return { success: false, error: `Node not found: ${input.nodeId}` };
      }
      doc.moveNode(input.nodeId, input.targetParentId, input.index);
      return { success: true };
    },
  };

  const getStructure: ClientTool = {
    ...getStructureTool,
    __toolSide: 'client',
    execute: async () => {
      function buildTree(nodeId: string): object | null {
        const node = doc.getNode(nodeId);
        if (!node) return null;

        const children = doc.getChildren(nodeId);
        const childTrees = children
          .map((childId) => {
            const childNode = doc.getNode(childId);
            if (childNode?.type === '$slot') {
              const slotChildren = doc.getChildren(childId);
              return {
                slot: childNode.slotName,
                slotId: childId,
                children: slotChildren
                  .map((id) => buildTree(id))
                  .filter(Boolean),
              };
            }
            return buildTree(childId);
          })
          .filter(Boolean);

        return {
          id: nodeId,
          type: node.type,
          props: node.props ? JSON.parse(JSON.stringify(node.props)) : {},
          children: childTrees,
        };
      }

      const rootChildren = doc.getChildren('root');
      return {
        root: rootChildren.map((id) => buildTree(id)).filter(Boolean),
      };
    },
  };

  return [
    addNode,
    updateNode,
    writeRichText,
    deleteNode,
    moveNode,
    getStructure,
  ];
}

export type PageBuilderTools = ReturnType<typeof createPageBuilderTools>;
