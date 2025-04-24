// components/cms/BlocksNodeDefinition.tsx
'use client'

import { useEffect } from 'react'

export interface IBlocksNode extends HTMLElement {
  nodeId: string | null
  blocksNodeType: string | null // Add type
  setHovered(hovered: boolean): void

  setSelected(selected: boolean): void

  setDragging(dragging: boolean): void // New method
  applyStyleProperty(prop: string, value: string | null): void

  applyCssVariable(variableName: string, value: string | null): void
}

interface BlocksNodeDefinitionProps {
  onNodeConnected: (nodeId: string, element: IBlocksNode) => void
  onNodeDisconnected: (nodeId: string) => void
  window: Window
}

const BlocksNodeDefinition: React.FC<BlocksNodeDefinitionProps> = ({
  onNodeConnected,
  onNodeDisconnected,
  window
}) => {
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      !window.customElements.get('blocks-node')
    ) {
      const WHTMLElement = (window as unknown as typeof global).HTMLElement
      class BlocksNode extends WHTMLElement implements IBlocksNode {
        static formAssociated = true
        private internals: ElementInternals
        public nodeId: string | null = null
        public blocksNodeType: string | null = null // Store type

        constructor() {
          super()
          this.internals = this.attachInternals()
        }

        connectedCallback() {
          this.nodeId = this.getAttribute('data-node-id')
          this.draggable = true // Not draggable if not selected

          this.blocksNodeType = this.getAttribute('data-node-type') // Get type
          // position: relative is often needed for children/overlays
          // but grid items don't strictly need it unless using z-index etc.
          // Let's remove it for now to avoid potential conflicts with grid positioning.
          // this.style.position = 'relative';

          if (this.nodeId) {
            onNodeConnected(this.nodeId, this)
          }
        }

        disconnectedCallback() {
          if (this.nodeId) {
            onNodeDisconnected(this.nodeId)
          }
          this.internals.states.delete('hovered')
          this.internals.states.delete('selected')
          this.internals.states.delete('dragging') // Clean up dragging state
        }

        // --- Public Methods ---
        setHovered(hovered: boolean): void {
          if (hovered) this.internals.states.add('hovered')
          else this.internals.states.delete('hovered')
        }

        setSelected(selected: boolean): void {
          if (selected) {
            this.internals.states.add('selected')
            //this.draggable = true // Make selected elements draggable
          } else {
            this.internals.states.delete('selected')
            // this.draggable = false // Not draggable if not selected
          }
        }

        setDragging(dragging: boolean): void {
          if (dragging) {
            this.internals.states.add('dragging')
          } else {
            this.internals.states.delete('dragging')
          }
        }

        applyStyleProperty(prop: string, value: string | null): void {
          this.style.setProperty(prop, value)
        }

        applyCssVariable(variableName: string, value: string | null): void {
          this.style.setProperty(variableName, value)
        }
      }

      window.customElements.define('blocks-node', BlocksNode)
    }
  }, [onNodeConnected, onNodeDisconnected, window])

  return null
}

export default BlocksNodeDefinition
