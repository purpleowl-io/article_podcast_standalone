// Client-side Gemini service for direct API calls
import { getSetting } from "./storageService.js";
import logger from "../lib/logger.js";

const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models";

function sanitizeApiError(rawMessage, statusCode) {
    logger.error("[Gemini] Raw API error:", rawMessage);
    if (statusCode === 401 || statusCode === 403 || rawMessage?.includes("API_KEY_INVALID"))
        return "Gemini API key is invalid or expired. Please check your key in Settings.";
    if (statusCode === 429 || rawMessage?.includes("RATE_LIMIT") || rawMessage?.includes("quota"))
        return "Gemini rate limit reached. Please wait a moment and try again.";
    if (statusCode === 400) return "Invalid request to Gemini. The input may be too long or malformed.";
    if (statusCode >= 500) return "Gemini service is temporarily unavailable. Please try again later.";
    if (rawMessage?.includes("SAFETY") || rawMessage?.includes("blocked"))
        return "Request was blocked by content safety filters. Try modifying the prompt.";
    return rawMessage || "An unexpected error occurred with the Gemini API.";
}

/**
 * Get the Gemini API key from settings
 */
function getApiKey() {
    const apiKey = getSetting("geminiApiKey");
    if (!apiKey) {
        throw new Error(
            "Gemini API key not configured. Please add your API key in Settings."
        );
    }
    return apiKey;
}

/**
 * Make a text generation request to Gemini API
 */
async function geminiTextRequest(prompt, options = {}) {
    const apiKey = getApiKey();
    const {
        model = "gemini-3-flash-preview",
        temperature = 0.7,
        maxTokens = 4000,
        jsonMode = false,
    } = options;

    const url = `${GEMINI_API_URL}/${model}:generateContent`;

    const body = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
        },
    };

    if (jsonMode) {
        body.generationConfig.responseMimeType = "application/json";
    }

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(sanitizeApiError(error.error?.message, response.status));
    }

    const result = await response.json();

    if (!result.candidates || result.candidates.length === 0) {
        const blockReason = result.promptFeedback?.blockReason;
        if (blockReason) {
            throw new Error(`Gemini blocked the request: ${blockReason}`);
        }
        throw new Error("No response generated from Gemini");
    }

    const candidate = result.candidates[0];

    if (candidate.finishReason && candidate.finishReason !== "STOP" && candidate.finishReason !== "MAX_TOKENS") {
        throw new Error(`Gemini response blocked (reason: ${candidate.finishReason})`);
    }

    const text = candidate.content?.parts?.[0]?.text;
    if (!text) {
        logger.error("[Gemini] Unexpected response structure:", JSON.stringify(candidate).substring(0, 500));
        throw new Error("Gemini returned a response with no text content");
    }

    return text;
}

/**
 * Estimate token count (rough approximation)
 */
export function estimateTokens(text) {
    return Math.ceil(text.length / 4);
}

/**
 * Generate a content brief from an article using Gemini -- breaks it into visual scenes for illustration
 */
export async function generateContentBrief(articleText, options = {}) {
    const {
        tone = "professional but engaging",
        targetAudience = "general business audience",
    } = options;

    logger.log("[Gemini] Generating content brief...");

    const prompt = `You are a content analyst who creates structured visual briefs for article illustration. Analyze the following article and produce a brief that breaks it into key visual scenes.

REQUIREMENTS:
- Summarize each major section or idea in 2-3 concise sentences
- Include [SCENE: description] markers to indicate distinct visual concepts
- Match the tone: ${tone}
- Target audience: ${targetAudience}
- Focus on identifying concrete, illustratable moments in the content
- Keep paragraphs short (2-3 sentences each)

ARTICLE:
${articleText}

Create the visual content brief now:`;

    const content = await geminiTextRequest(prompt, {
        temperature: 0.7,
        maxTokens: 4000,
    });

    const wordCount = content.split(/\s+/).length;
    const readMinutes = Math.ceil(wordCount / 200);
    const estimatedDuration = `${readMinutes} min read`;

    logger.log("[Gemini] Content brief generated:", wordCount, "words");

    return {
        content,
        requestId: `gemini-${Date.now()}`,
        usage: { total_tokens: estimateTokens(articleText) + estimateTokens(content) },
        wordCount,
        estimatedDuration,
    };
}

/**
 * Generate image prompts based on article and content brief using Gemini
 */
