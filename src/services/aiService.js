// Unified AI service that routes to available providers
// Uses OpenAI for text generation when available, falls back to Gemini
// Always uses Gemini for image generation

import { getSetting } from "./storageService.js";
import logger from "../lib/logger.js";
import * as openaiService from "./openaiService.js";
import * as geminiService from "./geminiService.js";
import {
    splitIntoBlocks,
    formatBlocksForPrompt,
    normalizePlacements,
    insertImages,
} from "../lib/imagePlacement.js";

/**
 * Check which AI providers are available
 */
export function getAvailableProviders() {
    const openaiKey = getSetting("openaiApiKey");
    const geminiKey = getSetting("geminiApiKey");

    return {
        openai: !!openaiKey,
        gemini: !!geminiKey,
        textProvider: openaiKey ? "openai" : geminiKey ? "gemini" : null,
        imageProvider: geminiKey ? "gemini" : null,
    };
}

/**
 * Check if the app is properly configured
 */
export function isConfigured() {
    const providers = getAvailableProviders();
    // Only Gemini is required
    return providers.gemini;
}

/**
 * Get current mode description
 */
export function getMode() {
    const providers = getAvailableProviders();
    if (providers.openai && providers.gemini) {
        return "openai+gemini";
    }
    if (providers.gemini) {
        return "gemini-only";
    }
    return "not-configured";
}

/**
 * Generate a content brief from an article
 * Uses OpenAI if available, otherwise Gemini
 */
export async function generateContentBrief(articleText, options = {}) {
    const providers = getAvailableProviders();

    if (providers.openai) {
        logger.log("[AI] Using OpenAI for content brief generation");
        return openaiService.generateContentBrief(articleText, options);
    }

    if (providers.gemini) {
        logger.log("[AI] Using Gemini for content brief generation");
        return geminiService.generateContentBrief(articleText, options);
    }

    throw new Error("No AI provider configured. Please add your API key in Settings.");
}

/**
 * Generate image prompts based on article and content brief
 * Uses OpenAI if available, otherwise Gemini
 */
export async function generateImagePrompts(articleText, contentBrief, options = {}) {
    const providers = getAvailableProviders();

    if (providers.openai) {
        logger.log("[AI] Using OpenAI for image prompt generation");
        return openaiService.generateImagePrompts(articleText, contentBrief, options);
    }

    if (providers.gemini) {
        logger.log("[AI] Using Gemini for image prompt generation");
        return geminiService.generateImagePrompts(articleText, contentBrief, options);
    }

    throw new Error("No AI provider configured. Please add your API key in Settings.");
}

/**
 * Extract color palette from an image
 * Uses OpenAI if available, otherwise Gemini
 */
export async function extractColorPalette(imageBase64, mimeType = "image/png") {
    const providers = getAvailableProviders();

    if (providers.openai) {
        logger.log("[AI] Using OpenAI for color extraction");
        return openaiService.extractColorPalette(imageBase64, mimeType);
    }

    if (providers.gemini) {
        logger.log("[AI] Using Gemini for color extraction");
        return geminiService.extractColorPalette(imageBase64, mimeType);
    }

    throw new Error("No AI provider configured. Please add your API key in Settings.");
}

/**
 * Generate an image
 * Always uses Gemini
 */
export async function generateImage(prompt, options = {}) {
    const providers = getAvailableProviders();

    if (!providers.gemini) {
        throw new Error(
            "Gemini API key is required for image generation. Please add your API key in Settings."
        );
    }

    logger.log("[AI] Using Gemini for image generation");
    return geminiService.generateImage(prompt, options);
}

/**
 * Build a full prompt with style and color information
 */
export function buildFullPrompt(basePrompt, styleDefinition, colorPalette = null) {
    // Both services have the same implementation
    return geminiService.buildFullPrompt(basePrompt, styleDefinition, colorPalette);
}

/**
 * Estimate token count
 */
export function estimateTokens(text) {
    return geminiService.estimateTokens(text);
}

/**
 * Sanitize prompt for safety
 */
