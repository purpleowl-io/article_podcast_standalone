// IndexedDB database setup for client-side storage
import logger from "../lib/logger.js";

const DB_NAME = 'article-image-db';
const DB_VERSION = 1;

let dbInstance = null;

/**
 * Initialize and get the IndexedDB database instance
 */
export async function getDB() {
    if (dbInstance) {
        return dbInstance;
    }

    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => {
            logger.error('[DB] Failed to open database:', request.error);
            reject(request.error);
        };

        request.onsuccess = () => {
            dbInstance = request.result;
            logger.log('[DB] Database opened successfully');
            resolve(dbInstance);
        };

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            logger.log('[DB] Upgrading database schema...');

            // Projects store - stores full project data
            if (!db.objectStoreNames.contains('projects')) {
                const projectStore = db.createObjectStore('projects', { keyPath: 'id' });
                projectStore.createIndex('name', 'name', { unique: false });
                projectStore.createIndex('createdAt', 'createdAt', { unique: false });
                projectStore.createIndex('updatedAt', 'updatedAt', { unique: false });
                logger.log('[DB] Created projects store');
            }

            // Images store - stores generated images as base64 blobs
            // Separate from projects to avoid IndexedDB size limits per record
            if (!db.objectStoreNames.contains('images')) {
                const imageStore = db.createObjectStore('images', { keyPath: 'id' });
                imageStore.createIndex('projectId', 'projectId', { unique: false });
                imageStore.createIndex('slotIndex', 'slotIndex', { unique: false });
                logger.log('[DB] Created images store');
            }
        };
    });
}

export function generateId() {
    const timestamp = Date.now().toString(16);
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const randomPart = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return timestamp + randomPart;
}

/**
 * Close the database connection
 */
export function closeDB() {
    if (dbInstance) {
        dbInstance.close();
        dbInstance = null;
        logger.log('[DB] Database closed');
    }
}

