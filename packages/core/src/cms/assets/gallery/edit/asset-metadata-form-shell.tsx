'use client'

import { type ComponentProps, useMemo } from 'react'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { builtinControls } from '#fields/controls'
import { anchorControls } from '#fields/controls/anchor-picker-control.jsx'
import { CustomControlProvider, JsonForm } from '#ui/form/json-form'
import { type ConvertedSchema } from '#ui/form/json-form/json-schema'

import type { AssetMetadataFormValues } from './asset-metadata-schema.js'

import { assetTagsControls } from './asset-tags-control.js'

/** Every control an asset metadata schema may name: the workspace's own plus the built-in ones. */
export function useAssetFormControls() {
  const customControls = useOptionalWorkspaceConfig()?.customControls
  return useMemo(
    () => ({
      ...customControls,
      ...assetTagsControls,
      ...anchorControls,
      ...builtinControls,
    }),
    [customControls],
  )
}

const NO_SUBMIT = <></>

interface AssetMetadataFormShellProps<T> extends Pick<
  ComponentProps<typeof JsonForm<T>>,
  'id' | 'formData' | 'extraErrors' | 'onChange' | 'onSubmit'
> {
  'aria-label'?: string
  /** Header of the panel framing the form. */
  title: string
  schemaProps: ConvertedSchema
  readOnly?: boolean
}

/** A titled form with every asset control registered and no submit button of its own, shared by the asset editor and the per-placement image details. */
export function AssetMetadataFormShell<T = AssetMetadataFormValues>({
  schemaProps,
  title,
  readOnly,
  ...form
}: AssetMetadataFormShellProps<T>) {
  const controls = useAssetFormControls()
  return (
    <CustomControlProvider controls={controls}>
      <JsonForm<T>
        {...form}
        title={title}
        schema={schemaProps.jsonSchema}
        uiSchema={schemaProps.uiSchema}
        validator={schemaProps.validator}
        readonly={readOnly}
      >
        {NO_SUBMIT}
      </JsonForm>
    </CustomControlProvider>
  )
}
