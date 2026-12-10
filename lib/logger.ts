type LogLevel = 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  timestamp: string;
  route: string;
  message: string;
  [key: string]: unknown;
}

function formatLog(
  level: LogLevel,
  route: string,
  message: string,
  meta?: Record<string, unknown>
): string {
  const entry: LogEntry = {
    level,
    timestamp: new Date().toISOString(),
    route,
    message,
    ...meta,
  };
  return JSON.stringify(entry);
}

/**
 * Structured JSON logger for Vercel server logs.
 * Every log line is valid JSON with timestamp, level, route, and message
 * so logs can be filtered and searched in the Vercel dashboard.
 */
export const log = {
  info(route: string, message: string, meta?: Record<string, unknown>) {
    console.log(formatLog('info', route, message, meta));
  },
  warn(route: string, message: string, meta?: Record<string, unknown>) {
    console.warn(formatLog('warn', route, message, meta));
  },
  error(route: string, message: string, meta?: Record<string, unknown>) {
    console.error(formatLog('error', route, message, meta));
  },
};
