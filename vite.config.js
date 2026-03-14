import path from "path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
    plugins: [react(), viteSingleFile()],
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
        },
    },
    build: {
        // Inline all assets
        assetsInlineLimit: 100000000,
        // Don't split chunks
        rollupOptions: {
            output: {
                manualChunks: undefined,
                inlineDynamicImports: true,
            },
        },
        // Increase size warning limit since we're bundling everything
        chunkSizeWarningLimit: 20000,
    },
    server: {
        port: 5173,
    },
    base: "/article_podcast_standalone/",
});
