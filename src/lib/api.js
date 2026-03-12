// Client-side API layer using local IndexedDB + direct AI API calls
import * as storageService from "@/services/storageService";
import * as aiService from "@/services/aiService";
import logger from "./logger.js";
import { styleDefinitions } from "@/data/styleDefinitions";
import { colorPalettes } from "@/data/colorPalettes";
import { styleImages } from "@/data/styleImages";

function generateId() {
    const timestamp = Date.now().toString(16);
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const randomPart = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return timestamp + randomPart;
}

// Convert data URL to base64 string (without the prefix)
function dataUrlToBase64(dataUrl) {
    if (!dataUrl) return null;
    const match = dataUrl.match(/^data:[^;]+;base64,(.+)$/);
    return match ? match[1] : null;
}

// Generate slug from title
function generateSlug(title) {
    return title
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .trim()
        .substring(0, 60);
}

// Calculate read time from content
function calculateReadTime(content) {
    const wordsPerMinute = 200;
    const wordCount = content.split(/\s+/).filter(Boolean).length;
    const minutes = Math.ceil(wordCount / wordsPerMinute);
    return `${minutes} min read`;
}

export const projectsApi = {
    create: async (data) => {
        let articleText = data.article;

        // Handle file upload - read file content
        if (data.articleFile) {
            articleText = await readFileAsText(data.articleFile);
        }

        if (!articleText || articleText.trim().length === 0) {
            throw new Error("Article text is required");
        }

        const project = await storageService.createProject({
            name: data.name || "Untitled Project",
            originalArticle: articleText.trim(),
        });

        logger.log("[API] Project created:", project.id);
        return project;
    },

    get: async (id) => {
        const project = await storageService.getProject(id);
        if (!project) {
            throw new Error("Project not found");
        }
        return project;
    },

    list: async () => {
        return storageService.listProjects();
    },

    update: async (id, updates) => {
        return storageService.updateProject(id, updates);
    },

    delete: async (id) => {
        return storageService.deleteProject(id);
    },

    generateContent: async (id, imageConfig) => {
        const project = await storageService.getProject(id);
        if (!project) throw new Error("Project not found");

        const MAX_ARTICLE_CHARS = 50000;
        let articleText = project.originalArticle;
        if (articleText.length > MAX_ARTICLE_CHARS) {
            logger.warn(
                `[API] Article exceeds ${MAX_ARTICLE_CHARS} chars (${articleText.length}), truncating for AI processing`
            );
            articleText = articleText.substring(0, MAX_ARTICLE_CHARS);
        }

        // Update status
        await storageService.updateProject(id, {
            status: "processing",
            imageConfig,
        });

        try {
            logger.log("[API] Starting content generation for project:", id);

            // Step 1: Generate content brief
            const brief = await aiService.generateContentBrief(articleText);

            const contentBriefData = {
                _id: generateId(),
                content: brief.content,
                generatedAt: new Date().toISOString(),
                requestId: brief.requestId,
                wordCount: brief.wordCount,
                estimatedDuration: brief.estimatedDuration,
            };

            // Step 2: Get style definition
            const styleDef = styleDefinitions[imageConfig.style];
            if (!styleDef) {
                throw new Error(`Unknown style: ${imageConfig.style}`);
            }

            // Step 2b: Get color palette (preset or custom)
            let colorPalette = imageConfig.colorPalette;
            if (colorPalette?.type === "preset" && colorPalette.presetId) {
                const preset = colorPalettes[colorPalette.presetId];
                if (preset) {
                    colorPalette = {
                        ...colorPalette,
                        promptDescription: preset.promptDescription,
                    };
                }
            }

            // Step 3: Generate image prompts AND hero prompt in parallel
            logger.log("[API] Generating image prompts and hero prompt in parallel...");
            const [imagePrompts, heroPromptResult] = await Promise.all([
                aiService.generateImagePrompts(
                    articleText,
                    brief.content,
                    {
                        style: imageConfig.style,
                        imageCount: imageConfig.imageCount || 8,
                        styleDefinition: styleDef,
                        colorPalette: colorPalette,
                    }
                ),
                aiService.generateHeroPrompt(
                    articleText,
                    project.name,
                    styleDef
                ),
            ]);

            // Build the full hero prompt with the same style and color palette
            const heroFullPrompt = aiService.buildFullPrompt(
                heroPromptResult.basePrompt,
                styleDef,
                colorPalette
            );

            // Step 5: Build image slots with hero as slot 0
            // Hero slot (index 0)
            const heroSlot = {
                slotIndex: 0,
                isHero: true, // Flag to identify hero slot
                basePrompt: heroPromptResult.basePrompt,
                fullPrompt: heroFullPrompt,
                articleSegment: "Hero/Cover Image",
                visualFocus: "Cover image",
                mood: "Engaging",
                composition: "Wide banner (16:9)",
                generations: [],
                currentGenerationIndex: 0,
            };

            // Content image slots (indices 1, 2, 3, ...)
            const contentSlots = imagePrompts.map((prompt, idx) => ({
                slotIndex: idx + 1, // Shifted by 1 to make room for hero
                basePrompt: prompt.basePrompt,
                fullPrompt: prompt.fullPrompt,
                articleSegment: prompt.articleSegment,
                visualFocus: prompt.visualFocus,
                mood: prompt.mood,
                composition: prompt.composition,
                generations: [],
                currentGenerationIndex: 0,
            }));

            // Combine hero + content slots
            const imageSlots = [heroSlot, ...contentSlots];

            const updatedProject = await storageService.updateProject(id, {
                contentBrief: contentBriefData,
                imageSlots,
                status: "ready",
                errorMessage: null,
            });

            logger.log("[API] Content generation complete");
            return updatedProject;
        } catch (error) {
            logger.error("[API] Content generation error:", error.message);
            await storageService.updateProject(id, {
                status: "error",
                errorMessage: error.message,
            });
            throw error;
        }
    },

    generateImages: async (id, { onProgress } = {}) => {
        const project = await storageService.getProject(id);
        if (!project) throw new Error("Project not found");

        logger.log("[API] Generating images for project:", id);

        // Get style reference image
        const styleImage = styleImages[project.imageConfig.style];
        const styleBase64 = dataUrlToBase64(styleImage);

        const totalSlots = project.imageSlots.length;
        let completedCount = 0;
        const CONCURRENCY = 3; // Generate 3 images in parallel

        // Process slots in parallel batches
        const slots = [...project.imageSlots];

        for (let i = 0; i < slots.length; i += CONCURRENCY) {
            const batch = slots.slice(i, i + CONCURRENCY);

            // Generate batch in parallel
            await Promise.all(
                batch.map(async (slot) => {
                    try {
                        await generateImageForSlot(project, slot.slotIndex, styleBase64);
                        completedCount++;

                        // Call progress callback with updated project
                        if (onProgress) {
                            const updatedProject = await storageService.getProject(id);
                            onProgress({
                                completed: completedCount,
                                total: totalSlots,
                                project: updatedProject,
                            });
                        }
                    } catch (error) {
                        completedCount++;
                        logger.error(
                            `[API] Failed to generate image for slot ${slot.slotIndex}:`,
                            error.message
                        );
                        // Still call progress to update count
                        if (onProgress) {
                            onProgress({
                                completed: completedCount,
                                total: totalSlots,
                                project: await storageService.getProject(id),
                                error: {
                                    slotIndex: slot.slotIndex,
                                    message: error.message,
                                },
                            });
                        }
                    }
                })
            );

            // Refresh project state for next batch
            project.imageSlots = (await storageService.getProject(id)).imageSlots;
        }

        logger.log("[API] All images generated");
        return storageService.getProject(id);
    },

    regenerateImage: async (id, slotIndex, customPrompt = null) => {
        const project = await storageService.getProject(id);
        if (!project) throw new Error("Project not found");

        const slot = project.imageSlots.find((s) => s.slotIndex === slotIndex);
        if (!slot) throw new Error("Image slot not found");

        // Update prompt if custom one provided
        if (customPrompt) {
            const styleDef = styleDefinitions[project.imageConfig.style];
            let colorPalette = project.imageConfig.colorPalette;
            if (colorPalette?.type === "preset" && colorPalette.presetId) {
                const preset = colorPalettes[colorPalette.presetId];
                if (preset) {
                    colorPalette = {
                        ...colorPalette,
                        promptDescription: preset.promptDescription,
                    };
                }
            }
            slot.fullPrompt = aiService.buildFullPrompt(
                customPrompt,
                styleDef,
                colorPalette
            );
            slot.basePrompt = customPrompt;
        }

        // Get style reference image
        const styleImage = styleImages[project.imageConfig.style];
        const styleBase64 = dataUrlToBase64(styleImage);

        await generateImageForSlot(project, slotIndex, styleBase64);

        const updatedProject = await storageService.getProject(id);
        const updatedSlot = updatedProject.imageSlots.find(
            (s) => s.slotIndex === slotIndex
        );
        return { imageSlot: updatedSlot };
    },

    regenerateScenePrompt: async (id, slotIndex) => {
        const project = await storageService.getProject(id);
        if (!project) throw new Error("Project not found");

        const slot = project.imageSlots.find((s) => s.slotIndex === slotIndex);
        if (!slot) throw new Error("Image slot not found");

        logger.log("[API] Regenerating scene prompt for slot:", slotIndex);

        const styleDef = styleDefinitions[project.imageConfig.style];
        let colorPalette = project.imageConfig.colorPalette;
        if (colorPalette?.type === "preset" && colorPalette.presetId) {
            const preset = colorPalettes[colorPalette.presetId];
            if (preset) {
                colorPalette = {
                    ...colorPalette,
                    promptDescription: preset.promptDescription,
                };
            }
        }

        const newPrompt = await aiService.regenerateScenePrompt(
            slot.articleSegment,
            project.originalArticle,
            styleDef
        );

        // Clean the base prompt - remove special characters that might break image generation
        let cleanedBasePrompt = newPrompt.basePrompt
            .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ") // Remove control characters
            .replace(/[""'']/g, '"') // Normalize quotes
            .replace(/\n+/g, " ") // Replace newlines with spaces
            .replace(/\s+/g, " ") // Collapse multiple spaces
            .trim();

        logger.log(
            "[API] Cleaned base prompt:",
            cleanedBasePrompt.substring(0, 100) + "..."
        );

        // Update the slot with the new prompt
        slot.basePrompt = cleanedBasePrompt;
        slot.fullPrompt = aiService.buildFullPrompt(
            cleanedBasePrompt,
            styleDef,
            colorPalette
        );
        slot.visualFocus = newPrompt.visualFocus || slot.visualFocus;
        slot.mood = newPrompt.mood || slot.mood;

        await storageService.updateProject(project.id, {
            imageSlots: project.imageSlots,
        });

        logger.log("[API] Scene prompt regenerated for slot:", slotIndex);
        return { imageSlot: slot };
    },

    selectGeneration: async (id, slotIndex, generationIndex) => {
        const project = await storageService.getProject(id);
        if (!project) throw new Error("Project not found");

        const slot = project.imageSlots.find((s) => s.slotIndex === slotIndex);
        if (!slot) throw new Error("Image slot not found");

        if (generationIndex < 0 || generationIndex >= slot.generations.length) {
            throw new Error("Invalid generation index");
        }

        // Update selection
        slot.generations.forEach((g, idx) => {
            g.isSelected = idx === generationIndex;
        });
        slot.currentGenerationIndex = generationIndex;

        await storageService.updateProject(id, { imageSlots: project.imageSlots });

        return { imageSlot: slot };
    },

    regenerateContentBrief: async (id) => {
        const project = await storageService.getProject(id);
        if (!project) throw new Error("Project not found");

        logger.log("[API] Regenerating content brief for project:", id);

        let briefHistory = project.contentBriefHistory || [];
        if (project.contentBrief?.content) {
            briefHistory = [...briefHistory, project.contentBrief];
            if (briefHistory.length > 10) {
                briefHistory = briefHistory.slice(-10);
            }
        }

        const brief = await aiService.generateContentBrief(project.originalArticle);

        const contentBriefData = {
            _id: generateId(),
            content: brief.content,
            generatedAt: new Date().toISOString(),
            requestId: brief.requestId,
            wordCount: brief.wordCount,
            estimatedDuration: brief.estimatedDuration,
        };

        await storageService.updateProject(id, {
            contentBrief: contentBriefData,
            contentBriefHistory: briefHistory,
        });

        logger.log("[API] New content brief generated:", brief.wordCount, "words");
        return storageService.getProject(id);
    },

    getContentBriefHistory: async (id) => {
        const project = await storageService.getProject(id);
        if (!project) throw new Error("Project not found");

        const history = [];
        if (project.contentBrief?.content) {
            history.push({ ...project.contentBrief, isCurrent: true });
        }
        if (project.contentBriefHistory?.length) {
            history.push(
                ...project.contentBriefHistory.map((t) => ({ ...t, isCurrent: false }))
            );
        }

        history.sort((a, b) => new Date(b.generatedAt) - new Date(a.generatedAt));
        return history;
    },

    selectContentBrief: async (id, briefId) => {
        const project = await storageService.getProject(id);
        if (!project) throw new Error("Project not found");

        if (project.contentBrief?._id === briefId) {
            return project;
        }

        const historyIndex = project.contentBriefHistory?.findIndex(
            (t) => t._id === briefId
        );
        if (historyIndex === -1 || historyIndex === undefined) {
            throw new Error("Content brief not found in history");
        }

        const selectedBrief = project.contentBriefHistory[historyIndex];
        const currentBrief = project.contentBrief;
        const newHistory = [...project.contentBriefHistory];
        newHistory.splice(historyIndex, 1);
        if (currentBrief?.content) {
            newHistory.push(currentBrief);
        }

        await storageService.updateProject(id, {
            contentBrief: selectedBrief,
            contentBriefHistory: newHistory,
        });

        return storageService.getProject(id);
    },

    updateContentBrief: async (id, content) => {
        const project = await storageService.getProject(id);
        if (!project) throw new Error("Project not found");

        if (!project.contentBrief) {
            throw new Error("No content brief exists to update");
        }

        const updatedBrief = {
            ...project.contentBrief,
            content,
            wordCount: content.split(/\s+/).filter(Boolean).length,
        };

        await storageService.updateProject(id, { contentBrief: updatedBrief });
        logger.log("[API] Updated content brief for project:", id);
        return storageService.getProject(id);
    },

    updateImageSlot: async (id, slotIndex, updates) => {
        const project = await storageService.getProject(id);
        if (!project) throw new Error("Project not found");

        const slot = project.imageSlots.find((s) => s.slotIndex === slotIndex);
        if (!slot) throw new Error("Image slot not found");

        if (typeof updates.articleSegment === "string") {
            slot.articleSegment = updates.articleSegment;
        }
        if (typeof updates.basePrompt === "string") {
            slot.basePrompt = updates.basePrompt;
            // Rebuild full prompt
            const styleDef = styleDefinitions[project.imageConfig.style];
            let colorPalette = project.imageConfig.colorPalette;
            if (colorPalette?.type === "preset" && colorPalette.presetId) {
                const preset = colorPalettes[colorPalette.presetId];
                if (preset) {
                    colorPalette = {
                        ...colorPalette,
                        promptDescription: preset.promptDescription,
                    };
                }
            }
            slot.fullPrompt = aiService.buildFullPrompt(
                updates.basePrompt,
                styleDef,
                colorPalette
            );
        }

        await storageService.updateProject(id, { imageSlots: project.imageSlots });
        logger.log("[API] Updated image slot", slotIndex, "for project:", id);
        return { imageSlot: slot };
    },

    // ==========================================
    // Post Export API
    // ==========================================

    generatePostMeta: async (id) => {
        const project = await storageService.getProject(id);
        if (!project) throw new Error("Project not found");

        logger.log("[API] Generating post metadata for project:", id);

        // Generate metadata using AI (extracts title from article content)
        const metadata = await aiService.generatePostMetadata(project.originalArticle);

        // Generate embedding
        const embedding = await aiService.generateEmbedding(project.originalArticle);

        // Build slug from the extracted title
        const slug = generateSlug(metadata.title);

        // Calculate read time
        const readTime = calculateReadTime(project.originalArticle);

        // Generate illustrated article with AI-powered image placement
        logger.log("[API] Generating illustrated article...");
        const contentSlots =
            project.imageSlots?.filter((s) => !s.isHero && s.slotIndex > 0) || [];
        const contentSlotsWithImages = contentSlots.filter((slot) =>
            slot.generations?.some((g) => g.isSelected)
        );

        let illustratedArticle = project.originalArticle || "";
        if (contentSlotsWithImages.length > 0) {
            illustratedArticle = await aiService.generateIllustratedArticle(
                project.originalArticle || "",
                contentSlotsWithImages.map((slot) => ({
                    slotIndex: slot.slotIndex,
                    basePrompt: slot.basePrompt,
                    visualFocus: slot.visualFocus,
                }))
            );

            // Replace placeholder image paths with actual data URLs
            for (const slot of contentSlotsWithImages) {
                const selectedGen = slot.generations?.find((g) => g.isSelected);
                if (selectedGen?.imageUrl) {
                    illustratedArticle = illustratedArticle
                        .replace(
                            new RegExp(`\\(images/${slot.slotIndex}\\.png\\)`, "g"),
                            `(${selectedGen.imageUrl})`
                        )
                        .replace(
                            new RegExp(`\\(images/${slot.slotIndex}\\.jpg\\)`, "g"),
                            `(${selectedGen.imageUrl})`
                        );
                }
            }
        }

        // Save to project
        const postMeta = {
            title: metadata.title,
            slug: slug,
            description: metadata.description,
            keywords: metadata.keywords,
            category: metadata.category,
            date: new Date().toISOString().split("T")[0],
            author: "Alex Radulovic",
            readTime: readTime,
            embedding: embedding,
            generatedAt: new Date().toISOString(),
        };

        await storageService.updateProject(id, { postMeta, illustratedArticle });
        logger.log(
            "[API] Post metadata and illustrated article saved - Title:",
            metadata.title
        );

        return storageService.getProject(id);
    },

    updatePostMeta: async (id, updates) => {
        const project = await storageService.getProject(id);
        if (!project) throw new Error("Project not found");

        const postMeta = { ...project.postMeta };

        // Update fields if provided
        if (updates.title !== undefined) {
            postMeta.title = updates.title;
            // Update slug if title changes and no explicit slug provided
            if (updates.slug === undefined) {
                postMeta.slug = generateSlug(updates.title);
            }
        }
        if (updates.slug !== undefined) postMeta.slug = updates.slug;
        if (updates.description !== undefined) postMeta.description = updates.description;
        if (updates.keywords !== undefined) postMeta.keywords = updates.keywords;
        if (updates.category !== undefined) postMeta.category = updates.category;
        if (updates.date !== undefined) postMeta.date = updates.date;
        if (updates.author !== undefined) postMeta.author = updates.author;

        await storageService.updateProject(id, { postMeta });
        logger.log("[API] Post metadata updated");

        return storageService.getProject(id);
    },

    exportZip: async (id) => {
        const project = await storageService.getProject(id);
        if (!project) throw new Error("Project not found");

        if (!project.postMeta) {
            throw new Error("Post metadata not generated yet");
        }

        if (!project.illustratedArticle) {
            throw new Error(
                "Illustrated article not generated yet. Please regenerate metadata."
            );
        }

        logger.log("[API] Exporting project as ZIP:", id);

        // We need to use JSZip for browser-side ZIP creation
        const JSZip = (await import("jszip")).default;
        const zip = new JSZip();

        // Hero is now slot 0 in imageSlots
        const heroSlot = project.imageSlots?.find((s) => s.isHero || s.slotIndex === 0);
        const heroGen = heroSlot?.generations?.find((g) => g.isSelected);

        // Content images are slots 1+ (numbered 1.png, 2.png, etc. in images/ directory)
        const contentSlots =
            project.imageSlots?.filter((s) => !s.isHero && s.slotIndex > 0) || [];

        // Use slug as the root directory name
        const slug = project.postMeta.slug;

        // Build post.json content using saved illustrated article
        const postJson = {
            id: project.postMeta.slug,
            title: project.postMeta.title,
            slug: project.postMeta.slug,
            category: project.postMeta.category,
            industry: "General",
            keywords: project.postMeta.keywords,
            description: project.postMeta.description,
            content: project.illustratedArticle,
            image: `/posts/${project.postMeta.slug}/images/hero.png`,
            date: project.postMeta.date,
            readTime: project.postMeta.readTime,
            author: project.postMeta.author,
            embedding: project.postMeta.embedding || [],
        };

        // Add post.json to archive under slug directory
        zip.file(`${slug}/post.json`, JSON.stringify(postJson, null, 2));

        // Add hero image under slug directory
        if (heroGen?.imageUrl) {
            const heroBase64 = dataUrlToBase64(heroGen.imageUrl);
            if (heroBase64) {
                zip.file(`${slug}/images/hero.png`, heroBase64, { base64: true });
            }
        }

        // Add content images under slug directory
        for (const slot of contentSlots) {
            const selectedGen = slot.generations?.find((g) => g.isSelected);
            if (selectedGen?.imageUrl) {
                const imageBase64 = dataUrlToBase64(selectedGen.imageUrl);
                if (imageBase64) {
                    zip.file(`${slug}/images/${slot.slotIndex}.png`, imageBase64, {
                        base64: true,
                    });
                }
            }
        }

        // Generate ZIP blob
        const blob = await zip.generateAsync({ type: "blob" });

        // Generate filename from title
        const titleWords = project.postMeta.title
            .split(/\s+/)
            .slice(0, 4)
            .join("-")
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, "");
        const zipFilename = `${titleWords || "post"}.zip`;

        // Trigger download
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = zipFilename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        logger.log("[API] ZIP export complete:", zipFilename);
        return { filename: zipFilename };
    },
};

