export const DEFAULT_LOCAL_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
] as const;

export function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

export function parseAllowedOrigins(raw?: string): string[] {
  if (!raw || !raw.trim()) {
    return [...DEFAULT_LOCAL_ORIGINS];
  }

  const parsed = raw
    .split(',')
    .map(normalizeOrigin)
    .filter((entry) => entry.length > 0);

  return parsed.length > 0 ? parsed : [...DEFAULT_LOCAL_ORIGINS];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesOriginPattern(origin: string, pattern: string): boolean {
  if (pattern === '*') {
    return true;
  }

  if (pattern === origin) {
    return true;
  }

  if (pattern.includes('*')) {
    const regexStr = `^${pattern
      .split('*')
      .map(escapeRegExp)
      .join('[a-zA-Z0-9-]+(?:\\.[a-zA-Z0-9-]+)*')}$`;
    return new RegExp(regexStr, 'i').test(origin);
  }

  return false;
}

export function isOriginAllowed(
  requestOrigin: string | undefined,
  allowedOrigins: readonly string[],
): boolean {
  // Allow requests without an Origin header (health checks, server-to-server, curl)
  if (!requestOrigin) {
    return true;
  }

  const normalized = normalizeOrigin(requestOrigin);
  return allowedOrigins.some((pattern) =>
    matchesOriginPattern(normalized, normalizeOrigin(pattern)),
  );
}
