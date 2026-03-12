// Style definitions for image generation
// Each style includes prefix/suffix prompts that are combined with the base prompt

export const styleDefinitions = {
    cartoon: {
        name: 'Cartoon',
        description: 'Bold outlines, vibrant colors, animated film aesthetic',
        stylePromptPrefix: 'A cartoon-style illustration with bold outlines, vibrant colors, and exaggerated features depicting',
        stylePromptSuffix: 'in a modern cartoon animation style similar to high-quality animated films, clean lines, cel-shaded, bright and appealing color palette',
        negativePrompt: 'photorealistic, photograph, 3D render, dark, gritty, realistic proportions',
        modelSettings: {
            guidanceScale: 7.5,
            styleStrength: 0.6,
        },
    },

    papercut: {
        name: 'Papercut',
        description: 'Layered paper cutouts with shadows, handcrafted feel',
        stylePromptPrefix: 'A papercut art style illustration with layered paper cutouts, subtle shadows between layers, and crafted texture showing',
        stylePromptSuffix: 'in papercut art style, layered paper effect, visible paper texture, soft shadows between layers, handcrafted aesthetic, dimensional paper craft',
        negativePrompt: 'flat, digital, photorealistic, smooth gradients, 3D render',
        modelSettings: {
            guidanceScale: 8.0,
            styleStrength: 0.7,
        },
    },

    '8bit': {
        name: '8-Bit Pixel Art',
        description: 'Retro video game aesthetic, chunky pixels, limited palette',
        stylePromptPrefix: 'An 8-bit pixel art illustration with limited color palette and chunky pixels depicting',
        stylePromptSuffix: 'in authentic 8-bit pixel art style, visible square pixels, limited retro color palette, nostalgic video game aesthetic, clean pixel edges, no anti-aliasing',
        negativePrompt: 'high resolution, smooth, photorealistic, gradients, modern graphics',
        modelSettings: {
            guidanceScale: 7.0,
            styleStrength: 0.8,
        },
    },

    isometric: {
        name: 'Isometric',
        description: 'Clean geometric projection, 30-degree angles, technical',
        stylePromptPrefix: 'An isometric projection illustration with precise 30-degree angles and clean geometric forms showing',
        stylePromptSuffix: 'in isometric art style, precise isometric projection, 30-degree angles, clean geometric shapes, no perspective distortion, technical illustration quality, consistent lighting',
        negativePrompt: 'perspective view, vanishing points, fisheye, wide angle, photorealistic',
        modelSettings: {
            guidanceScale: 7.5,
            styleStrength: 0.6,
        },
    },
};

export default styleDefinitions;

