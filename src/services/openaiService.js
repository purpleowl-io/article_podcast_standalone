// Client-side OpenAI service for direct API calls
import { getSetting } from "./storageService.js";
import logger from "../lib/logger.js";

const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions";

function sanitizeApiError(rawMessage, statusCode) {
    logger.error("[OpenAI] Raw API error:", rawMessage);
    if (statusCode === 401 || rawMessage?.includes("Incorrect API key"))
        return "OpenAI API key is invalid or expired. Please check your key in Settings.";
    if (statusCode === 429 || rawMessage?.includes("Rate limit") || rawMessage?.includes("quota"))
        return "OpenAI rate limit reached. Please wait a moment and try again.";
    if (statusCode === 400) return "Invalid request to OpenAI. The input may be too long or malformed.";
    if (statusCode >= 500) return "OpenAI service is temporarily unavailable. Please try again later.";
    return rawMessage || "An unexpected error occurred with the OpenAI API.";
}

/**
 * Get the OpenAI API key from settings
 */
function getApiKey() {
    const apiKey = getSetting("openaiApiKey");
    if (!apiKey) {
        throw new Error(
            "OpenAI API key not configured. Please add your API key in Settings."
        );
    }
    return apiKey;
}

function getTextModel() {
    return getSetting("textModel") || "gpt-5.2-instant";
}

/**
 * Estimate token count (rough approximation: 1 token ~ 4 chars)
 */
export function estimateTokens(text) {
    return Math.ceil(text.length / 4);
}

/**
 * Make a request to OpenAI API
 */
async function openaiRequest(messages, options = {}) {
    const apiKey = getApiKey();
    const {
        model = getTextModel(),
        temperature = 0.7,
        maxTokens = 4000,
        responseFormat = null,
    } = options;

    const body = {
        model,
        messages,
        temperature,
        max_completion_tokens: maxTokens,
    };

    if (responseFormat) {
        body.response_format = responseFormat;
    }

    const response = await fetch(OPENAI_API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(sanitizeApiError(error.error?.message, response.status));
    }

    const result = await response.json();

    if (!result.choices || result.choices.length === 0) {
        throw new Error(
            result.error?.message ||
            "OpenAI returned an empty response. Check your API key and quota."
        );
    }

    return result;
}

/**
 * Generate a content brief from an article -- breaks it into visual scenes for illustration
 */
export async function generateContentBrief(articleText, options = {}) {
    const {
        tone = "professional but engaging",
        targetAudience = "general business audience",
    } = options;

    logger.log("[OpenAI] Generating content brief...");

    const response = await openaiRequest(
        [
            {
                role: "system",
                content: `You are a content analyst who creates structured visual briefs for article illustration. Analyze the article and produce a brief that breaks it into key visual scenes.

The brief should:
- Summarize each major section or idea in 2-3 concise sentences
- Include [SCENE: description] markers to indicate distinct visual concepts
- Match the tone: ${tone}
- Target audience: ${targetAudience}
- Focus on identifying concrete, illustratable moments in the content
- Keep paragraphs short (2-3 sentences each)`,
            },
            {
                role: "user",
                content: `Create a visual content brief for this article:\n\n${articleText}`,
            },
        ],
        {
            temperature: 0.7,
            maxTokens: 4000,
        }
    );

    const content = response.choices[0].message.content;
    const wordCount = content.split(/\s+/).length;
    const readMinutes = Math.ceil(wordCount / 200);
    const estimatedDuration = `${readMinutes} min read`;

    logger.log("[OpenAI] Content brief generated:", wordCount, "words");

    return {
        content,
        requestId: response.id,
        usage: response.usage,
        wordCount,
        estimatedDuration,
    };
}

/**
 * Generate image prompts based on article and content brief
 */
