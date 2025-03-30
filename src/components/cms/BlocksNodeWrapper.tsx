// components/cms/BlocksNodeWrapper.tsx (RSC)
import React from 'react';

interface BlocksNodeWrapperProps {
    nodeId: string;
    style?: React.CSSProperties; // To apply layout styles
    children?: React.ReactNode;
}

// This runs on the server
const BlocksNodeWrapper: React.FC<BlocksNodeWrapperProps> = ({nodeId, style, children}) => {
    // We always render the custom element tag, regardless of edit mode (as per request)
    // The custom element definition itself will be loaded client-side
    console.log(`RSC: Wrapping node ${nodeId} in <blocks-node>`);
    return React.createElement(
        'blocks-node',
        {
            'data-node-id': nodeId,
            style: style, // Apply grid layout styles directly here
        },
        children // The actual RSC content goes inside
    );
};

export default BlocksNodeWrapper;