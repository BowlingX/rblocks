// lib/cms-renderer.tsx
import React from 'react';
import type {CmsNode} from './cms-data';
import BlocksNodeWrapper from '@/components/cms/BlocksNodeWrapper';

// Define the shape of the components map
type ComponentMap = {
    [key: string]: React.ComponentType<any>; // Allow any props for now
};

export const renderNode = async (
    nodeData: CmsNode | null,
    components: ComponentMap,
    parentType?: string // Pass parent type to know if we are inside a grid
): Promise<React.ReactNode | null> => {
    if (!nodeData) {
        return null;
    }

    const Component = components[nodeData.type];
    if (!Component) {
        console.warn(`No component found for type: ${nodeData.type}`);
        return <div key={nodeData.id}>Unknown component type: {nodeData.type}</div>;
    }

    // Recursively render children first
    const children = nodeData.children
        ? await Promise.all(
            nodeData.children.map(child => renderNode(child, components, nodeData.type)) // Pass current type as parentType
        )
        : [];

    // Prepare the props for the specific component (passing the 'data' object)
    const componentProps = {
        data: nodeData.data,
        // Pass rendered children TO THE COMPONENT if it expects them (like Grid)
        ...(nodeData.type === 'grid' && {children: children}),
    };

    // Create the actual component element
    const renderedComponent = React.createElement(
        Component,
        {key: nodeData.id, ...componentProps}
        // Children are passed via props for Grid, otherwise typically not needed here
    );

    // Determine layout styles IF this node is a direct child of a grid
    const layoutStyles: React.CSSProperties = {};
    if (parentType === 'grid' && nodeData.layout) {
        const {gridColumnStart, gridColumnSpan, gridRowStart, gridRowSpan} = nodeData.layout;
        if (gridColumnStart && gridColumnSpan) {
            layoutStyles.gridColumn = `${gridColumnStart} / span ${gridColumnSpan}`;
        }
        if (gridRowStart && gridRowSpan) {
            layoutStyles.gridRow = `${gridRowStart} / span ${gridRowSpan}`;
        }
        layoutStyles.border = '1px dotted green'; // Visual aid for grid items
        layoutStyles.padding = '5px';
    }

    // Wrap the rendered component with our custom element wrapper
    return React.createElement(
        BlocksNodeWrapper,
        {
            key: `${nodeData.id}-wrapper`, // Ensure wrapper has a unique key too
            nodeId: nodeData.id,
            style: layoutStyles, // Apply layout styles to the wrapper
        },
        renderedComponent // The actual RSC (Image, Text, Grid) goes inside
    );
};