export async function generateImagePrompts(articleText, contentBrief, options = {}) {
    const { style, imageCount = 8, styleDefinition, colorPalette } = options;

    logger.log("[OpenAI] Generating", imageCount, "image prompts for style:", style);
    if (colorPalette) {
        logger.log(
            "[OpenAI] Using color palette:",
            colorPalette.name || colorPalette.presetId
        );
    }

    const response = await openaiRequest(
        [
            {
                role: "system",
                content: `You are an expert at creating image generation prompts for AI art tools.
Your task is to create ${imageCount} image prompts that will accompany a blog article.

CRITICAL REQUIREMENTS:
1. Each prompt must describe specific visual elements, composition, lighting, and mood
2. Prompts should be detailed but focused (50-100 words each)
3. Describe concrete, visual scenes - not abstract concepts
4. Think about visual continuity between images
5. Each image should illustrate a different part of the narrative

AVOID POWERPOINT/INFOGRAPHIC STYLE - THIS IS CRITICAL:
- NO bullet point lists or text-heavy layouts
- NO multiple text bubbles with sentences or questions
- NO infographic-style panels with explanatory text
- If text appears, limit to 1-3 WORDS MAX (like "CHAOS" vs "ORDER")
- Tell the story VISUALLY through scenes, expressions, and actions - NOT through text overlays
- Prefer single focused scenes over multi-panel layouts
- The article already has the explanation - the image should SHOW, not TELL

GOOD: A stressed person at a cluttered desk with papers flying, contrasted with a calm person at a clean organized workspace
BAD: An image with speech bubbles saying "What problem are we solving?" and "What's our capacity for change?"

GOOD: A person looking confused at a tangled mess of wires and gears
BAD: Three labeled panels explaining "Forcing conformity", "Creating complexity", "Solving wrong problem"

The prompts will be combined with style information later. Focus on the CONTENT and COMPOSITION.

Output ONLY a valid JSON object with this exact structure:
{
  "prompts": [
    {
      "slotIndex": 0,
      "articleSegment": "The opening 2-3 sentences this illustrates",
      "basePrompt": "Your detailed visual description",
      "visualFocus": "Main subject/element",
      "mood": "Emotional tone",
      "composition": "Camera angle/framing notes"
    }
  ]
}`,
            },
            {
                role: "user",
                content: `Article:\n${articleText}\n\nContent Brief:\n${contentBrief}\n\nCreate ${imageCount} image prompts to illustrate this content.`,
            },
        ],
        {

            temperature: 0.8,
            maxTokens: 4000,
            responseFormat: { type: "json_object" },
        }
    );

    const parsed = safeParseJSON(response.choices[0].message.content);
    const prompts = parsed.prompts || parsed;

    // Build full prompts with style and color information
    const enrichedPrompts = prompts.map((p, idx) => ({
        slotIndex: p.slotIndex !== undefined ? p.slotIndex : idx,
        basePrompt: p.basePrompt,
        fullPrompt: buildFullPrompt(p.basePrompt, styleDefinition, colorPalette),
        articleSegment: p.articleSegment || p.transcriptSegment,
        visualFocus: p.visualFocus,
        mood: p.mood,
        composition: p.composition,
    }));

    logger.log("[OpenAI] Generated", enrichedPrompts.length, "prompts");

    return enrichedPrompts;
}

/**
 * Build a complete, self-contained prompt with style and color information
 */
export function buildFullPrompt(basePrompt, styleDefinition, colorPalette = null) {
    let prompt = `${styleDefinition.stylePromptPrefix} ${basePrompt}. ${styleDefinition.stylePromptSuffix}`;

    // Add color palette information if provided
    if (colorPalette && colorPalette.promptDescription) {
        prompt += `. Color scheme: ${colorPalette.promptDescription}`;
    }

    // Add anti-PowerPoint guidance to every image prompt
    prompt += `. IMPORTANT: Create a visual scene, NOT an infographic. No text labels, no bullet points, no speech bubbles with sentences. If any text appears, maximum 1-3 words only. Show the concept through imagery and visual storytelling.`;

    return prompt;
}

/**
 * Safely parse JSON with fallbacks for common issues
 */
function safeParseJSON(text) {
    try {
        return JSON.parse(text);
    } catch (e) {
        // Try to extract JSON from markdown code blocks
        const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        if (jsonMatch) {
            return JSON.parse(jsonMatch[1]);
        }
        // Try to find JSON object in the text
        const objectMatch = text.match(/\{[\s\S]*\}/);
        if (objectMatch) {
            return JSON.parse(objectMatch[0]);
        }
        throw new Error("Failed to parse OpenAI response as JSON");
    }
}

/**
 * Regenerate a single scene prompt based on narration
 */
