// Minimal Threads Graph API client: containers, publishing, permalinks and token refresh.
// `fetch` and `sleep` are injectable so the flow is testable without network or waiting.
// Reference: https://developers.facebook.com/docs/threads/posts

const BASE_URL = 'https://graph.threads.com';
const API_VERSION = 'v1.0';
const STATUS_POLL_INTERVAL_MS = 5000;
const STATUS_MAX_POLLS = 24;

/**
 * Pauses for the given time.
 * @param {number} ms
 * @returns {Promise<void>}
 */
export const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @typedef {object} ThreadsClient
 * @property {(options: { text: string, imageUrl?: string, replyToId?: string }) => Promise<string>} createContainer
 * @property {(containerId: string) => Promise<void>} waitUntilReady
 * @property {(containerId: string) => Promise<string>} publish
 * @property {(mediaId: string) => Promise<string|null>} permalink
 */

/**
 * Creates a client bound to one user's access token.
 * @param {{ token: string, userId: string, fetch?: typeof fetch, sleep?: (ms: number) => Promise<void> }} options
 * @returns {ThreadsClient} The client.
 */
export const createThreadsClient = ({ token, userId, fetch: fetchImpl = globalThis.fetch, sleep = defaultSleep }) => {
  /**
   * Calls the API and returns the parsed JSON, throwing a token-free error on failure.
   * @param {'GET'|'POST'} method
   * @param {string} path - Path after the version prefix.
   * @param {Record<string, string>} [params]
   * @returns {Promise<Record<string, any>>} The JSON response.
   */
  const call = async (method, path, params = {}) => {
    const body = new URLSearchParams({ ...params, access_token: token });
    const url = `${BASE_URL}/${API_VERSION}/${path}`;
    const response = await fetchImpl(method === 'GET' ? `${url}?${body}` : url, {
      method,
      ...(method === 'POST' ? { body } : {}),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) {
      const message = String(data.error?.message ?? `HTTP ${response.status}`).replaceAll(token, '***');
      throw new Error(`Threads API ${method} ${path}: ${message}`);
    }
    return data;
  };

  return {
    async createContainer({ text, imageUrl, replyToId }) {
      /** @type {Record<string, string>} */
      const params = imageUrl ? { media_type: 'IMAGE', image_url: imageUrl } : { media_type: 'TEXT' };
      if (text) params.text = text;
      if (replyToId) params.reply_to_id = replyToId;
      return (await call('POST', `${userId}/threads`, params)).id;
    },

    async waitUntilReady(containerId) {
      for (let attempt = 0; attempt < STATUS_MAX_POLLS; attempt++) {
        const { status, error_message: reason } = await call('GET', containerId, { fields: 'status,error_message' });
        if (status === 'FINISHED') return;
        if (status === 'ERROR' || status === 'EXPIRED') {
          throw new Error(`Threads container ${containerId} is ${status}${reason ? `: ${reason}` : ''}`);
        }
        await sleep(STATUS_POLL_INTERVAL_MS);
      }
      throw new Error(`Threads container ${containerId} was not ready in time`);
    },

    async publish(containerId) {
      return (await call('POST', `${userId}/threads_publish`, { creation_id: containerId })).id;
    },

    async permalink(mediaId) {
      return (await call('GET', mediaId, { fields: 'permalink' })).permalink ?? null;
    },
  };
};

/**
 * Exchanges a long-lived token for a fresh one (valid for another 60 days).
 * @param {string} token - A still-valid long-lived token at least 24 hours old.
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<{ token: string, expiresIn: number }>} The new token and its lifetime in seconds.
 */
export const refreshToken = async (token, fetchImpl = globalThis.fetch) => {
  const query = new URLSearchParams({ grant_type: 'th_refresh_token', access_token: token });
  const response = await fetchImpl(`${BASE_URL}/refresh_access_token?${query}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    const message = String(data.error?.message ?? `HTTP ${response.status}`).replaceAll(token, '***');
    throw new Error(`Threads token refresh failed: ${message}`);
  }
  return { token: data.access_token, expiresIn: Number(data.expires_in) };
};
