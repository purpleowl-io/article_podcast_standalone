// Predefined color palettes for image generation
// Each palette includes hex colors and descriptive terms for prompts

export const colorPalettes = {
    corporate_purple: {
        name: 'Corporate Purple',
        description: 'Professional purple theme, perfect for business and tech content',
        colors: ['#7C3AED', '#A78BFA', '#C4B5FD', '#EDE9FE', '#1F2937', '#F9FAFB'],
        promptDescription:
            'professional purple and violet color scheme with deep purples (#7C3AED), soft lavender (#A78BFA), light violet tints (#C4B5FD), and dark charcoal accents (#1F2937), clean corporate aesthetic',
        preview: 'linear-gradient(135deg, #7C3AED 0%, #A78BFA 50%, #C4B5FD 100%)',
    },

    ocean_blue: {
        name: 'Ocean Blue',
        description: 'Calm and trustworthy blue tones',
        colors: ['#0EA5E9', '#38BDF8', '#7DD3FC', '#E0F2FE', '#0C4A6E', '#F8FAFC'],
        promptDescription:
            'calming ocean blue color palette with deep sky blue (#0EA5E9), bright cyan (#38BDF8), soft light blue (#7DD3FC), and dark navy accents (#0C4A6E), professional and trustworthy feel',
        preview: 'linear-gradient(135deg, #0C4A6E 0%, #0EA5E9 50%, #7DD3FC 100%)',
    },

    warm_sunset: {
        name: 'Warm Sunset',
        description: 'Energetic oranges and warm tones',
        colors: ['#F97316', '#FB923C', '#FDBA74', '#FFF7ED', '#7C2D12', '#FFFBEB'],
        promptDescription:
            'warm sunset color palette with vibrant orange (#F97316), soft tangerine (#FB923C), peachy tones (#FDBA74), cream white (#FFF7ED), and deep burnt sienna accents (#7C2D12), energetic and inviting',
        preview: 'linear-gradient(135deg, #7C2D12 0%, #F97316 50%, #FDBA74 100%)',
    },

    forest_green: {
        name: 'Forest Green',
        description: 'Natural greens for eco and wellness themes',
        colors: ['#16A34A', '#4ADE80', '#86EFAC', '#DCFCE7', '#14532D', '#F0FDF4'],
        promptDescription:
            'natural forest green color scheme with rich emerald (#16A34A), bright lime green (#4ADE80), soft mint (#86EFAC), and deep forest accents (#14532D), organic and refreshing',
        preview: 'linear-gradient(135deg, #14532D 0%, #16A34A 50%, #86EFAC 100%)',
    },

    monochrome: {
        name: 'Monochrome',
        description: 'Clean black, white, and grays',
        colors: ['#18181B', '#3F3F46', '#71717A', '#A1A1AA', '#E4E4E7', '#FAFAFA'],
        promptDescription:
            'sophisticated monochrome palette with pure black (#18181B), charcoal grays (#3F3F46, #71717A), silver tones (#A1A1AA), and clean whites (#FAFAFA), elegant and minimal',
        preview: 'linear-gradient(135deg, #18181B 0%, #71717A 50%, #E4E4E7 100%)',
    },

    candy_pink: {
        name: 'Candy Pink',
        description: 'Playful pinks and magentas',
        colors: ['#EC4899', '#F472B6', '#FBCFE8', '#FDF2F8', '#831843', '#FFF1F2'],
        promptDescription:
            'playful candy pink palette with hot pink (#EC4899), soft rose (#F472B6), blush tones (#FBCFE8), and deep magenta accents (#831843), fun and creative',
        preview: 'linear-gradient(135deg, #831843 0%, #EC4899 50%, #FBCFE8 100%)',
    },

    earth_tones: {
        name: 'Earth Tones',
        description: 'Warm browns and natural colors',
        colors: ['#A16207', '#CA8A04', '#FDE047', '#FEF9C3', '#422006', '#FEFCE8'],
        promptDescription:
            'earthy warm palette with amber (#A16207), golden yellow (#CA8A04), soft butter (#FDE047), cream (#FEF9C3), and rich brown accents (#422006), grounded and natural',
        preview: 'linear-gradient(135deg, #422006 0%, #A16207 50%, #FDE047 100%)',
    },

    tech_cyan: {
        name: 'Tech Cyan',
        description: 'Modern techy cyan and dark theme',
        colors: ['#06B6D4', '#22D3EE', '#67E8F9', '#CFFAFE', '#164E63', '#083344'],
        promptDescription:
            'modern tech-inspired palette with electric cyan (#06B6D4), bright teal (#22D3EE), soft aqua (#67E8F9), and deep dark teal (#083344), futuristic and digital',
        preview: 'linear-gradient(135deg, #083344 0%, #06B6D4 50%, #67E8F9 100%)',
    },
};

export default colorPalettes;

