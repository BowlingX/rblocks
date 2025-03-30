// components/cms/ImageComponent.tsx (RSC)
import React from 'react';
import type { ImageData } from '@/lib/cms-data';

interface ImageComponentProps {
    data: ImageData;
}

// This is a Server Component by default
const ImageComponent: React.FC<ImageComponentProps> = ({ data }) => {
    console.log(`RSC: Rendering Image ${data.src}`);
    return (
        <img
            src={data.src}
            alt={data.alt}
            width={data.width}
            height={data.height}
            style={{ maxWidth: '100%', height: 'auto' }} // Basic responsive style
        />
    );
};

export default ImageComponent;