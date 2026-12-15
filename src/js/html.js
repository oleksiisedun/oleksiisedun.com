/**
 * Escapes text for use in HTML content and double-quoted attributes.
 * Shared by the browser (terminal output) and the Node build.
 * @param {string} text
 * @returns {string} Escaped text.
 */
export const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
