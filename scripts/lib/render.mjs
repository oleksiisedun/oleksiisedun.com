// Markdown → HTML rendering and the minimal page templates (visual design arrives in stage 2).

import MarkdownIt from 'markdown-it';
import { THREADS_BREAK } from './content.mjs';

/** Canonical origin of the deployed site (matches `src/CNAME`). */
export const SITE_URL = 'https://oleksiisedun.com';

const md = new MarkdownIt({ html: false, linkify: true, typographer: false });

/**
 * Renders Markdown to HTML. Raw HTML in the source is escaped; the Threads break marker is dropped.
 * @param {string} body
 * @returns {string} HTML fragment.
 */
export const renderMarkdown = (body) => md.render(body.replaceAll(THREADS_BREAK, ''));

/**
 * Escapes text for use in HTML content and double-quoted attributes.
 * @param {string} text
 * @returns {string} Escaped text.
 */
export const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/**
 * Wraps a page body in the shared HTML document with title and Open Graph tags.
 * @param {{ title: string, description?: string, path: string, type?: 'website'|'article', body: string }} page
 * @returns {string} Full HTML document.
 */
export const renderPage = ({ title, description = '', path, type = 'website', body }) => `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:type" content="${type}">
<meta property="og:url" content="${SITE_URL}${escapeHtml(path)}">
</head>
<body>
${body}
</body>
</html>
`;
