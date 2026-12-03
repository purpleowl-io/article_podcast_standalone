// Image placement for the illustrated article.
//
// The AI only chooses WHERE each image goes (a paragraph number). The article
// text itself is never sent back through the model: image references are
// spliced into the original string, so the text cannot be reworded or cut off.

/**
 * Split an article into blocks separated by blank lines, keeping each block's
 * character offsets in the original string. Fenced code blocks stay whole.
 * @returns {Array<{ text: string, start: number, end: number }>}
 */
export function splitIntoBlocks(article) {
    const blocks = [];
    if (!article) return blocks;

    const lines = article.split("\n");
    let offset = 0;
    let blockStart = -1;
    let blockEnd = -1;
    let inFence = false;

    const closeBlock = () => {
        if (blockStart === -1) return;
        blocks.push({
            text: article.slice(blockStart, blockEnd),
            start: blockStart,
            end: blockEnd,
        });
        blockStart = -1;
    };

    for (const line of lines) {
        const lineStart = offset;
        const lineEnd = offset + line.length;
        offset = lineEnd + 1;

        const isFenceMarker = /^\s*(```|~~~)/.test(line);
        const isBlank = line.trim() === "";

        if (isBlank && !inFence) {
            closeBlock();
            continue;
        }

        if (blockStart === -1) blockStart = lineStart;
        // Exclude a trailing "\r" so insertions land before it
        blockEnd = line.endsWith("\r") ? lineEnd - 1 : lineEnd;

        if (isFenceMarker) inFence = !inFence;
    }

    closeBlock();
    return blocks;
}

function isHeading(block) {
    return /^\s*#{1,6}\s/.test(block.text);
}

/**
 * Spread `count` images evenly over `blockCount` blocks.
 * @returns {number[]} zero-based block indexes
 */
function evenPositions(count, blockCount) {
    const positions = [];
    for (let i = 0; i < count; i++) {
        const pos = Math.round(((i + 1) * blockCount) / (count + 1)) - 1;
        positions.push(Math.max(0, Math.min(pos, blockCount - 1)));
    }
    return positions;
}

/**
 * Move a position off headings (an image belongs after the text under a
 * heading, not between the heading and its text) and off blocks already taken.
 */
function resolvePosition(wanted, blocks, taken) {
    const usable = (i) => !taken.has(i) && !isHeading(blocks[i]);

    for (let i = wanted; i < blocks.length; i++) {
        if (usable(i)) return i;
    }
    for (let i = wanted - 1; i >= 0; i--) {
        if (usable(i)) return i;
    }
    // Every usable block is taken: share the wanted block
    return wanted;
}

/**
 * Build the numbered paragraph list shown to the AI.
 */
export function formatBlocksForPrompt(blocks) {
    return blocks.map((block, i) => `[${i + 1}] ${block.text}`).join("\n\n");
}

/**
 * Read the AI's answer into a map of slotIndex -> zero-based block index.
 * Anything unusable is dropped; the caller falls back to even spacing.
 */
export function normalizePlacements(raw, images, blockCount) {
    const list = Array.isArray(raw) ? raw : raw?.placements;
    const result = new Map();
    if (!Array.isArray(list)) return result;

    const validSlots = new Set(images.map((img) => Number(img.slotIndex)));

    for (const item of list) {
        const slot = Number(item?.image ?? item?.imageNumber ?? item?.slotIndex);
        const paragraph = Number(
            item?.afterParagraph ?? item?.paragraph ?? item?.after
        );
        if (!validSlots.has(slot) || result.has(slot)) continue;
        if (!Number.isInteger(paragraph) || paragraph < 1 || paragraph > blockCount) continue;
        result.set(slot, paragraph - 1);
    }

    return result;
}

/**
 * Insert image references into the original article.
 * @param {string} article - Original article text (returned unchanged apart from insertions)
 * @param {Array} images - Array of { slotIndex }
 * @param {Map<number, number>} [placements] - slotIndex -> zero-based block index
 * @returns {string}
 */
export function insertImages(article, images, placements = new Map()) {
    const text = article || "";
    if (!images || images.length === 0) return text;

    const imageRef = (slotIndex) => `![Image ${slotIndex}](images/${slotIndex}.png)`;
    const blocks = splitIntoBlocks(text);

    if (blocks.length === 0) {
        return images.map((img) => imageRef(img.slotIndex)).join("\n\n");
    }

    const ordered = [...images].sort((a, b) => a.slotIndex - b.slotIndex);
    const fallback = evenPositions(ordered.length, blocks.length);

    // Images the AI placed go first so they keep the spot it chose
    const wanted = ordered.map((img, i) => ({
        slotIndex: img.slotIndex,
        position: placements.has(Number(img.slotIndex))
            ? placements.get(Number(img.slotIndex))
            : fallback[i],
        chosen: placements.has(Number(img.slotIndex)),
    }));
    wanted.sort((a, b) => Number(b.chosen) - Number(a.chosen) || a.position - b.position);

    const taken = new Set();
    const byBlock = new Map();
    for (const item of wanted) {
        const position = resolvePosition(item.position, blocks, taken);
        taken.add(position);
        if (!byBlock.has(position)) byBlock.set(position, []);
        byBlock.get(position).push(item.slotIndex);
    }

    // Match the article's own line endings
    const newline = text.includes("\r\n") ? "\r\n" : "\n";

    // Splice from the end so earlier offsets stay valid
    let result = text;
    const positions = [...byBlock.keys()].sort((a, b) => b - a);
    for (const position of positions) {
        const refs = byBlock
            .get(position)
            .sort((a, b) => a - b)
            .map((slotIndex) => `${newline}${newline}${imageRef(slotIndex)}`)
            .join("");
        const at = blocks[position].end;
        result = result.slice(0, at) + refs + result.slice(at);
    }

    return result;
}
