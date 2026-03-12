# Article Image Studio

Generate styled AI images for your articles, insert them, and create post metadata -- all from a single HTML file running in your browser.

## Demo

[![Article Image Studio Walkthrough](https://img.youtube.com/vi/T6o6wA3k7Ds/maxresdefault.jpg)](https://youtu.be/T6o6wA3k7Ds)

## Features

-   **Article Upload**: Paste text or upload files (.txt, .md, .pdf)
-   **AI Content Brief**: Breaks your article into visual scenes for illustration
-   **Smart Image Prompts**: Automatically generates scene descriptions for image generation
-   **4 Visual Styles**: Cartoon, Papercut, 8-bit Pixel Art, Isometric
-   **Flexible Aspect Ratios**: 16:9, 9:16, 1:1, 4:3
-   **Image Generation**: Uses Google Gemini to create styled visuals
-   **Regeneration**: Regenerate individual images without affecting others
-   **Version History**: Keep track of all generated versions for each scene
-   **Post Export**: Generate metadata (title, slug, description, keywords) and export as a ZIP

## How It Works

Runs entirely in your browser. No server needed.

-   **Single HTML File**: Just open `dist/index.html` in any browser
-   **Local Storage**: Projects and images stored in IndexedDB
-   **Direct API Calls**: Makes API calls directly to OpenAI and Gemini
-   **Portable**: Share the HTML file with anyone

## Quick Start

```bash
npm install
npm run build
```

Then open `dist/index.html` in your browser. On first run, you'll be prompted to enter your API keys.

## Tech Stack

-   **Frontend**: React + Vite, shadcn/ui, TanStack Query, Tailwind CSS
-   **AI**: OpenAI GPT-5.2-instant (optional, for higher quality), Google Gemini 3 (required)

## Prerequisites

-   Node.js 18+
-   Google Gemini API key (required)
-   OpenAI API key (optional -- improves content brief and prompt quality)

## Development

```bash
npm run dev
```

Runs at http://localhost:5173.

## Project Structure

```
├── src/
│   ├── components/         # UI components
│   │   ├── ui/             # shadcn/ui primitives
│   │   ├── ArticleUpload.jsx
│   │   ├── ColorPaletteSelector.jsx
│   │   ├── ContentBriefViewer.jsx
│   │   ├── GenerationHistory.jsx
│   │   ├── ImageConfigPanel.jsx
│   │   ├── ImageGallery.jsx
│   │   ├── ImageSlot.jsx
│   │   ├── PostExportPanel.jsx
│   │   ├── ProjectList.jsx
│   │   ├── ReferenceImageUpload.jsx
│   │   ├── SettingsPanel.jsx
│   │   ├── StyleSelector.jsx
│   │   ├── ThemeProvider.jsx
│   │   └── ThemeToggle.jsx
│   ├── hooks/              # React Query hooks
│   ├── lib/                # API layer, logger, utilities
│   ├── services/           # AI service routing, IndexedDB storage
│   ├── data/               # Style definitions, color palettes
│   ├── App.jsx
│   └── main.jsx
├── index.html              # Vite entry
├── package.json
├── vite.config.js
└── tailwind.config.js
```

## Visual Styles

1. **Cartoon**: Bold outlines, vibrant colors, animated film aesthetic
2. **Papercut**: Layered paper cutouts with shadows, handcrafted feel
3. **8-Bit Pixel**: Retro pixel art aesthetic, chunky pixels
4. **Isometric**: Clean geometric projection, technical illustration

## Workflow

1. **Upload Article**: Paste text or upload a file
2. **Select Style**: Choose from 4 visual styles
3. **Configure Settings**: Aspect ratio, resolution, image count
4. **Generate Content**: AI creates a content brief and image prompts
5. **Generate Images**: Create visuals for each scene
6. **Refine**: Regenerate individual images as needed
7. **Export**: Generate post metadata and download as a ZIP

## Troubleshooting

### Debug Logging

Debug logging is off by default. To enable detailed logs in the browser console:

```js
localStorage.setItem("debug", "true");
```

Reload the page to see tagged log output (`[API]`, `[Gemini]`, `[OpenAI]`, etc.). To disable:

```js
localStorage.removeItem("debug");
```

### API Key Issues

-   Verify your Gemini API key is valid
-   OpenAI key is optional but improves text generation quality
-   Enable debug logging (above) to see detailed API errors in the console

### Image Generation Issues

-   Some prompts may be blocked by safety filters
-   Try regenerating with a different prompt
-   Enable debug logging for detailed error output

## License

MIT
