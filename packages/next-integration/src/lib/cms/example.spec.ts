import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import type { PageDocument, SchemaRegistry } from './document';
import { createExampleDocument } from './example';

/**
 * Find all nodes in the document tree matching a predicate.
 * Searches recursively through the entire tree.
 */
function findNodes(
  doc: PageDocument<SchemaRegistry>,
  predicate: (nodeId: string) => boolean,
  parentId = 'root',
): string[] {
  const results: string[] = [];
  const children = doc.getChildren(parentId);

  for (const childId of children) {
    if (predicate(childId)) {
      results.push(childId);
    }
    // Recursively search children
    results.push(...findNodes(doc, predicate, childId));
  }

  return results;
}

describe('Example Document', () => {
  let ydoc: Y.Doc;
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    ydoc = new Y.Doc();
    // Spy on console.warn to detect Y.js warnings
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleWarnSpy.mockRestore();
  });

  it('should create example document successfully', () => {
    const { doc } = createExampleDocument(ydoc);
    expect(doc).toBeDefined();

    const rootChildren = doc?.getChildren('root') ?? [];
    expect(rootChildren.length).toBeGreaterThan(0);
  });

  it('should create example document without Y.js warnings', () => {
    // This test verifies that no "Invalid access" warnings are emitted during
    // document creation. The key is to integrate Y.js types into the document
    // BEFORE populating them with content (especially XmlFragments for richtext).
    const { doc } = createExampleDocument(ydoc);

    const yjsWarnings = consoleWarnSpy.mock.calls.filter((call: unknown[]) =>
      call.some(
        (arg: unknown) =>
          typeof arg === 'string' && arg.includes('Invalid access'),
      ),
    );

    expect(yjsWarnings).toHaveLength(0);
    expect(doc).toBeDefined();
  });

  it('should create stats node with Y.Array for stats prop', () => {
    const { doc } = createExampleDocument(ydoc);
    expect(doc).toBeDefined();
    if (!doc) return;

    // Find stats node anywhere in the tree (may be nested in slots)
    const statsNodes = findNodes(doc, (id) => {
      const node = doc.getNode(id);
      return node?.type === 'stats';
    });
    const statsNodeId = statsNodes[0];
    expect(statsNodeId).toBeDefined();

    // Get the raw Y.Map to verify structure
    const values = ydoc.getMap('values');
    const statsNodeMap = values.get(statsNodeId as string) as Y.Map<unknown>;
    const propsMap = statsNodeMap.get('props') as Y.Map<unknown>;
    const statsArray = propsMap.get('stats');

    // Verify it's a Y.Array, not a plain JS array
    expect(statsArray).toBeInstanceOf(Y.Array);
  });

  it('should create features node with Y.Array for features prop', () => {
    const { doc } = createExampleDocument(ydoc);
    expect(doc).toBeDefined();

    const rootChildren = doc?.getChildren('root') ?? [];
    const featuresNodeId = rootChildren.find((id) => {
      const node = doc?.getNode(id);
      return node?.type === 'features';
    });
    expect(featuresNodeId).toBeDefined();

    // Get the raw Y.Map to verify structure
    const values = ydoc.getMap('values');
    const featuresNodeMap = values.get(
      featuresNodeId as string,
    ) as Y.Map<unknown>;
    const propsMap = featuresNodeMap.get('props') as Y.Map<unknown>;
    const featuresArray = propsMap.get('features');

    // Verify it's a Y.Array, not a plain JS array
    expect(featuresArray).toBeInstanceOf(Y.Array);
  });

  it('should trigger observer when modifying nested stats array item', () => {
    const { doc } = createExampleDocument(ydoc);
    expect(doc).toBeDefined();
    if (!doc) return;

    // Find stats node anywhere in the tree (may be nested in slots)
    const statsNodes = findNodes(doc, (id) => {
      const node = doc.getNode(id);
      return node?.type === 'stats';
    });
    const statsNodeId = statsNodes[0];
    expect(statsNodeId).toBeDefined();

    // Set up observer
    const observer = vi.fn();
    doc?.tree.observeNode(statsNodeId as string, observer);

    // Modify nested property via proxy: stats[0].value
    const node = doc?.getNode(statsNodeId as string);
    expect(node?.props).toBeDefined();
    const stats = node?.props?.stats as { value: string; label: string }[];

    stats[0].value = '50K+';

    // Verify observer was called
    expect(observer).toHaveBeenCalled();

    // Verify the change persisted
    expect(stats[0].value).toBe('50K+');
  });

  it('should trigger observer when modifying nested features array item', () => {
    const { doc } = createExampleDocument(ydoc);
    expect(doc).toBeDefined();

    const rootChildren = doc?.getChildren('root') ?? [];
    const featuresNodeId = rootChildren.find((id) => {
      const node = doc?.getNode(id);
      return node?.type === 'features';
    });
    expect(featuresNodeId).toBeDefined();

    // Set up observer
    const observer = vi.fn();
    doc?.tree.observeNode(featuresNodeId as string, observer);

    // Modify nested property via proxy: features[0].description
    // Note: We modify 'description' (string field), not 'title' (richtext field)
    // because richtext fields are only editable via TipTap, not direct assignment
    const node = doc?.getNode(featuresNodeId as string);
    expect(node?.props).toBeDefined();
    const features = node?.props?.features as {
      icon: string;
      description: string;
    }[];

    features[0].description = 'Updated description';

    // Verify observer was called
    expect(observer).toHaveBeenCalled();

    // Verify the change persisted
    expect(features[0].description).toBe('Updated description');
  });

  it('should get richtext fragment at nested path like features.0.title', () => {
    const { doc } = createExampleDocument(ydoc);
    expect(doc).toBeDefined();

    const rootChildren = doc?.getChildren('root') ?? [];
    const featuresNodeId = rootChildren.find((id) => {
      const node = doc?.getNode(id);
      return node?.type === 'features';
    });
    expect(featuresNodeId).toBeDefined();

    // Get richtext fragment at nested path
    const fragment = doc?.getRichTextFragment(
      featuresNodeId as string,
      'features.0.title',
    );
    expect(fragment).not.toBeNull();
    expect(fragment).toBeInstanceOf(Y.XmlFragment);
  });

  it('should get field meta at nested path like features.0.title', () => {
    const { doc } = createExampleDocument(ydoc);
    expect(doc).toBeDefined();

    const rootChildren = doc?.getChildren('root') ?? [];
    const featuresNodeId = rootChildren.find((id) => {
      const node = doc?.getNode(id);
      return node?.type === 'features';
    });
    expect(featuresNodeId).toBeDefined();

    // Get field meta at nested path
    const meta = doc?.getNodeFieldMeta(
      featuresNodeId as string,
      'features.0.title',
    );
    expect(meta).not.toBeNull();
    expect(meta?.widget).toBe('richtext');
  });
});