export async function regenerateScenePrompt(narration, articleContext, styleDefinition) {
    logger.log("[OpenAI] Regenerating scene prompt...");

    const response = await openaiRequest(
        [
            {
                role: "system",
                content: `You are an expert at creating image generation prompts for AI art tools.
Create a NEW image prompt for a blog article illustration based on narration.

CRITICAL REQUIREMENTS:
1. Create a specific, visual scene description (50-100 words)
2. Describe concrete visual elements, composition, lighting, and mood
3. Focus on showing the concept visually, not explaining it with text

AVOID POWERPOINT/INFOGRAPHIC STYLE - THIS IS CRITICAL:
- NO bullet point lists or text-heavy layouts
- NO multiple text bubbles with sentences or questions
- NO infographic-style panels with explanatory text
- If text appears, limit to 1-3 WORDS MAX (like "CHAOS" vs "ORDER")
- Tell the story VISUALLY through scenes, expressions, and actions
- Prefer single focused scenes over multi-panel layouts

GOOD: A stressed person at a cluttered desk with papers flying, contrasted with a calm person at a clean workspace
BAD: An image with speech bubbles saying "What problem are we solving?"

Output ONLY a valid JSON object with this structure:
{
  "basePrompt": "Your detailed visual description",
  "visualFocus": "Main subject/element",
  "mood": "Emotional tone"
}`,
            },
            {
                role: "user",
                content: `NARRATION TO ILLUSTRATE:
"${narration}"

ARTICLE CONTEXT (for reference):
${articleContext.substring(0, 1500)}...

Create a new scene prompt for this narration.`,
            },
        ],
        {

            temperature: 0.8,
            maxTokens: 2000,
            responseFormat: { type: "json_object" },
        }
    );

    const parsed = safeParseJSON(response.choices[0].message.content);
    logger.log("[OpenAI] Generated new scene prompt");

    // Get the base prompt, cleaning it of any problematic characters
    let basePrompt = parsed.basePrompt || response.choices[0].message.content;

    // If we got the raw response, try to extract just the description
    if (!parsed.basePrompt && typeof basePrompt === "string") {
        basePrompt = basePrompt
            .replace(/```json\s*/g, "")
            .replace(/```\s*/g, "")
            .replace(/^\s*\{[\s\S]*"basePrompt"\s*:\s*"?/i, "")
            .replace(/"?\s*,?\s*"visualFocus"[\s\S]*$/i, "")
            .replace(/^["']|["']$/g, "");
    }

    return {
        basePrompt: basePrompt,
        visualFocus: parsed.visualFocus || null,
        mood: parsed.mood || null,
    };
}

/**
 * Analyze an image to extract its color palette
 */
export async function extractColorPalette(imageBase64, mimeType = "image/png") {
    logger.log("[OpenAI] Extracting color palette from image...");

    const response = await openaiRequest(
        [
            {
                role: "system",
                content: `You are an expert color analyst. Analyze the provided image and extract its dominant color palette.

Return a JSON object with:
1. "colors": Array of 5-7 hex color codes representing the main colors (from most to least dominant)
2. "name": A creative, descriptive name for this palette (2-4 words)
3. "promptDescription": A detailed description of the color scheme suitable for image generation prompts (50-80 words describing the colors, their relationships, mood, and aesthetic)

Focus on:
- Primary brand/dominant colors
- Secondary accent colors
- Background/neutral tones
- The overall mood and feeling the colors convey`,
            },
            {
                role: "user",
                content: [
                    {
                        type: "text",
                        text: "Extract the color palette from this image:",
                    },
                    {
                        type: "image_url",
                        image_url: {
                            url: `data:${mimeType};base64,${imageBase64}`,
                            detail: "low",
                        },
                    },
                ],
            },
        ],
        {

            temperature: 0.3,
            maxTokens: 2000,
            responseFormat: { type: "json_object" },
        }
    );

    const parsed = safeParseJSON(response.choices[0].message.content);

    logger.log(
        "[OpenAI] Extracted palette:",
        parsed.name,
        "with",
        parsed.colors?.length,
        "colors"
    );

    return {
        type: "extracted",
        name: parsed.name,
        colors: parsed.colors,
        promptDescription: parsed.promptDescription,
    };
}

/**
 * Generate blog post metadata (title, description, keywords, category) from article
 */
export async function generatePostMetadata(articleText) {
    logger.log("[OpenAI] Generating post metadata...");

    const response = await openaiRequest(
        [
            {
                role: "system",
                content: `You are an expert content strategist and SEO specialist. Analyze the provided article and generate metadata for a blog post.

Return a JSON object with:
1. "title": The article's title - extract it from the beginning of the article (usually a markdown heading like # Title or the first line). Clean it up if needed but keep the original meaning.
2. "description": A compelling meta description (150-160 characters) that summarizes the article and encourages clicks
3. "keywords": An array of 5-8 relevant SEO keywords/phrases
4. "category": A single category that best fits the content (e.g., "Technology", "Business", "Guide", "Tutorial", "Case Study", "Industry Insights")

Focus on:
- Extracting the actual title from the article content (look for # headings or the first meaningful line)
- Making the description actionable and engaging
- Choosing keywords that balance search volume and relevance
- Selecting a category that accurately represents the content type`,
            },
            {
                role: "user",
                content: `Extract the title and generate metadata for this article:\n\n${articleText}`,
            },
        ],
        {

            temperature: 0.5,
            maxTokens: 2000,
            responseFormat: { type: "json_object" },
        }
    );

    const parsed = safeParseJSON(response.choices[0].message.content);

    logger.log(
        "[OpenAI] Generated metadata - Title:",
        parsed.title,
        "Category:",
        parsed.category
    );

    return {
        title: parsed.title || "Untitled",
        description: parsed.description,
        keywords: parsed.keywords || [],
        category: parsed.category,
    };
}

/**
 * Generate embedding vector for text using text-embedding-3-small
 */
export async function generateEmbedding(text) {
    logger.log("[OpenAI] Generating embedding...");

    const apiKey = getApiKey();

    // Truncate text if too long (max ~8000 tokens for embedding model)
    const maxChars = 30000;
    const truncatedText = text.length > maxChars ? text.substring(0, maxChars) : text;

    const response = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model: "text-embedding-3-small",
            input: truncatedText,
            encoding_format: "float",
        }),
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(sanitizeApiError(error.error?.message, response.status));
    }

    const data = await response.json();
    const embedding = data.data[0].embedding;
    logger.log("[OpenAI] Generated embedding with", embedding.length, "dimensions");

    return embedding;
}

/**
 * Generate a hero image prompt for a blog post
 */
export async function generateHeroPrompt(articleText, title, styleDefinition) {
    logger.log("[OpenAI] Generating hero image prompt...");

    const response = await openaiRequest(
        [
            {
                role: "system",
                content: `You are an expert at creating hero/cover image prompts for blog posts.
Create a single, striking image prompt that:
1. Captures the essence of the article's main theme
2. Works well as a wide banner/hero image (16:9 aspect ratio)
3. Is visually appealing and professional
4. Avoids text, logos, or complex details that won't render well
5. Uses clear, concrete visual elements rather than abstract concepts

The prompt should be 50-80 words describing a compelling visual scene.
Return ONLY a JSON object with a "heroPrompt" field.`,
            },
            {
                role: "user",
                content: `Title: ${title}\n\nArticle Summary (first 500 chars):\n${articleText.substring(
                    0,
                    500
                )}`,
            },
        ],
        {

            temperature: 0.7,
            maxTokens: 2000,
            responseFormat: { type: "json_object" },
        }
    );

    const parsed = safeParseJSON(response.choices[0].message.content);
    const basePrompt = parsed.heroPrompt || parsed.prompt;

    // Build full prompt with style
    const fullPrompt = styleDefinition
        ? buildFullPrompt(basePrompt, styleDefinition, null)
        : basePrompt;

    logger.log("[OpenAI] Generated hero prompt");

    return {
        basePrompt,
        fullPrompt,
    };
}

/**
 * Generate an illustrated article by intelligently inserting image references
 * @param {string} originalArticle - The original article text
 * @param {Array} images - Array of image objects with { slotIndex, basePrompt, visualFocus }
 * @returns {Promise<string>} - Article with image markdown references embedded
 */
export async function generateIllustratedArticle(originalArticle, images) {
    logger.log(
        "[OpenAI] Generating illustrated article with AI-powered image placement..."
    );

    // Build image descriptions for the AI
    const imageDescriptions = images
        .map((img) => `- Image ${img.slotIndex}: "${img.basePrompt || img.visualFocus}"`)
        .join("\n");

    const response = await openaiRequest(
        [
            {
                role: "system",
                content: `You are an expert editor who integrates images into articles.

Your task is to take an article and a list of available images, then return the article with image references inserted at the most contextually appropriate locations.

Rules:
1. Insert images using markdown format: ![Image N](images/N.png) where N is the image number
2. Place each image right AFTER a paragraph that relates to its content
3. Do NOT add a hero image - that is handled separately by the blog software
4. CRITICAL: Distribute images EVENLY throughout the ENTIRE article from beginning to end
   - Divide the article into roughly equal sections based on the number of images
   - Place one image per section
   - Do NOT cluster images in the first half - spread them all the way to the end
5. Every provided image MUST be used exactly once
6. Do NOT modify the article text itself - only insert image references
7. Each image should be on its own line with blank lines before and after

Return ONLY the modified article text with images inserted. Do not wrap in code blocks or add any explanation.`,
            },
            {
                role: "user",
                content: `ARTICLE:
${originalArticle}

AVAILABLE IMAGES:
${imageDescriptions}

Please insert all the numbered images at appropriate locations in the article.`,
            },
        ],
        {

            temperature: 0.3,
            maxTokens: 8000,
        }
    );

    const illustratedArticle = response.choices[0].message.content.trim();
    logger.log("[OpenAI] Generated illustrated article");

    return illustratedArticle;
}
