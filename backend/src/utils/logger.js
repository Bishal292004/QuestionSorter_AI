const SENSITIVE_KEYS = ['apikey', 'api_key', 'authorization', 'password', 'secret', 'token', 'service_role'];

function redact(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(redact);

  const out = {};
  for (const [key, val] of Object.entries(obj)) {
    const lower = key.toLowerCase();
    if (SENSITIVE_KEYS.some((s) => lower.includes(s))) {
      out[key] = '[REDACTED]';
    } else if (typeof val === 'object' && val !== null) {
      out[key] = redact(val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

function writeLog(level, category, message, meta = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    category,
    message,
    ...redact(meta),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (category, message, meta) => writeLog('info', category, message, meta),
  warn: (category, message, meta) => writeLog('warn', category, message, meta),
  error: (category, message, meta) => writeLog('error', category, message, meta),
};
