// components/cms/BlocksNodeDefinition.tsx (Client Component)
'use client';

import { useEffect } from 'react';

// --- Define Types ---
export interface IBlocksNode extends HTMLElement {
    nodeId: string | null;
    setHovered(hovered: boolean): void;
    setSelected(selected: boolean): void;
    applyStyleProperty(prop: string, value: string | null): void;
    applyCssVariable(variableName: string, value: string | null): void;
}

// Type for the props this component now accepts
interface BlocksNodeDefinitionProps {
    onNodeConnected: (nodeId: string, element: IBlocksNode) => void;
    onNodeDisconnected: (nodeId: string) => void;
}

// This component now receives callbacks as props
const BlocksNodeDefinition: React.FC<BlocksNodeDefinitionProps> = ({
                                                                       onNodeConnected,
                                                                       onNodeDisconnected,
                                                                   }) => {
    useEffect(() => {
        // Define the custom element only once, embedding the callbacks
        if (typeof window !== 'undefined' && !window.customElements.get('blocks-node')) {
            console.log('Client: Defining <blocks-node> custom element with callbacks.');

            // --- The class definition now uses the callbacks directly ---
            class BlocksNode extends HTMLElement implements IBlocksNode {
                static formAssociated = true;
                private internals: ElementInternals;
                public nodeId: string | null = null;

                constructor() {
                    super();
                    this.internals = this.attachInternals();
                }

                connectedCallback() {
                    this.nodeId = this.getAttribute('data-node-id');
                    this.style.display = 'block';
                    this.style.position = 'relative';

                    // Call the provided callback directly on connect
                    if (this.nodeId) {
                        try {
                            onNodeConnected(this.nodeId, this); // Use the callback prop
                        } catch (error) {
                            console.error(`Error during onNodeConnected for ${this.nodeId}:`, error);
                        }
                    }
                }

                disconnectedCallback() {
                    // Call the provided callback directly on disconnect
                    if (this.nodeId) {
                        try {
                            onNodeDisconnected(this.nodeId); // Use the callback prop
                        } catch (error) {
                            console.error(`Error during onNodeDisconnected for ${this.nodeId}:`, error);
                        }
                    }
                    // Clear states just in case
                    this.internals.states.delete('hovered');
                    this.internals.states.delete('selected');
                }

                // --- Public Methods (remain the same) ---
                setHovered(hovered: boolean): void {
                    if (hovered) this.internals.states.add('hovered');
                    else this.internals.states.delete('hovered');
                }

                setSelected(selected: boolean): void {
                    if (selected) this.internals.states.add('selected');
                    else this.internals.states.delete('selected');
                }

                applyStyleProperty(prop: string, value: string | null): void {
                    this.style.setProperty(prop, value);
                }

                applyCssVariable(variableName: string, value: string | null): void {
                    this.style.setProperty(variableName, value);
                }
            }

            window.customElements.define('blocks-node', BlocksNode);
        }
        // Note: We rely on the fact that customElements.define only runs ONCE.
        // The callbacks captured here are the ones passed during the *first* render
        // where the definition happens. This is generally fine if EditLayer doesn't
        // frequently remount or change these callback identities drastically.
        // Using useCallback in EditLayer helps ensure stability.

    }, [onNodeConnected, onNodeDisconnected]); // Add callbacks to dependency array

    return null; // Still renders no visible UI itself
};

export default BlocksNodeDefinition;
