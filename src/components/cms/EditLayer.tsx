// components/cms/EditLayer.tsx (Client Component)
'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
// Import definition component and the interface type
import BlocksNodeDefinition, { IBlocksNode } from './BlocksNodeDefinition';

const EditLayer: React.FC = () => {
    const nodeRegistry = useRef<Map<string, IBlocksNode>>(new Map());
    const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

    // --- Define stable callback handlers using useCallback ---
    const handleNodeConnected = useCallback((nodeId: string, element: IBlocksNode) => {
        // console.log(`Registry: Node connected ${nodeId}`);
        nodeRegistry.current.set(nodeId, element);
    }, []); // Empty dependency array: this function never needs to change

    const handleNodeDisconnected = useCallback((nodeId: string) => {
        // console.log(`Registry: Node disconnected ${nodeId}`);
        const existed = nodeRegistry.current.delete(nodeId);

        // If the disconnected node was hovered or selected, clear the state
        // Use functional state updates to avoid stale closures if needed, though direct set should be ok here
        if (existed) {
            setHoveredNodeId(prevId => (prevId === nodeId ? null : prevId));
            setSelectedNodeId(prevId => (prevId === nodeId ? null : prevId));
        }
    }, []); // Empty dependency array: this function never needs to change

    // --- Delegated Event Handlers (Logic largely the same, but uses registry) ---
    useEffect(() => {
        console.log("Client: EditLayer mounted. Attaching delegated listeners.");

        const handleMouseOver = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            const blocksNodeElement = target.closest('blocks-node') as IBlocksNode | null;
            const currentTargetNodeId = blocksNodeElement?.nodeId ?? null;

            if (currentTargetNodeId && currentTargetNodeId !== hoveredNodeId) {
                if (hoveredNodeId) {
                    nodeRegistry.current.get(hoveredNodeId)?.setHovered(false);
                }
                blocksNodeElement?.setHovered(true);
                setHoveredNodeId(currentTargetNodeId);
            }
        };

        const handleMouseOut = (event: MouseEvent) => {
            const relatedTarget = event.relatedTarget as Node | null;
            // Get the currently hovered element from the registry *now*
            const currentHoveredElement = hoveredNodeId ? nodeRegistry.current.get(hoveredNodeId) : null;

            if (currentHoveredElement && !currentHoveredElement.contains(relatedTarget)) {
                currentHoveredElement.setHovered(false);
                setHoveredNodeId(null);
            }
        };

        const handleClick = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            const blocksNodeElement = target.closest('blocks-node') as IBlocksNode | null;
            const targetNodeId = blocksNodeElement?.nodeId ?? null;

            if (targetNodeId) {
                event.preventDefault();
                event.stopPropagation();

                if(targetNodeId === selectedNodeId) return; // Already selected

                if (selectedNodeId) {
                    nodeRegistry.current.get(selectedNodeId)?.setSelected(false);
                }
                blocksNodeElement?.setSelected(true);
                setSelectedNodeId(targetNodeId);
                console.log("Selected Node ID:", targetNodeId);
            } else {
                if (selectedNodeId) {
                    nodeRegistry.current.get(selectedNodeId)?.setSelected(false);
                    setSelectedNodeId(null);
                    console.log("Selection Cleared");
                }
            }
        }

        // Attach delegated listeners
        document.body.addEventListener('mouseover', handleMouseOver);
        document.body.addEventListener('mouseout', handleMouseOut);
        document.body.addEventListener('click', handleClick, true);

        // Cleanup delegated listeners
        return () => {
            console.log("Client: EditLayer unmounting. Removing delegated listeners.");
            document.body.removeEventListener('mouseover', handleMouseOver);
            document.body.removeEventListener('mouseout', handleMouseOut);
            document.body.removeEventListener('click', handleClick, true);

            // Optional: Clear registry on unmount, though disconnect callbacks should handle it
            // nodeRegistry.current.clear();
        };
        // Dependencies: Only state values used *within this effect*
    }, [hoveredNodeId, selectedNodeId]); // Callbacks are stable due to useCallback

    // --- Render the Definition component here, passing the callbacks ---
    return (
        <>
            {/* This component now handles defining the element and uses the callbacks */}
            <BlocksNodeDefinition
                onNodeConnected={handleNodeConnected}
                onNodeDisconnected={handleNodeDisconnected}
            />

            {/* The visible editor UI placeholder */}
            <div style={{
                position: 'fixed',
                bottom: '10px',
                left: '10px',
                background: 'rgba(0, 0, 255, 0.7)',
                color: 'white',
                padding: '10px 20px',
                borderRadius: '5px',
                zIndex: 1000,
                pointerEvents: 'none',
            }}>
                Editor Layer (Client) <br/>
                Nodes: {nodeRegistry.current.size} <br/> {/* Display node count */}
                Hovered: {hoveredNodeId || 'None'} <br/>
                Selected: {selectedNodeId || 'None'}
            </div>
        </>
    );
};

export default EditLayer;