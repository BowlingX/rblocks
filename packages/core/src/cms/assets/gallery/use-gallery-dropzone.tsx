'use client'

import {
  type HTMLAttributes,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { useDropzone, useFileInput } from '@uppy/react'

import styles from './styles.module.css'

export interface UseGalleryDropzoneOptions {
  disabled?: boolean
}

export interface GalleryDropzoneResult {
  dragging: boolean
  rootProps: HTMLAttributes<HTMLDivElement>
  inputs: ReactNode
  browseButtonProps: { type: 'button'; onClick: () => void }
}

function isFileDrag(event: Event): boolean {
  return Boolean((event as DragEvent).dataTransfer?.types.includes('Files'))
}

export function useGalleryDropzone({
  disabled = false,
}: UseGalleryDropzoneOptions = {}): GalleryDropzoneResult {
  const [dragDepth, setDragDepth] = useState(0)

  const dropzoneOptions = useMemo(
    () => ({
      noClick: true,
      onDragEnter: (event: Event) => {
        if (isFileDrag(event)) setDragDepth((depth) => depth + 1)
      },
      onDragLeave: (event: Event) => {
        if (isFileDrag(event)) setDragDepth((depth) => Math.max(0, depth - 1))
      },
      onDrop: () => setDragDepth(0),
    }),
    [],
  )
  const { getRootProps } = useDropzone(dropzoneOptions)
  const { getButtonProps, getInputProps } = useFileInput()

  useEffect(() => {
    if (disabled) return
    const reset = () => setDragDepth(0)
    window.addEventListener('drop', reset, true)
    window.addEventListener('dragend', reset, true)
    return () => {
      window.removeEventListener('drop', reset, true)
      window.removeEventListener('dragend', reset, true)
    }
  }, [disabled])

  const rootProps = useMemo<HTMLAttributes<HTMLDivElement>>(() => {
    if (disabled) return {}
    const { onDragEnter, onDragOver, onDragLeave, onDrop } = getRootProps()
    return { onDragEnter, onDragOver, onDragLeave, onDrop }
  }, [disabled, getRootProps])

  const inputs = useMemo(
    () => <input {...getInputProps()} className={styles['hiddenInput']} />,
    [getInputProps],
  )

  const browseButtonProps = useMemo(() => getButtonProps(), [getButtonProps])

  return {
    dragging: !disabled && dragDepth > 0,
    rootProps,
    inputs,
    browseButtonProps,
  }
}
