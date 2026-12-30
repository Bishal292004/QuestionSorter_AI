function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withRetry(fn, { maxRetries = 3, baseDelayMs = 1200, onRetry } = {}) {
  let attempt = 0;
  while (true) {
    try {
      return await fn(attempt);
    } catch (err) {
      attempt += 1;
      const isRetryable =
        err.retryable === true ||
        err.statusCode === 429 ||
        err.statusCode === 503 ||
        err.code === 'ECONNRESET' ||
        err.code === 'ETIMEDOUT';

      if (!isRetryable || attempt > maxRetries) {
        throw err;
      }

      const backoff = err.retryAfterMs || baseDelayMs * Math.pow(2, attempt - 1);
      const jitter = Math.floor(Math.random() * 400);
      const delay = Math.min(backoff + jitter, 30000);

      if (onRetry) {
        await onRetry({ attempt, delay, error: err });
      }
      await sleep(delay);
    }
  }
}
