export const CACHE_REFRESH_MS = 7 * 24 * 60 * 60 * 1000;
const FAILED_RETRY_MS = 60 * 60 * 1000;

export function nextRefreshAt(lastSuccess, lastAttempt) {
  const weekly = lastSuccess > 0 ? lastSuccess + CACHE_REFRESH_MS : 0;
  return Math.max(weekly, lastAttempt > 0 ? lastAttempt + FAILED_RETRY_MS : 0);
}