// Helper function to generate image for a slot
async function generateImageForSlot(project, slotIndex, styleBase64) {
    const slot = project.imageSlots.find((s) => s.slotIndex === slotIndex);
    if (!slot) throw new Error("Image slot not found");

    // Check if this is the hero slot
    const isHero = slot.isHero || slot.slotIndex === 0;
    logger.log("[API] Generating image for slot:", slotIndex, isHero ? "(hero)" : "");

    // Prepare reference images
    const referenceImages = [];

    // First, check for project-specific reference images
    if (project.imageConfig?.referenceImages?.length > 0) {
        for (const ref of project.imageConfig.referenceImages.slice(0, 3)) {
            const base64 = dataUrlToBase64(ref.imageUrl);
            if (base64) {
                referenceImages.push({ base64, mimeType: "image/png" });
            }
        }
    }

    // Fall back to style reference image
    if (referenceImages.length === 0 && styleBase64) {
        referenceImages.push({ base64: styleBase64, mimeType: "image/png" });
    }

    // Generate image - hero always uses 16:9 aspect ratio
    const aspectRatio = isHero ? "16:9" : project.imageConfig.aspectRatio;
    const images = await aiService.generateImage(slot.fullPrompt, {
        aspectRatio,
        resolution: project.imageConfig.resolution,
        imageModel: project.imageConfig.imageModel,
        referenceImages,
        numberOfImages: 1,
    });

    if (images.length === 0) {
        throw new Error("No image was generated");
    }

    // Store the generated image
    const generationIndex = slot.generations.length;
    const imageUrl = await storageService.storeImage(
        images[0].base64,
        project.id,
        slotIndex,
        generationIndex
    );

    // Create thumbnail
    const thumbnailUrl = await storageService.createThumbnail(images[0].base64);

    // Mark previous generations as not selected
    slot.generations.forEach((g) => (g.isSelected = false));

    // Add new generation
    slot.generations.push({
        imageUrl,
        thumbnailUrl,
        generatedAt: new Date().toISOString(),
        googleRequestId: null,
        isSelected: true,
        seed: images[0].seed || null,
    });

    slot.currentGenerationIndex = slot.generations.length - 1;

    await storageService.updateProject(project.id, { imageSlots: project.imageSlots });
    logger.log("[API] Image saved for slot:", slotIndex);

    return slot;
}

// Helper function to read file as text
async function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Failed to read file"));

        if (file.type === "application/pdf") {
            // For PDF, we'd need a library - for now, just read as text
            reader.readAsText(file);
        } else {
            reader.readAsText(file);
        }
    });
}

export const stylesApi = {
    list: async () => {
        return Object.entries(styleDefinitions).map(([name, def]) => ({
            name,
            ...def,
            previewImage: styleImages[name] || null,
        }));
    },

    get: async (name) => {
        const def = styleDefinitions[name];
        if (!def) throw new Error("Style not found");
        return {
            name,
            ...def,
            previewImage: styleImages[name] || null,
        };
    },

    uploadReference: async (styleName, file, description) => {
        logger.log("[API] Style reference upload not supported -- use per-project references");
        return null;
    },
};

export default { projectsApi, stylesApi };
