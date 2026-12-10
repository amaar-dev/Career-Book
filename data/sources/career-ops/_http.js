// Compatibility helpers for the ported source modules. Requests use the app's
// transport and its lifetime limits. Leave User-Agent to the operating system.
export const BROWSER_LIKE_USER_AGENT = 'CareerBook/0.2';
export const MACOS_BROWSER_LIKE_USER_AGENT = BROWSER_LIKE_USER_AGENT;

export function sleep(ms, ctx) {
  if (ctx?.sleep) return ctx.sleep(ms);
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function parseRetryAfterMs(value) {
  if (!value) return null;
  const number = Number(value);
  if (Number.isFinite(number) && number >= 0) return number * 1000;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : null;
}

export function isRefusedRedirectError(error) {
  return error?.code === 'REDIRECT' || error?.cause?.message === 'unexpected redirect'
    || [301, 302, 303, 307, 308].includes(error?.status);
}

export function isRetryableError(error) {
  if (error?.name === 'AbortError' || isRefusedRedirectError(error)) return false;
  return error?.status === undefined || error.status === 408 || error.status === 429 || error.status >= 500;
}

async function retry(operation, ctx, { retries = 2, baseDelayMs = 500, maxDelayMs = 8000 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (error && typeof error === 'object') error.attempts = attempt + 1;
      if (attempt >= retries || ctx?.signal?.aborted || !isRetryableError(error)) throw error;
      const retryAfter = error?.retryAfterMs ?? parseRetryAfterMs(error?.retryAfter);
      const jitter = Math.min(250, maxDelayMs);
      const backoff = Math.min(baseDelayMs * 2 ** attempt, maxDelayMs - jitter) + Math.random() * jitter;
      const delay = retryAfter == null ? backoff : Math.min(maxDelayMs * 4, retryAfter);
      await sleep(delay, ctx);
    }
  }
}

export const fetchJsonWithRetry = (ctx, url, opts, policy) => retry(() => ctx.fetchJson(url, opts), ctx, policy);
export const fetchTextWithRetry = (ctx, url, opts, policy) => retry(() => ctx.fetchText(url, opts), ctx, policy);
export const fetchResponseWithRetry = (ctx, url, opts, policy) => retry(() => ctx.fetchResponse(url, opts), ctx, policy);
