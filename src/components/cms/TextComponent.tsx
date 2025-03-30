// components/cms/TextComponent.tsx (RSC containing Client Component)
import React from 'react';
import type { TextData } from '@/lib/cms-data';
import TextClientComponent from './TextClientComponent'; // Import the Client Component

interface TextComponentProps {
    data: TextData;
}

// This is a Server Component
const TextComponent: React.FC<TextComponentProps> = ({ data }) => {
    const Tag = data.tag || 'p';
    console.log(`RSC: Rendering Text "${data.content.substring(0, 20)}..."`);

    return (
        <>
            <Tag>{data.content}</Tag>
            {/* Render the Client Component within the Server Component */}
            {/* Pass necessary data as props */}
            <TextClientComponent initialContent={data.content} />
        </>
    );
};

export default TextComponent;