#!/usr/bin/env node
// Refreshes the long-lived Threads token and prints ONLY the new token to stdout, so the workflow can pipe it
// into `gh secret set`. Diagnostics go to stderr.
//
// Usage: THREADS_ACCESS_TOKEN=… node scripts/threads-refresh-token.mjs | gh secret set THREADS_ACCESS_TOKEN

import { refreshToken } from './lib/threads-api.mjs';

const token = process.env.THREADS_ACCESS_TOKEN;
if (!token) {
  console.error('THREADS_ACCESS_TOKEN must be set');
  process.exit(1);
}

try {
  const { token: fresh, expiresIn } = await refreshToken(token);
  console.error(`Token refreshed, valid for ${Math.round(expiresIn / 86400)} days`);
  process.stdout.write(fresh);
} catch (error) {
  console.error(/** @type {Error} */ (error).message);
  process.exit(1);
}
