/**
 * Tour step definitions for each app step.
 * Selectors use [data-help="..."] attributes added to components.
 */

export const tourStepsByAppStep = {
  1: [
    {
      target: '[data-help="app-header"]',
      title: 'Welcome to Article Image Studio',
      content: 'This tool helps you generate styled AI images for your articles. Let\'s walk through the main features.',
      position: 'bottom',
    },
    {
      target: '[data-help="article-upload"]',
      title: 'Upload Your Article',
      content: 'Paste your article text directly, or upload a file (.txt, .md, or .pdf). This is the starting point for every project.',
      position: 'bottom',
    },
    {
      target: '[data-help="project-list"]',
      title: 'Your Projects',
      content: 'Previously created projects appear here. Click any project to continue working on it.',
      position: 'top',
    },
  ],

  2: [
    {
      target: '[data-help="article-editor"]',
      title: 'Review Your Article',
      content: 'Your uploaded article is shown here in markdown. You can edit it before generating images.',
      position: 'bottom',
    },
    {
      target: '[data-help="style-selector"]',
      title: 'Choose a Visual Style',
      content: 'Select the artistic style for your generated images: Cartoon, Papercut, 8-bit Pixel, or Isometric.',
      position: 'bottom',
    },
    {
      target: '[data-help="color-palette"]',
      title: 'Pick a Color Palette',
      content: 'Optionally choose a color palette to guide the image generation. This keeps all images visually consistent.',
      position: 'bottom',
    },
    {
      target: '[data-help="image-config"]',
      title: 'Image Settings',
      content: 'Configure aspect ratio, resolution, AI model, and how many image slots to generate.',
      position: 'left',
    },
    {
      target: '[data-help="reference-images"]',
      title: 'Reference Images',
      content: 'Upload reference images to guide the AI\'s visual output. These help maintain a consistent look.',
      position: 'left',
    },
    {
      target: '[data-help="generate-btn"]',
      title: 'Generate Content Brief',
      content: 'Once you\'re happy with the settings, click here to have AI analyze your article and create image prompts.',
      position: 'top',
    },
  ],

  3: [
    {
      target: '[data-help="content-brief"]',
      title: 'Content Brief',
      content: 'The AI-generated content brief summarizes your article and provides prompts for each image slot. You can regenerate or edit it.',
      position: 'bottom',
    },
    {
      target: '[data-help="image-gallery"]',
      title: 'Image Gallery',
      content: 'Each slot represents an image to illustrate a section of your article. Generate images, pick favorites, or regenerate individual slots.',
      position: 'top',
    },
    {
      target: '[data-help="export-btn"]',
      title: 'Export as Blog Post',
      content: 'When you have images you like, click here to move to the export step where you can download everything as a ZIP.',
      position: 'top',
    },
  ],

  4: [
    {
      target: '[data-help="post-export"]',
      title: 'Export Panel',
      content: 'Generate metadata for your blog post, review and edit the details, then export everything as a ZIP file with your article and images.',
      position: 'bottom',
    },
  ],
};

export function getTourSteps(appStep) {
  return tourStepsByAppStep[appStep] || tourStepsByAppStep[1];
}
