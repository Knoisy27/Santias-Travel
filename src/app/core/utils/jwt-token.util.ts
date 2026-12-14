export function stripBearerPrefix(token: string): string {
  let value = token.trim();
  while (value.toLowerCase().startsWith('bearer ')) {
    value = value.substring(7).trim();
  }
  return value;
}

export function isJwtExpired(token: string): boolean {
  try {
    const raw = stripBearerPrefix(token);
    const parts = raw.split('.');
    if (parts.length < 2) {
      return true;
    }

    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padding = (4 - (base64.length % 4)) % 4;
    const padded = base64.padEnd(base64.length + padding, '=');
    const payload = JSON.parse(atob(padded));

    if (typeof payload.exp !== 'number') {
      return true;
    }

    return payload.exp < Date.now() / 1000;
  } catch {
    return true;
  }
}
