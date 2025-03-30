// app/page.tsx
import React from 'react';
import {getTree} from '@/lib/cms-data';
import {renderNode} from '@/lib/cms-renderer';
import {cmsComponents} from '@/lib/components'; // Import the component map
import BlocksNodeDefinition from '@/components/cms/BlocksNodeDefinition'; // Import the definition component
import EditLayer from '@/components/cms/EditLayer'; // Import the editor layer

// This is the main Server Component for the page
export default async function Home() {
    console.log("RSC: Rendering Page /");
    const cmsTree = await getTree();

    // Render the entire page structure recursively
    // Pass the component map to the renderer
    const cmsContent = await renderNode(cmsTree, cmsComponents);

    return (
        <main style={{padding: '20px', fontFamily: 'sans-serif'}}>

            <h1>My CMS Page (Rendered with RSCs)</h1>
            <div style={{marginTop: '20px', border: '2px solid black', padding: '10px'}}>
                {/* The rendered CMS content */}
                {cmsContent}
            </div>

            {/* The Editor UI Layer (Client Component) */}
            <EditLayer/>
        </main>
    );
}