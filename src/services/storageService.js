// Client-side storage service using IndexedDB and localStorage
import { getDB, generateId } from "./db.js";
import logger from "../lib/logger.js";

const SETTINGS_KEY = "article-image-settings";

// ============================================================================
// Settings (localStorage)
// ============================================================================

/**
 * Get all settings from localStorage
 */
export function getSettings() {
    try {
        const stored = localStorage.getItem(SETTINGS_KEY);
        logger.log("[Storage] Reading settings, raw:", stored);
        if (stored) {
            const parsed = JSON.parse(stored);
            logger.log(
                "[Storage] Parsed settings, geminiApiKey exists:",
                !!parsed.geminiApiKey
            );
            return parsed;
        }
    } catch (error) {
        logger.error("[Storage] Failed to read settings:", error);
    }
    logger.log("[Storage] No stored settings found, returning defaults");
    return {
        openaiApiKey: "",
        geminiApiKey: "",
    };
}

/**
 * Save settings to localStorage
 */
export function saveSettings(settings) {
    try {
        logger.log(
            "[Storage] Saving settings, geminiApiKey exists:",
            !!settings.geminiApiKey
        );
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        // Verify it was saved
        const verify = localStorage.getItem(SETTINGS_KEY);
        logger.log("[Storage] Settings saved and verified:", !!verify);
    } catch (error) {
        logger.error("[Storage] Failed to save settings:", error);
        throw error;
    }
}

/**
 * Get a specific setting
 */
export function getSetting(key) {
    const settings = getSettings();
    return settings[key];
}

/**
 * Update a specific setting
 */
export function updateSetting(key, value) {
    const settings = getSettings();
    settings[key] = value;
    saveSettings(settings);
}

// ============================================================================
// Projects (IndexedDB)
// ============================================================================

/**
 * Create a new project
 */
export async function createProject(data) {
    const db = await getDB();
    const id = generateId();
    const now = new Date().toISOString();

    const project = {
        id,
        name: data.name || "Untitled Project",
        originalArticle: data.originalArticle || data.article || "",
        contentBrief: null,
        contentBriefHistory: [],
        imageConfig: {
            style: "cartoon",
            aspectRatio: "16:9",
            resolution: "high",
            imageCount: 8,
            colorPalette: null,
            referenceImages: [],
        },
        imageSlots: [],
        status: "draft",
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
    };

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["projects"], "readwrite");
        const store = transaction.objectStore("projects");
        const request = store.add(project);

        request.onsuccess = () => {
            logger.log("[Storage] Project created:", id);
            resolve(project);
        };

        request.onerror = () => {
            logger.error("[Storage] Failed to create project:", request.error);
            reject(request.error);
        };
    });
}

/**
 * Migrate old project data (transcript -> contentBrief)
 */
function migrateProject(project) {
    if (!project) return project;
    let changed = false;
    if ('transcript' in project && !('contentBrief' in project)) {
        project.contentBrief = project.transcript;
        delete project.transcript;
        changed = true;
    }
    if ('transcriptHistory' in project && !('contentBriefHistory' in project)) {
        project.contentBriefHistory = project.transcriptHistory;
        delete project.transcriptHistory;
        changed = true;
    }
    if (project.imageSlots) {
        for (const slot of project.imageSlots) {
            if ('transcriptSegment' in slot && !('articleSegment' in slot)) {
                slot.articleSegment = slot.transcriptSegment;
                delete slot.transcriptSegment;
                changed = true;
            }
        }
    }
    if (changed) {
        project._needsMigration = true;
    }
    return project;
}

/**
 * Get a project by ID
 */
export async function getProject(id) {
    const db = await getDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["projects"], "readonly");
        const store = transaction.objectStore("projects");
        const request = store.get(id);

        request.onsuccess = async () => {
            const project = migrateProject(request.result || null);
            if (project?._needsMigration) {
                delete project._needsMigration;
                await updateProject(id, project);
            }
            resolve(project);
        };

        request.onerror = () => {
            logger.error("[Storage] Failed to get project:", request.error);
            reject(request.error);
        };
    });
}

/**
 * List all projects (sorted by createdAt descending)
 */
export async function listProjects() {
    const db = await getDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["projects"], "readonly");
        const store = transaction.objectStore("projects");
        const request = store.getAll();

        request.onsuccess = () => {
            const projects = request.result || [];
            // Sort by createdAt descending
            projects.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            resolve(projects);
        };

        request.onerror = () => {
            logger.error("[Storage] Failed to list projects:", request.error);
            reject(request.error);
        };
    });
}

/**
 * Update a project
 */
