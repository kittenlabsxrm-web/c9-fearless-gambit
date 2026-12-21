export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  ts: string;
  level: LogLevel;
  scope: string;
  event: string;
  data?: Record<string, unknown>;
}

const MAX_BUFFER = 500;

declare global {
  interface Window {
    __WARROOM_LOGGER__?: WarRoomLogger;
  }
}

export class WarRoomLogger {
  private buffer: LogEntry[] = [];
  private listeners = new Set<(entry: LogEntry) => void>();
  private readonly sinkEnabled: boolean;

  constructor() {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    this.sinkEnabled = host === 'localhost' || host === '127.0.0.1';
  }

  log(level: LogLevel, scope: string, event: string, data?: Record<string, unknown>): void {
    const entry: LogEntry = {
      ts: new Date().toISOString(),
      level,
      scope,
      event,
      ...(data ? { data } : {}),
    };
    this.buffer.push(entry);
    if (this.buffer.length > MAX_BUFFER) {
      this.buffer.splice(0, this.buffer.length - MAX_BUFFER);
    }
    for (const listener of this.listeners) {
      try {
        listener(entry);
      } catch {
        // Isolate UI listeners
      }
    }
    if (this.sinkEnabled && typeof fetch === 'function') {
      try {
        void fetch('/__devlog', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entry),
          keepalive: true,
        }).catch(() => {
          // Ignore sink errors in static builds
        });
      } catch {
        // Ignore
      }
    }
  }

  debug(scope: string, event: string, data?: Record<string, unknown>): void {
    this.log('debug', scope, event, data);
  }

  info(scope: string, event: string, data?: Record<string, unknown>): void {
    this.log('info', scope, event, data);
  }

  warn(scope: string, event: string, data?: Record<string, unknown>): void {
    this.log('warn', scope, event, data);
  }

  error(scope: string, event: string, data?: Record<string, unknown>): void {
    this.log('error', scope, event, data);
  }

  getRecent(count = 60): LogEntry[] {
    return this.buffer.slice(-Math.max(0, count));
  }

  subscribe(listener: (entry: LogEntry) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  toJsonl(): string {
    return this.buffer.map((e) => JSON.stringify(e)).join('\n') + (this.buffer.length ? '\n' : '');
  }

  exportJsonl(filename = 'c9-fearless-gambit-app.jsonl'): void {
    if (typeof document === 'undefined') return;
    const blob = new Blob([this.toJsonl()], { type: 'application/x-ndjson;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.info('logger', 'exported_jsonl', { filename, count: this.buffer.length });
  }
}

export const logger = new WarRoomLogger();
if (typeof window !== 'undefined') {
  window.__WARROOM_LOGGER__ = logger;
}
