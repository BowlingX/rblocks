import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { createExampleDocument } from './example';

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

    const rootChildren = doc?.getChildren('root') ?? [];
    const statsNodeId = rootChildren.find((id) => {
      const node = doc?.getNode(id);
      return node?.type === 'stats';
    });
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

    const rootChildren = doc?.getChildren('root') ?? [];
    const statsNodeId = rootChildren.find((id) => {
      const node = doc?.getNode(id);
      return node?.type === 'stats';
    });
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

    // Modify nested property via proxy: features[0].title
    const node = doc?.getNode(featuresNodeId as string);
    expect(node?.props).toBeDefined();
    const features = node?.props?.features as {
      title: string;
      description: string;
    }[];

    features[0].title = 'Super Fast';

    // Verify observer was called
    expect(observer).toHaveBeenCalled();

    // Verify the change persisted
    expect(features[0].title).toBe('Super Fast');
  });
});
