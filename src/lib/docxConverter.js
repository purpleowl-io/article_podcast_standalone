// Markdown to DOCX converter utility
import logger from "./logger.js";
import {
    Document,
    Packer,
    Paragraph,
    TextRun,
    ImageRun,
    AlignmentType,
    BorderStyle,
    convertInchesToTwip,
} from 'docx';
import { saveAs } from 'file-saver';

/**
 * Convert markdown to a DOCX file and trigger download
 */
export async function downloadAsDocx(markdown, filename = 'document.docx') {
    const children = await parseMarkdown(markdown);

    const doc = new Document({
        styles: {
            default: {
                document: {
                    run: {
                        font: 'Calibri',
                        size: 24, // 12pt
                    },
                    paragraph: {
                        spacing: { after: 160 },
                    },
                },
            },
        },
        sections: [
            {
                properties: {
                    page: {
                        margin: {
                            top: convertInchesToTwip(1),
                            right: convertInchesToTwip(1),
                            bottom: convertInchesToTwip(1),
                            left: convertInchesToTwip(1),
                        },
                    },
                },
                children: children,
            },
        ],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, filename);
}

async function parseMarkdown(md) {
    const lines = md.split('\n');
    const elements = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];

        // Skip empty lines
        if (line.trim() === '') {
            i++;
            continue;
        }

        // Horizontal rule ---
        if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
            elements.push(
                new Paragraph({
                    border: {
                        bottom: { color: 'CCCCCC', space: 1, style: BorderStyle.SINGLE, size: 6 },
                    },
                    spacing: { before: 200, after: 200 },
                })
            );
            i++;
            continue;
        }

        // Headers
        const headerMatch = line.match(/^(#{1,6})\s+(.+)$/);
        if (headerMatch) {
            const level = headerMatch[1].length;
            const text = headerMatch[2];
            elements.push(createHeading(text, level));
            i++;
            continue;
        }

        // Images: ![alt](src)
        const imageMatch = line.match(/^!\[([^\]]*)\]\(([^)]+)\)/);
        if (imageMatch) {
            const [, alt, src] = imageMatch;
            try {
                const imgParagraph = await createImageParagraph(src, alt);
                if (imgParagraph) {
                    elements.push(imgParagraph);
                    // Add caption
                    if (alt) {
                        elements.push(
                            new Paragraph({
                                children: [new TextRun({ text: alt, italics: true, size: 20 })],
                                alignment: AlignmentType.CENTER,
                                spacing: { after: 200 },
                            })
                        );
                    }
                }
            } catch (e) {
                logger.warn('Image failed:', e);
                elements.push(
                    new Paragraph({
                        children: [
                            new TextRun({
                                text: `[Image: ${alt || 'failed to load'}]`,
                                italics: true,
                                color: '888888',
                            }),
                        ],
                        alignment: AlignmentType.CENTER,
                    })
                );
            }
            i++;
            continue;
        }

        // Blockquote
        if (line.startsWith('>')) {
            const quoteLines = [];
            while (i < lines.length && lines[i].startsWith('>')) {
                quoteLines.push(lines[i].replace(/^>\s?/, ''));
                i++;
            }
            elements.push(createBlockquote(quoteLines.join(' ')));
            continue;
        }

        // Unordered list
        if (/^[\*\-\+]\s+/.test(line)) {
            while (i < lines.length && /^[\*\-\+]\s+/.test(lines[i])) {
                const itemText = lines[i].replace(/^[\*\-\+]\s+/, '');
                elements.push(
                    new Paragraph({
                        children: [new TextRun({ text: '•  ' }), ...parseInlineFormatting(itemText)],
                        indent: { left: convertInchesToTwip(0.25) },
                        spacing: { after: 80 },
                    })
                );
                i++;
            }
            continue;
        }

        // Ordered list
        if (/^\d+\.\s+/.test(line)) {
            let num = 1;
            while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
                const itemText = lines[i].replace(/^\d+\.\s+/, '');
                elements.push(
                    new Paragraph({
                        children: [
                            new TextRun({ text: `${num}.  ` }),
                            ...parseInlineFormatting(itemText),
                        ],
                        indent: { left: convertInchesToTwip(0.25) },
                        spacing: { after: 80 },
                    })
                );
                num++;
                i++;
            }
            continue;
        }

        // Code block
        if (line.startsWith('```')) {
            const codeLines = [];
            i++; // skip opening ```
            while (i < lines.length && !lines[i].startsWith('```')) {
                codeLines.push(lines[i]);
                i++;
            }
            i++; // skip closing ```
            elements.push(createCodeBlock(codeLines.join('\n')));
            continue;
        }

        // Regular paragraph
        const paragraphLines = [];
        while (
            i < lines.length &&
            lines[i].trim() !== '' &&
            !lines[i].startsWith('#') &&
            !lines[i].startsWith('>') &&
            !lines[i].startsWith('```') &&
            !/^[\*\-\+]\s+/.test(lines[i]) &&
            !/^\d+\.\s+/.test(lines[i]) &&
            !/^!\[/.test(lines[i]) &&
            !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
        ) {
            paragraphLines.push(lines[i]);
            i++;
        }

        if (paragraphLines.length > 0) {
            const text = paragraphLines.join(' ');
            elements.push(
                new Paragraph({
                    children: parseInlineFormatting(text),
                    spacing: { after: 200 },
                })
            );
        }
    }

    return elements;
}

