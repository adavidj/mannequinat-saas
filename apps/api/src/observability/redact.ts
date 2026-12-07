const SENSITIVE_KEY = /(password|secret|token|authorization|cookie|key|signature|iban|card|email|phone|birth|measurement|height|weight|bust|waist|hips)/i;

/**
 * Les logs ne doivent jamais contenir de secret, de jeton, de donnée de santé
 * ou de coordonnée personnelle. Ce filtre est appliqué récursivement sur les
 * métadonnées passées au journal structuré et à Sentry.
 */
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) {
    return '[tronqué]';
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => redact(item, depth + 1));
  }
  if (typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      result[key] = SENSITIVE_KEY.test(key) ? '[masqué]' : redact(item, depth + 1);
    }
    return result;
  }
  return value;
}