export async function generateImagePrompts(articleText, contentBrief, options = {}) {
    const { style, imageCount = 8, styleDefinition, colorPalette } = options;

    logger.log("[Gemini] Generating", imageCount, "image prompts for style:", style);
    if (colorPalette) {
        logger.log(
            "[Gemini] Using color palette:",
            colorPalette.name || colorPalette.presetId
        );
    }

    const prompt = `You are an expert at creating image generation prompts for AI art tools.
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

ARTICLE:
${articleText}

CONTENT BRIEF:
${contentBrief}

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
}

Create ${imageCount} image prompts now:`;

    let responseText;
    let parsed;
    for (let attempt = 0; attempt < 2; attempt++) {
        responseText = await geminiTextRequest(prompt, {
            temperature: attempt === 0 ? 0.8 : 0.3,
            maxTokens: 4000,
            jsonMode: true,
        });
        try {
            parsed = safeParseJSON(responseText);
            break;
        } catch (e) {
            if (attempt === 0) {
                logger.warn("[Gemini] JSON parse failed on attempt 1, retrying with lower temperature...");
            } else {
                throw e;
            }
        }
    }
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

    logger.log("[Gemini] Generated", enrichedPrompts.length, "prompts");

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
 * Regenerate a single scene prompt based on narration
 */
export async function regenerateScenePrompt(narration, articleContext, styleDefinition) {
    logger.log("[Gemini] Regenerating scene prompt...");

    const prompt = `You are an expert at creating image generation prompts for AI art tools.
Create a NEW image prompt for a blog article illustration based on this narration segment.

NARRATION TO ILLUSTRATE:
"${narration}"

ARTICLE CONTEXT (for reference):
${articleContext.substring(0, 1500)}...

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
}`;

    const responseText = await geminiTextRequest(prompt, {
        temperature: 0.8,
        maxTokens: 2000,
        jsonMode: true,
    });

    const parsed = safeParseJSON(responseText);
    logger.log("[Gemini] Generated new scene prompt");

    // Get the base prompt, cleaning it of any problematic characters
    let basePrompt = parsed.basePrompt || responseText;

    // If we got the raw response, try to extract just the description
    if (!parsed.basePrompt && typeof basePrompt === "string") {
        // Remove any markdown or JSON artifacts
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
 * Analyze an image to extract its color palette using Gemini
 */
export async function extractColorPalette(imageBase64, mimeType = "image/png") {
    logger.log("[Gemini] Extracting color palette from image...");

    const apiKey = getApiKey();
    const model = "gemini-3-flash-preview";
    const url = `${GEMINI_API_URL}/${model}:generateContent`;

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
            contents: [
                {
                    parts: [
                        {
                            text: `You are an expert color analyst. Analyze this image and extract its dominant color palette.

Return a JSON object with:
1. "colors": Array of 5-7 hex color codes representing the main colors (from most to least dominant)
2. "name": A creative, descriptive name for this palette (2-4 words)
3. "promptDescription": A detailed description of the color scheme suitable for image generation prompts (50-80 words describing the colors, their relationships, mood, and aesthetic)

Focus on:
- Primary brand/dominant colors
- Secondary accent colors
- Background/neutral tones
- The overall mood and feeling the colors convey

Extract the color palette from this image:`,
                        },
                        {
                            inlineData: {
                                mimeType,
                                data: imageBase64,
                            },
                        },
                    ],
                },
            ],
            generationConfig: {
                temperature: 0.3,
                maxOutputTokens: 500,
                responseMimeType: "application/json",
            },
        }),
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(sanitizeApiError(error.error?.message, response.status));
    }

    const result = await response.json();

    if (!result.candidates || result.candidates.length === 0) {
        throw new Error("Gemini returned an empty response for color extraction");
    }

    const text = result.candidates[0].content.parts[0].text;
    const parsed = safeParseJSON(text);

    logger.log(
        "[Gemini] Extracted palette:",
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
    logger.log("[Gemini] Generating post metadata...");

    const prompt = `You are an expert content strategist and SEO specialist. Analyze the provided article and generate metadata for a blog post.

Return a JSON object with:
1. "title": The article's title - extract it from the beginning of the article (usually a markdown heading like # Title or the first line). Clean it up if needed but keep the original meaning.
2. "description": A compelling meta description (150-160 characters) that summarizes the article and encourages clicks
3. "keywords": An array of 5-8 relevant SEO keywords/phrases
4. "category": A single category that best fits the content (e.g., "Technology", "Business", "Guide", "Tutorial", "Case Study", "Industry Insights")

Focus on:
- Extracting the actual title from the article content (look for # headings or the first meaningful line)
- Making the description actionable and engaging
- Choosing keywords that balance search volume and relevance
- Selecting a category that accurately represents the content type

Article Content:
${articleText}

Return only the JSON object with title, description, keywords, and category.`;

    let responseText;
    let parsed;
    for (let attempt = 0; attempt < 2; attempt++) {
        responseText = await geminiTextRequest(prompt, {
            temperature: attempt === 0 ? 0.5 : 0.3,
            maxTokens: 2000,
            jsonMode: true,
        });
        try {
            parsed = safeParseJSON(responseText);
            break;
        } catch (e) {
            if (attempt === 0) {
                logger.warn("[Gemini] Metadata JSON parse failed, retrying...");
            } else {
                throw e;
            }
        }
    }

    logger.log(
        "[Gemini] Generated metadata - Title:",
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
 * Generate a hero image prompt for a blog post
 */
export async function generateHeroPrompt(articleText, title, styleDefinition) {
    logger.log("[Gemini] Generating hero image prompt...");

    const prompt = `You are an expert at creating hero/cover image prompts for blog posts.
Create a single, striking image prompt that:
1. Captures the essence of the article's main theme
2. Works well as a wide banner/hero image (16:9 aspect ratio)
3. Is visually appealing and professional
4. Avoids text, logos, or complex details that won't render well
5. Uses clear, concrete visual elements rather than abstract concepts

The prompt should be 50-80 words describing a compelling visual scene.

Title: ${title}

Article Summary (first 500 chars):
${articleText.substring(0, 500)}

Return ONLY a JSON object with a "heroPrompt" field containing your prompt.`;

    let responseText;
    let parsed;
    for (let attempt = 0; attempt < 2; attempt++) {
        responseText = await geminiTextRequest(prompt, {
            temperature: attempt === 0 ? 0.7 : 0.3,
            maxTokens: 2000,
            jsonMode: true,
        });
        try {
            parsed = safeParseJSON(responseText);
            break;
        } catch (e) {
            if (attempt === 0) {
                logger.warn("[Gemini] Hero prompt JSON parse failed, retrying...");
            } else {
                throw e;
            }
        }
    }
    const basePrompt = parsed.heroPrompt || parsed.prompt;

    // Build full prompt with style
    const fullPrompt = styleDefinition
        ? buildFullPrompt(basePrompt, styleDefinition, null)
        : basePrompt;

    logger.log("[Gemini] Generated hero prompt");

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
        "[Gemini] Generating illustrated article with AI-powered image placement..."
    );

    // Build image descriptions for the AI
    const imageDescriptions = images
        .map((img) => `- Image ${img.slotIndex}: "${img.basePrompt || img.visualFocus}"`)
        .join("\n");

    const prompt = `You are an expert editor who integrates images into articles.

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

ARTICLE:
${originalArticle}

AVAILABLE IMAGES:
${imageDescriptions}

Please insert all the numbered images at appropriate locations in the article, ensuring they are EVENLY distributed from start to finish.
Return ONLY the modified article text with images inserted. Do not wrap in code blocks or add any explanation.`;

    const illustratedArticle = await geminiTextRequest(prompt, {
        temperature: 0.3,
        maxTokens: 8000,
    });

    logger.log("[Gemini] Generated illustrated article");

    return illustratedArticle.trim();
}

/**
 * Safely parse JSON with fallbacks for common issues
 */
function safeParseJSON(text) {
    if (!text || typeof text !== "string") {
        logger.error("[Gemini] safeParseJSON received empty/invalid input:", typeof text);
        throw new Error("Gemini returned an empty response");
    }

    try {
        return JSON.parse(text);
    } catch (e) {
        // Try to extract JSON from markdown code blocks
        const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        if (jsonMatch) {
            try { return JSON.parse(jsonMatch[1]); } catch (_) {}
        }
        // Try to find JSON array in the text
        const arrayMatch = text.match(/\[[\s\S]*\]/);
        if (arrayMatch) {
            try { return JSON.parse(arrayMatch[0]); } catch (_) {}
        }
        // Try to find JSON object in the text
        const objectMatch = text.match(/\{[\s\S]*\}/);
        if (objectMatch) {
            try { return JSON.parse(objectMatch[0]); } catch (_) {}
        }
        logger.error("[Gemini] Failed to parse response (first 500 chars):", text.substring(0, 500));
        throw new Error("Failed to parse Gemini response as JSON");
    }
}

/**
 * Aspect ratio to dimensions mapping
 */
export const aspectRatioMap = {
    "16:9": { width: 1536, height: 864 },
    "9:16": { width: 864, height: 1536 },
    "1:1": { width: 1024, height: 1024 },
    "4:3": { width: 1152, height: 864 },
    "3:4": { width: 864, height: 1152 },
};

/**
 * Resolution presets
 */
export const resolutionPresets = {
    standard: { maxDimension: 1024 },
    high: { maxDimension: 1536 },
};

/**
 * Get image dimensions for given aspect ratio and resolution
 */
export function getImageDimensions(aspectRatio, resolution) {
    const base = aspectRatioMap[aspectRatio] || aspectRatioMap["16:9"];
    const maxDim = resolutionPresets[resolution]?.maxDimension || 1024;

    const scale = maxDim / Math.max(base.width, base.height);
    return {
        width: Math.round(base.width * scale),
        height: Math.round(base.height * scale),
    };
}

/**
 * Generate an image using Gemini API
 */
export async function generateImage(prompt, options = {}) {
    const {
        aspectRatio = "16:9",
        resolution = "high",
        numberOfImages = 1,
        referenceImages = [],
        imageModel = "gemini-3.1-flash-image-preview",
    } = options;

    logger.log("[Gemini] Generating image...");
    logger.log("[Gemini] Model:", imageModel);
    logger.log("[Gemini] Prompt:", prompt.substring(0, 100) + "...");
    if (referenceImages.length > 0) {
        logger.log(
            "[Gemini] Using",
            referenceImages.length,
            "reference image(s) for style guidance"
        );
    }

    const apiKey = getApiKey();
    const url = `${GEMINI_API_URL}/${imageModel}:generateContent`;

    try {
        // Build content parts - text prompt first, then reference images
        const parts = [];

        // Add reference images if provided (for style guidance)
        if (referenceImages.length > 0) {
            parts.push({
                text: "Use the following reference image(s) as style guidance. Generate a NEW image that matches this visual style:",
            });

            for (const ref of referenceImages) {
                parts.push({
                    inlineData: {
                        mimeType: ref.mimeType || "image/png",
                        data: ref.base64,
                    },
                });
            }

            parts.push({
                text: `\nNow generate a new image with the above style, based on this description. Output ONLY the image, no text explanation needed.\n\nImage description: ${prompt}`,
            });
        } else {
            parts.push({
                text: `Generate an image with the following description. Output ONLY the image, no text explanation needed.\n\nImage description: ${prompt}`,
            });
        }

        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
                contents: [{ parts }],
                generationConfig: {
                    responseModalities: ["image", "text"],
                    imageConfig: {
                        aspectRatio: aspectRatio,
                    },
                },
            }),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(sanitizeApiError(error.error?.message, response.status));
        }

        const result = await response.json();
        const images = [];

        // Extract image data from response
        if (result.candidates && result.candidates.length > 0) {
            for (const candidate of result.candidates) {
                if (candidate.content && candidate.content.parts) {
                    for (const part of candidate.content.parts) {
                        if (
                            part.inlineData &&
                            part.inlineData.mimeType?.startsWith("image/")
                        ) {
                            images.push({
                                base64: part.inlineData.data,
                                mimeType: part.inlineData.mimeType,
                                seed: null,
                                index: images.length,
                            });
                        }
                    }
                }
            }
        }

        if (images.length === 0) {
            throw new Error("No image was generated in the response");
        }

        logger.log("[Gemini] Generated", images.length, "image(s)");
        return images;
    } catch (error) {
        logger.error("[Gemini] Generation error:", error.message);

        // Check for safety filter blocks
        if (error.message?.includes("SAFETY") || error.message?.includes("blocked")) {
            throw new ImageGenerationError(
                "Image generation was blocked by safety filters. Try modifying the prompt.",
                "SAFETY_BLOCKED"
            );
        }

        throw new ImageGenerationError(error.message, "GENERATION_FAILED");
    }
}

/**
 * Sanitize prompt to avoid safety filter issues
 */
export function sanitizePrompt(prompt) {
    const sensitiveTerms = [
        "blood",
        "weapon",
        "violent",
        "gore",
        "death",
        "nude",
        "naked",
        "explicit",
        "drug",
    ];

    let sanitized = prompt;
    sensitiveTerms.forEach((term) => {
        const regex = new RegExp(`\\b${term}\\b`, "gi");
        sanitized = sanitized.replace(regex, "");
    });

    return sanitized.replace(/\s+/g, " ").trim();
}

/**
 * Custom error class for image generation errors
 */
export class ImageGenerationError extends Error {
    constructor(message, code) {
        super(message);
        this.name = "ImageGenerationError";
        this.code = code;
    }
}