function createHeading(text, level) {
    const sizes = { 1: 36, 2: 32, 3: 28, 4: 26, 5: 24, 6: 22 };

    return new Paragraph({
        children: [
            new TextRun({
                text: text,
                bold: true,
                size: sizes[level] || 24,
                color: '2E74B5',
            }),
        ],
        spacing: { before: 300, after: 150 },
    });
}

function createBlockquote(text) {
    return new Paragraph({
        children: [new TextRun({ text: text, italics: true, color: '555555' })],
        indent: { left: convertInchesToTwip(0.4) },
        border: {
            left: { color: '999999', space: 10, style: BorderStyle.SINGLE, size: 18 },
        },
        spacing: { before: 200, after: 200 },
    });
}

function createCodeBlock(code) {
    const runs = [];
    const codeLines = code.split('\n');
    codeLines.forEach((line, idx) => {
        runs.push(
            new TextRun({
                text: line,
                font: 'Consolas',
                size: 20,
            })
        );
        if (idx < codeLines.length - 1) {
            runs.push(new TextRun({ break: 1 }));
        }
    });

    return new Paragraph({
        children: runs,
        shading: { fill: 'F4F4F4' },
        spacing: { before: 200, after: 200 },
    });
}

async function createImageParagraph(src, alt) {
    let imageData;

    if (src.startsWith('data:image')) {
        // Base64 image - extract just the base64 part
        const base64Match = src.match(/^data:image\/(\w+);base64,(.+)$/);
        if (!base64Match) {
            throw new Error('Invalid base64 image format');
        }
        const base64 = base64Match[2];
        imageData = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    } else {
        // URL - try to fetch
        const response = await fetch(src);
        if (!response.ok) throw new Error(`Failed to fetch image: ${response.status}`);
        const blob = await response.blob();
        imageData = new Uint8Array(await blob.arrayBuffer());
    }

    return new Paragraph({
        children: [
            new ImageRun({
                type: 'png',
                data: imageData,
                transformation: {
                    width: 450,
                    height: 280,
                },
            }),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { before: 200, after: 100 },
    });
}

// Parse inline formatting: **bold**, *italic*, `code`
function parseInlineFormatting(text) {
    const runs = [];
    const replacements = [];
    let processed = text;

    // Handle bold **text** and __text__
    processed = processed.replace(/\*\*(.+?)\*\*/g, (match, content) => {
        const ph = `{{BOLD_${replacements.length}}}`;
        replacements.push({ type: 'bold', text: content });
        return ph;
    });
    processed = processed.replace(/__(.+?)__/g, (match, content) => {
        const ph = `{{BOLD_${replacements.length}}}`;
        replacements.push({ type: 'bold', text: content });
        return ph;
    });

    // Handle italic *text* and _text_
    processed = processed.replace(/\*([^*]+?)\*/g, (match, content) => {
        const ph = `{{ITALIC_${replacements.length}}}`;
        replacements.push({ type: 'italic', text: content });
        return ph;
    });
    processed = processed.replace(/_([^_]+?)_/g, (match, content) => {
        const ph = `{{ITALIC_${replacements.length}}}`;
        replacements.push({ type: 'italic', text: content });
        return ph;
    });

    // Handle inline code `text`
    processed = processed.replace(/`([^`]+?)`/g, (match, content) => {
        const ph = `{{CODE_${replacements.length}}}`;
        replacements.push({ type: 'code', text: content });
        return ph;
    });

    // Handle links [text](url) - just show as underlined text
    processed = processed.replace(/\[([^\]]+)\]\([^)]+\)/g, (match, linkText) => {
        const ph = `{{LINK_${replacements.length}}}`;
        replacements.push({ type: 'link', text: linkText });
        return ph;
    });

    // Split by placeholders and build runs
    const parts = processed.split(/(\{\{(?:BOLD|ITALIC|CODE|LINK)_\d+\}\})/);

    for (const part of parts) {
        if (!part) continue;

        const match = part.match(/\{\{(\w+)_(\d+)\}\}/);
        if (match) {
            const rep = replacements[parseInt(match[2])];
            switch (rep.type) {
                case 'bold':
                    runs.push(new TextRun({ text: rep.text, bold: true }));
                    break;
                case 'italic':
                    runs.push(new TextRun({ text: rep.text, italics: true }));
                    break;
                case 'code':
                    runs.push(
                        new TextRun({
                            text: rep.text,
                            font: 'Consolas',
                            size: 20,
                            shading: { fill: 'F0F0F0' },
                        })
                    );
                    break;
                case 'link':
                    runs.push(new TextRun({ text: rep.text, color: '0066CC', underline: {} }));
                    break;
            }
        } else {
            runs.push(new TextRun({ text: part }));
        }
    }

    return runs.length > 0 ? runs : [new TextRun({ text: text })];
}

