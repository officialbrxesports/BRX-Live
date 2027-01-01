const REQUIRED_VARIABLES = [
  'WEB_ORIGIN',
  'SUPABASE_URL',
  'SUPABASE_SECRET_KEY',
  'LIVEKIT_URL',
  'LIVEKIT_API_KEY',
  'LIVEKIT_API_SECRET',
] as const;

function requiredValue(values: Record<string, unknown>, name: string) {
  const value = values[name];
  return typeof value === 'string' ? value.trim() : '';
}

function absoluteUrl(value: string, name: string, protocols: string[]) {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid absolute URL.`);
  }
  if (!protocols.includes(parsed.protocol) || parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new Error(`${name} must be an origin URL using ${protocols.join(' or ')}.`);
  }
  return parsed.origin;
}

export function validateApiEnvironment(values: Record<string, unknown>) {
  const missing = REQUIRED_VARIABLES.filter((name) => !requiredValue(values, name));
  if (missing.length > 0) {
    throw new Error(`Missing required API environment variables: ${missing.join(', ')}.`);
  }

  const portValue = requiredValue(values, 'PORT') || '4000';
  const port = Number(portValue);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  const timeoutValue = requiredValue(values, 'STREAM_HEARTBEAT_TIMEOUT_SECONDS') || '120';
  const timeout = Number(timeoutValue);
  if (!Number.isInteger(timeout) || timeout < 60 || timeout > 3600) {
    throw new Error('STREAM_HEARTBEAT_TIMEOUT_SECONDS must be an integer from 60 to 3600.');
  }

  const liveKitUrl = requiredValue(values, 'LIVEKIT_URL');
  return {
    ...values,
    PORT: String(port),
    WEB_ORIGIN: absoluteUrl(requiredValue(values, 'WEB_ORIGIN'), 'WEB_ORIGIN', ['http:', 'https:']),
    SUPABASE_URL: absoluteUrl(requiredValue(values, 'SUPABASE_URL'), 'SUPABASE_URL', ['http:', 'https:']),
    LIVEKIT_URL: absoluteUrl(liveKitUrl, 'LIVEKIT_URL', ['http:', 'https:', 'ws:', 'wss:']),
    STREAM_HEARTBEAT_TIMEOUT_SECONDS: String(timeout),
  };
}
