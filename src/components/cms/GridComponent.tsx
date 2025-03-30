// components/cms/GridComponent.tsx (RSC - Layout Component)
import React from 'react';
import type { GridData } from '@/lib/cms-data';

interface GridComponentProps {
    data: GridData;
    children: React.ReactNode; // Will receive rendered child elements
}

// This is a Server Component
const GridComponent: React.FC<GridComponentProps> = ({ data, children }) => {
    console.log(`RSC: Rendering Grid with ${data.columns} columns`);

    const gridStyles: React.CSSProperties = {
        display: 'grid',
        gridTemplateColumns: `repeat(${data.columns}, 1fr)`,
        gap: data.gap,
        border: '1px solid lightgray', // Visual aid for debugging
        padding: data.gap,            // Add padding equal to gap
        minHeight: '100px',           // Ensure grid has some height
    };

    return (
        <div style={gridStyles}>
            {children}
        </div>
    );
};

export default GridComponent;