export function sanitizePrompt(prompt) {
    return geminiService.sanitizePrompt(prompt);
}

/**
 * Generate blog post metadata (title, description, keywords, category)
 * Uses OpenAI if available, otherwise Gemini
 */
export async function generatePostMetadata(articleText) {
    const providers = getAvailableProviders();

    if (providers.openai) {
        logger.log("[AI] Using OpenAI for metadata generation");
        return openaiService.generatePostMetadata(articleText);
    }

    if (providers.gemini) {
        logger.log("[AI] Using Gemini for metadata generation");
        return geminiService.generatePostMetadata(articleText);
    }

    throw new Error("No AI provider configured. Please add your API key in Settings.");
}

/**
 * Generate embedding vector for text
 * Uses OpenAI (embedding models only available in OpenAI currently)
 */
export async function generateEmbedding(text) {
    const providers = getAvailableProviders();

    if (providers.openai) {
        logger.log("[AI] Using OpenAI for embedding generation");
        return openaiService.generateEmbedding(text);
    }

    // Return empty array if no OpenAI - Gemini doesn't have embeddings API in same format
    logger.log("[AI] OpenAI not available - returning empty embedding");
    return [];
}

/**
 * Generate hero image prompt for a blog post
 * Uses OpenAI if available, otherwise Gemini
 */
export async function generateHeroPrompt(articleText, title, styleDefinition) {
    const providers = getAvailableProviders();

    if (providers.openai) {
        logger.log("[AI] Using OpenAI for hero prompt generation");
        return openaiService.generateHeroPrompt(articleText, title, styleDefinition);
    }

    if (providers.gemini) {
        logger.log("[AI] Using Gemini for hero prompt generation");
        return geminiService.generateHeroPrompt(articleText, title, styleDefinition);
    }

    throw new Error("No AI provider configured. Please add your API key in Settings.");
}

/**
 * Generate an illustrated article with AI-powered image placement.
 * The AI only picks a paragraph for each image; the references are then
 * inserted into the original text, so the article is never reworded or cut off.
 * If the AI's answer is unusable, images are spaced evenly instead.
 * Uses OpenAI if available, otherwise Gemini
 */
export async function generateIllustratedArticle(originalArticle, images) {
    const providers = getAvailableProviders();
    if (!providers.openai && !providers.gemini) {
        throw new Error("No AI provider configured. Please add your API key in Settings.");
    }

    const article = originalArticle || "";
    const blocks = splitIntoBlocks(article);
    let placements = new Map();

    if (blocks.length > 0 && images?.length > 0) {
        const service = providers.openai ? openaiService : geminiService;
        logger.log(
            `[AI] Using ${providers.openai ? "OpenAI" : "Gemini"} for image placement`
        );

        try {
            const raw = await service.suggestImagePlacements(
                formatBlocksForPrompt(blocks),
                images
            );
            placements = normalizePlacements(raw, images, blocks.length);
        } catch (error) {
            logger.warn(
                "[AI] Image placement failed, spacing images evenly instead:",
                error.message
            );
        }

        if (placements.size < images.length) {
            logger.warn(
                `[AI] Got placements for ${placements.size} of ${images.length} images, spacing the rest evenly`
            );
        }
    }

    return insertImages(article, images, placements);
}

/**
 * Regenerate a single scene prompt based on narration
 * Uses OpenAI if available, otherwise Gemini
 */
export async function regenerateScenePrompt(narration, articleContext, styleDefinition) {
    const providers = getAvailableProviders();

    if (providers.openai) {
        logger.log("[AI] Using OpenAI for scene prompt regeneration");
        return openaiService.regenerateScenePrompt(
            narration,
            articleContext,
            styleDefinition
        );
    }

    if (providers.gemini) {
        logger.log("[AI] Using Gemini for scene prompt regeneration");
        return geminiService.regenerateScenePrompt(
            narration,
            articleContext,
            styleDefinition
        );
    }

    throw new Error("No AI provider configured. Please add your API key in Settings.");
}

/**
 * Re-export error class
 */
export { ImageGenerationError } from "./geminiService.js";
