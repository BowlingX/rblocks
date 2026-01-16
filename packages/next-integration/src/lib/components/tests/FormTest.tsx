import type { IChangeEvent } from '@rjsf/core';
import { get, set } from 'es-toolkit/compat';
import { useCallback, useMemo } from 'react';
import type { SchemaRegistry } from '@/lib/cms/document';
import { type PageRendererProps, useNode } from '@/lib/cms/renderer';
import { useEditorStore } from '@/lib/components/tests/editor-store';
import JsonForm from '@/lib/components/ui/form/json-form/json-form';
import {
  type ConvertedSchema,
  componentSchemaToJsonSchema,
} from '@/lib/schema/json-schema';

/**
 * RJSF IDs follow the pattern: "root_fieldName_nestedField_0_arrayItemField"
 */
function rjsfIdToPath(id: string | undefined): string[] {
  if (!id) return [];
  const withoutRoot = id.replace(/^root_?/, '');
  if (!withoutRoot) return [];
  return withoutRoot.split('_');
}

export const FormTest = <TRegistry extends SchemaRegistry>({
  doc,
  registry,
}: PageRendererProps<TRegistry>) => {
  const allSchemas = useMemo(() => {
    const schemasByType = new Map<string, ConvertedSchema>();
    for (const [key, value] of Object.entries(registry)) {
      schemasByType.set(key, componentSchemaToJsonSchema(value.schema));
    }
    return schemasByType;
  }, [registry]);

  const selectedNodeId = useEditorStore((s) => s.selectedNodeId);

  const node = useNode(doc, selectedNodeId);

  const currentFormData = useMemo(
    () => node?.props?.toJSON() ?? undefined,
    [node],
  );

  const currentSelectedTypeProps = useMemo(
    () => (node?.type ? allSchemas.get(node?.type) : null),
    [allSchemas, node?.type],
  );

  const handleChange = useCallback(
    (data: IChangeEvent, id: string | undefined) => {
      if (!node?.props || !id) return;

      if (data.errors.length > 0) {
        return;
      }

      const path = rjsfIdToPath(id);
      if (path.length === 0) return;

      // Get the new value from formData using the path
      const newValue = get(data.formData as Record<string, unknown>, path);

      // Set the value on the proxy (which will update Y.js)
      set(node.props, path, newValue);
    },
    [node?.props],
  );

  return (
    <div
      style={{
        zIndex: 9,
        position: 'fixed',
        bottom: 0,
        right: 0,
        width: '300px',
        height: '300px',
      }}
    >
      {currentSelectedTypeProps && (
        <JsonForm
          formData={currentFormData}
          schema={currentSelectedTypeProps.jsonSchema}
          uiSchema={currentSelectedTypeProps.uiSchema}
          onChange={handleChange}
        />
      )}
    </div>
  );
};
