import type { IChangeEvent } from '@rjsf/core';
import { get, set } from 'es-toolkit/compat';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import type { SchemaRegistry } from '@/lib/cms/document';
import { type PageRendererProps, useNode } from '@/lib/cms/renderer';
import JsonForm, {
  YjsFormProvider,
} from '@/lib/components/ui/form/json-form/json-form';
import {
  type ConvertedSchema,
  componentSchemaToJsonSchema,
} from '@/lib/schema/json-schema';
import { useEditorStore } from '../store';

/**
 * RJSF IDs follow the pattern: "root_fieldName_nestedField_0_arrayItemField"
 */
function rjsfIdToPath(id: string | undefined): string[] {
  if (!id) return [];
  const withoutRoot = id.replace(/^root_?/, '');
  if (!withoutRoot) return [];
  return withoutRoot.split('_');
}

function ComponentPropsFormInner<TRegistry extends SchemaRegistry>({
  doc,
  registry,
}: PageRendererProps<TRegistry>) {
  const allSchemas = useMemo(() => {
    const schemasByType = new Map<string, ConvertedSchema>();
    for (const [key, value] of Object.entries(registry)) {
      schemasByType.set(key, componentSchemaToJsonSchema(value.schema));
    }
    return schemasByType;
  }, [registry]);

  const selectedNodeId = useEditorStore((s) => s.selectedNodeId);

  const node = useNode(doc, selectedNodeId);

  // Pending form data when there are validation errors
  const [pendingFormData, setPendingFormData] = useState<Record<
    string,
    unknown
  > | null>(null);

  // Reset pending state only when selection changes (not when props update from collaborators)
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentionally reset on selectedNodeId change
  useEffect(() => {
    setPendingFormData(null);
  }, [selectedNodeId]);

  // Current props snapshot - updates when node props change
  const currentPropsJson = useMemo(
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

      const hasErrors = data.errors.length > 0;

      if (hasErrors) {
        // Store intermediate state until errors are cleared
        setPendingFormData(data.formData);
      } else {
        if (pendingFormData !== null) {
          // Errors just cleared — apply the full pending state
          for (const key of Object.keys(data.formData)) {
            node.props[key] = data.formData[key];
          }
          setPendingFormData(null);
        } else {
          // No pending state, apply incremental update
          const path = rjsfIdToPath(id);
          if (path.length === 0) return;

          const newValue = get(data.formData, path);
          console.log(newValue);
          set(node.props, path, newValue);
        }
      }
    },
    [node?.props, pendingFormData],
  );

  // Use pending data while editing with errors, otherwise use the proxy snapshot
  const formData = pendingFormData ?? currentPropsJson;

  return (
    <>
      {currentSelectedTypeProps && (
        <YjsFormProvider proxy={node?.props ?? null}>
          <JsonForm
            formData={formData}
            schema={currentSelectedTypeProps.jsonSchema}
            uiSchema={currentSelectedTypeProps.uiSchema}
            onChange={handleChange}
          />
        </YjsFormProvider>
      )}
    </>
  );
}

export const ComponentPropsForm = memo(
  ComponentPropsFormInner,
) as typeof ComponentPropsFormInner;