export async function updateProject(id, updates) {
    const db = await getDB();
    const project = await getProject(id);

    if (!project) {
        throw new Error("Project not found");
    }

    const updatedProject = {
        ...project,
        ...updates,
        updatedAt: new Date().toISOString(),
    };

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["projects"], "readwrite");
        const store = transaction.objectStore("projects");
        const request = store.put(updatedProject);

        request.onsuccess = () => {
            logger.log("[Storage] Project updated:", id);
            resolve(updatedProject);
        };

        request.onerror = () => {
            logger.error("[Storage] Failed to update project:", request.error);
            reject(request.error);
        };
    });
}

/**
 * Delete a project and its associated images
 */
export async function deleteProject(id) {
    const db = await getDB();

    // First delete all images for this project
    await deleteProjectImages(id);

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["projects"], "readwrite");
        const store = transaction.objectStore("projects");
        const request = store.delete(id);

        request.onsuccess = () => {
            logger.log("[Storage] Project deleted:", id);
            resolve({ message: "Project deleted" });
        };

        request.onerror = () => {
            logger.error("[Storage] Failed to delete project:", request.error);
            reject(request.error);
        };
    });
}

// ============================================================================
// Images (IndexedDB)
// ============================================================================

/**
 * Store a generated image
 */
export async function storeImage(base64Data, projectId, slotIndex, generationIndex) {
    const db = await getDB();
    const id = `${projectId}_${slotIndex}_${generationIndex}_${Date.now()}`;

    const image = {
        id,
        projectId,
        slotIndex,
        generationIndex,
        base64: base64Data,
        mimeType: "image/png",
        createdAt: new Date().toISOString(),
    };

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["images"], "readwrite");
        const store = transaction.objectStore("images");
        const request = store.add(image);

        request.onsuccess = () => {
            logger.log("[Storage] Image stored:", id);
            // Return a data URL for display
            resolve(`data:image/png;base64,${base64Data}`);
        };

        request.onerror = () => {
            logger.error("[Storage] Failed to store image:", request.error);
            reject(request.error);
        };
    });
}

/**
 * Get an image by ID
 */
export async function getImage(id) {
    const db = await getDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["images"], "readonly");
        const store = transaction.objectStore("images");
        const request = store.get(id);

        request.onsuccess = () => {
            resolve(request.result || null);
        };

        request.onerror = () => {
            logger.error("[Storage] Failed to get image:", request.error);
            reject(request.error);
        };
    });
}

/**
 * Get all images for a project
 */
export async function getProjectImages(projectId) {
    const db = await getDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["images"], "readonly");
        const store = transaction.objectStore("images");
        const index = store.index("projectId");
        const request = index.getAll(projectId);

        request.onsuccess = () => {
            resolve(request.result || []);
        };

        request.onerror = () => {
            logger.error("[Storage] Failed to get project images:", request.error);
            reject(request.error);
        };
    });
}

/**
 * Delete all images for a project
 */
export async function deleteProjectImages(projectId) {
    const db = await getDB();
    const images = await getProjectImages(projectId);

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["images"], "readwrite");
        const store = transaction.objectStore("images");

        let deleted = 0;
        for (const image of images) {
            const request = store.delete(image.id);
            request.onsuccess = () => {
                deleted++;
                if (deleted === images.length) {
                    logger.log(
                        "[Storage] Deleted",
                        deleted,
                        "images for project:",
                        projectId
                    );
                    resolve();
                }
            };
        }

        if (images.length === 0) {
            resolve();
        }

        transaction.onerror = () => {
            reject(transaction.error);
        };
    });
}

/**
 * Create a thumbnail from base64 image data
 * Returns a smaller base64 data URL
 */
export async function createThumbnail(base64Data, maxWidth = 200, maxHeight = 200) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement("canvas");
            let width = img.width;
            let height = img.height;

            // Calculate new dimensions maintaining aspect ratio
            if (width > height) {
                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }
            } else {
                if (height > maxHeight) {
                    width = Math.round((width * maxHeight) / height);
                    height = maxHeight;
                }
            }

            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, width, height);

            // Return as data URL
            resolve(canvas.toDataURL("image/png", 0.8));
        };

        img.onerror = () => {
            // Return original if thumbnail creation fails
            resolve(`data:image/png;base64,${base64Data}`);
        };

        img.src = `data:image/png;base64,${base64Data}`;
    });
}

/**
 * Delete a specific image
 */
export async function deleteImage(imageId) {
    const db = await getDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["images"], "readwrite");
        const store = transaction.objectStore("images");
        const request = store.delete(imageId);

        request.onsuccess = () => {
            logger.log("[Storage] Image deleted:", imageId);
            resolve();
        };

        request.onerror = () => {
            logger.error("[Storage] Failed to delete image:", request.error);
            reject(request.error);
        };
    });
}
